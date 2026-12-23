"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { BookOpen, ChevronLeft, Pause, Play, Timer } from "lucide-react";
import { useLeagueData } from "@/hooks/useLeagueData";
import { ConfirmSheet, ToastPill } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api-client";
import {
  evaluateGameWinner,
  evaluateMatchOutcome,
  getBestOf,
  isDeuce,
  isGamePoint,
} from "@/lib/engine/scoring";
import { BWF_RULES_URL } from "@/lib/constants";
import type { GameScore } from "@/types/firestore";

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function LiveScoreboardPage() {
  const params = useParams<{ leagueId: string; matchId: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { leagueId, matchId } = params;
  const from = searchParams.get("from");
  const backHref = from === "matches" ? "/matches" : `/league/${leagueId}`;
  const { league, matches, loading, error } = useLeagueData(leagueId);

  const match = useMemo(
    () => matches.find((m) => m.id === matchId) ?? null,
    [matches, matchId]
  );

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  // Debounced per-side batch queue + optimistic display score (zero jitter on rapid taps)
  const prevServerScores = useRef<{ sideA: number; sideB: number } | null>(null);
  const prevGameRef = useRef<number | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashATimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashBTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flushTimersRef = useRef<{
    sideA: ReturnType<typeof setTimeout> | null;
    sideB: ReturnType<typeof setTimeout> | null;
  }>({ sideA: null, sideB: null });
  const queuedDeltaRef = useRef({ sideA: 0, sideB: 0 });
  const inFlightRef = useRef({ sideA: false, sideB: false });
  const localScoreRef = useRef<{ sideA: number; sideB: number } | null>(null);

  const [flashA, setFlashA] = useState(false);
  const [flashB, setFlashB] = useState(false);
  const [localScore, setLocalScore] = useState<{
    sideA: number;
    sideB: number;
  } | null>(null);

  const showToast = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ message, type });
      toastTimerRef.current = setTimeout(() => setToast(null), 2600);
    },
    []
  );

  useEffect(() => {
    const flushTimers = flushTimersRef.current;
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (flashATimerRef.current) clearTimeout(flashATimerRef.current);
      if (flashBTimerRef.current) clearTimeout(flashBTimerRef.current);
      if (flushTimers.sideA) clearTimeout(flushTimers.sideA);
      if (flushTimers.sideB) clearTimeout(flushTimers.sideB);
    };
  }, []);

  // Sync Firestore snapshot into localScore only for sides that are idle (no pending taps)
  useEffect(() => {
    if (!match) return;

    const gameChanged =
      prevGameRef.current !== null && prevGameRef.current !== match.currentGame;
    prevGameRef.current = match.currentGame;

    if (gameChanged) {
      queuedDeltaRef.current = { sideA: 0, sideB: 0 };
      inFlightRef.current = { sideA: false, sideB: false };
      if (flushTimersRef.current.sideA) clearTimeout(flushTimersRef.current.sideA);
      if (flushTimersRef.current.sideB) clearTimeout(flushTimersRef.current.sideB);
      flushTimersRef.current = { sideA: null, sideB: null };
      const reset = { ...match.liveScore };
      localScoreRef.current = reset;
      setLocalScore(reset);
      prevServerScores.current = { ...match.liveScore };
      return;
    }

    const prev = prevServerScores.current;
    const isIdleA =
      !inFlightRef.current.sideA &&
      queuedDeltaRef.current.sideA === 0 &&
      flushTimersRef.current.sideA === null;
    const isIdleB =
      !inFlightRef.current.sideB &&
      queuedDeltaRef.current.sideB === 0 &&
      flushTimersRef.current.sideB === null;

    if (prev) {
      // Flash ONLY when a remote device updated the score while this side is idle
      if (isIdleA && prev.sideA !== match.liveScore.sideA) {
        if (flashATimerRef.current) clearTimeout(flashATimerRef.current);
        setFlashA(true);
        flashATimerRef.current = setTimeout(() => setFlashA(false), 350);
      }
      if (isIdleB && prev.sideB !== match.liveScore.sideB) {
        if (flashBTimerRef.current) clearTimeout(flashBTimerRef.current);
        setFlashB(true);
        flashBTimerRef.current = setTimeout(() => setFlashB(false), 350);
      }
    }

    const cur = localScoreRef.current ?? { ...match.liveScore };
    const nextLocal = {
      sideA: isIdleA ? match.liveScore.sideA : cur.sideA,
      sideB: isIdleB ? match.liveScore.sideB : cur.sideB,
    };
    localScoreRef.current = nextLocal;
    setLocalScore(nextLocal);
    prevServerScores.current = { ...match.liveScore };
  }, [match]);

  // Local 500ms tick for smooth timer display without writing to Firestore
  useEffect(() => {
    if (!match?.timer || match.timer.state !== "running") return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [match?.timer]);

  const flushSide = useCallback(
    async (side: "sideA" | "sideB") => {
      flushTimersRef.current[side] = null;
      if (inFlightRef.current[side]) return;

      const delta = queuedDeltaRef.current[side];
      if (delta === 0) return;

      queuedDeltaRef.current[side] = 0;
      inFlightRef.current[side] = true;
      try {
        await apiFetch(`/api/leagues/${leagueId}/matches/${matchId}/score`, {
          method: "POST",
          body: JSON.stringify({ side, delta }),
        });
      } catch (err) {
        // Resync from latest server snapshot on failure
        if (prevServerScores.current) {
          const synced = {
            sideA:
              side === "sideA"
                ? prevServerScores.current.sideA
                : (localScoreRef.current?.sideA ?? prevServerScores.current.sideA),
            sideB:
              side === "sideB"
                ? prevServerScores.current.sideB
                : (localScoreRef.current?.sideB ?? prevServerScores.current.sideB),
          };
          localScoreRef.current = synced;
          setLocalScore(synced);
        }
        showToast(
          err instanceof Error ? err.message : "Gagal memperbarui skor.",
          "error"
        );
      } finally {
        inFlightRef.current[side] = false;
        // If user tapped again while this request was in flight, flush the remainder now
        if (queuedDeltaRef.current[side] !== 0) {
          flushSide(side);
        }
      }
    },
    [leagueId, matchId, showToast]
  );

  function handleScore(side: "sideA" | "sideB", delta: 1 | -1) {
    if (!match || match.status === "completed" || match.status === "cancelled") {
      return;
    }

    const base = localScoreRef.current ?? { ...match.liveScore };
    const nextVal = Math.max(0, Math.min(99, base[side] + delta));
    const applied = nextVal - base[side];
    if (applied === 0) return;

    const updated = { ...base, [side]: nextVal };
    localScoreRef.current = updated;
    setLocalScore(updated);

    queuedDeltaRef.current[side] += applied;

    if (flushTimersRef.current[side]) {
      clearTimeout(flushTimersRef.current[side]!);
    }
    flushTimersRef.current[side] = setTimeout(() => {
      flushSide(side);
    }, 180);
  }

  const flushAllPending = useCallback(async () => {
    if (flushTimersRef.current.sideA) {
      clearTimeout(flushTimersRef.current.sideA);
      flushTimersRef.current.sideA = null;
    }
    if (flushTimersRef.current.sideB) {
      clearTimeout(flushTimersRef.current.sideB);
      flushTimersRef.current.sideB = null;
    }
    await Promise.all([flushSide("sideA"), flushSide("sideB")]);
  }, [flushSide]);

  async function handleNextGame() {
    setBusy(true);
    try {
      await flushAllPending();
      await apiFetch(`/api/leagues/${leagueId}/matches/${matchId}/score`, {
        method: "POST",
        body: JSON.stringify({ action: "next_game" }),
      });
      showToast("Lanjut ke round berikutnya.");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal lanjut ke round berikutnya.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleTimerToggle() {
    if (!match?.timer) return;
    const action = match.timer.state === "running" ? "pause" : "start";
    try {
      await apiFetch(`/api/leagues/${leagueId}/matches/${matchId}/timer`, {
        method: "POST",
        body: JSON.stringify({ action }),
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mengatur timer.",
        "error"
      );
    }
  }

  async function handleSubmitMatch(earlyFinish: boolean) {
    setBusy(true);
    try {
      await flushAllPending();
      await apiFetch(`/api/leagues/${leagueId}/matches/${matchId}/submit`, {
        method: "POST",
        body: JSON.stringify({ earlyFinish }),
      });
      setConfirmOpen(false);
      showToast("Hasil pertandingan tersimpan.");
      router.replace(backHref);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Gagal mengirim hasil.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-black text-white p-4">
        <div className="max-w-2xl mx-auto space-y-4 pt-6 animate-pulse">
          <div className="h-10 rounded-full bg-white/[0.06]" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-80 rounded-[24px] bg-[#1A1A1C]" />
            <div className="h-80 rounded-[24px] bg-[#1A1A1C]" />
          </div>
        </div>
      </main>
    );
  }

  if (error || !league || !match) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[24px] bg-[#1A1A1C] p-6 text-center space-y-4">
          <p className="text-sm text-red-400">
            {error || "Pertandingan tidak ditemukan."}
          </p>
          <button
            type="button"
            onClick={() => router.replace(backHref)}
            className="rounded-full bg-white text-black font-semibold text-sm px-6 py-2.5 cursor-pointer"
          >
            {from === "matches" ? "Kembali ke Pertandingan" : "Kembali ke Liga"}
          </button>
        </div>
      </main>
    );
  }

  const settings = league.matchSettings;
  const bestOf = getBestOf(settings);
  const isTimeLimit =
    league.tournamentFormat === "round_robin" &&
    settings.roundRobinMode === "time_limit";
  const isTbd =
    match.sideA.participantIds.length === 0 ||
    match.sideB.participantIds.length === 0;
  const isClosed =
    match.status === "completed" ||
    match.status === "cancelled" ||
    league.status === "completed" ||
    isTbd;

  // Compute remaining seconds locally from timestamp
  const totalLimitSec = settings.timeLimitSeconds ?? 0;
  let elapsedSec = match.timer?.elapsedSeconds ?? 0;
  if (match.timer?.state === "running" && match.timer.startedAt) {
    const startedMs = new Date(match.timer.startedAt).getTime();
    elapsedSec += Math.max(0, Math.floor((nowMs - startedMs) / 1000));
  }
  const remainingSec = Math.max(0, totalLimitSec - elapsedSec);
  const isTimeUp = isTimeLimit && !isClosed && totalLimitSec > 0 && remainingSec === 0;

  const displayScoreA = localScore ? localScore.sideA : match.liveScore.sideA;
  const displayScoreB = localScore ? localScore.sideB : match.liveScore.sideB;

  const gameWinner = evaluateGameWinner(displayScoreA, displayScoreB, settings);
  const deuceActive = !isTimeLimit && isDeuce(displayScoreA, displayScoreB, settings);
  const gamePointSide = !isTimeLimit
    ? isGamePoint(displayScoreA, displayScoreB, settings)
    : null;

  // Preview games array if submitted now
  const previewGames: GameScore[] = [...match.games];
  if (!previewGames.some((g) => g.gameNumber === match.currentGame)) {
    previewGames.push({
      gameNumber: match.currentGame,
      sideA: displayScoreA,
      sideB: displayScoreB,
    });
  }
  const previewOutcome = evaluateMatchOutcome(
    previewGames,
    settings,
    league.tournamentFormat
  );
  const earlyOutcome = evaluateMatchOutcome(
    previewGames,
    settings,
    league.tournamentFormat,
    { allowEarlyFinish: true }
  );

  const isEarlyFinish = previewOutcome === null;
  const effectiveOutcome = isEarlyFinish ? earlyOutcome : previewOutcome;

  const needsNextGame =
    !isClosed &&
    !isTimeLimit &&
    bestOf > 1 &&
    gameWinner !== null &&
    previewOutcome === null &&
    match.currentGame < bestOf;

  const knockoutTied =
    isEarlyFinish &&
    league.tournamentFormat === "knockout" &&
    earlyOutcome === null;
  const canSubmit = !isClosed && effectiveOutcome !== null;
  const canIncrementScore = !isClosed && (isTimeLimit || gameWinner === null);

  return (
    <main className="min-h-screen bg-black text-white pb-24">
      <div className="max-w-3xl mx-auto px-4 pt-3 space-y-4">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Kembali"
            onClick={() => router.push(backHref)}
            className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>

          <div className="inline-flex items-center gap-2 rounded-full bg-[#18181A] border border-white/[0.12] px-3.5 py-1.5 text-xs font-semibold text-zinc-200 tabular-nums">
            {match.status === "live" && (
              <span className="w-2 h-2 rounded-full bg-[#EF4444] animate-pulse" />
            )}
            <span>
              {bestOf > 1
                ? `Round ${match.currentGame} / ${bestOf}`
                : isTimeLimit
                  ? "Time Limit"
                  : `Target ${settings.targetScore}`}
            </span>
          </div>

          <a
            href={BWF_RULES_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Aturan BWF"
            className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-[#5CD669] hover:bg-[#242426] active:scale-95 transition"
          >
            <BookOpen className="w-4 h-4" />
          </a>
        </header>

        {/* Timer Bar (Time Limit only) */}
        {isTimeLimit && match.timer && (
          <div className="rounded-full bg-[#1A1A1C] border border-white/[0.10] px-4 py-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-zinc-400" />
              <span
                className={`text-xl font-bold tabular-nums ${
                  remainingSec <= 60
                    ? "text-[#EF4444]"
                    : match.timer.state === "paused"
                      ? "text-[#F59E0B]"
                      : "text-white"
                }`}
              >
                {formatClock(remainingSec)}
              </span>
            </div>
            {!isClosed && (
              <button
                type="button"
                onClick={handleTimerToggle}
                className={`rounded-full px-4 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition cursor-pointer ${
                  match.timer.state === "running"
                    ? "bg-[#242426] text-white border border-white/[0.10]"
                    : "bg-white text-black"
                }`}
              >
                {match.timer.state === "running" ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Jeda</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Mulai</span>
                  </>
                )}
              </button>
            )}
          </div>
        )}

        {/* 2-Column Score Cards */}
        <section className="grid grid-cols-2 gap-3">
          {(["sideA", "sideB"] as const).map((side) => {
            const sideInfo = side === "sideA" ? match.sideA : match.sideB;
            const score = side === "sideA" ? displayScoreA : displayScoreB;
            const flashing = side === "sideA" ? flashA : flashB;

            return (
              <div
                key={side}
                className="rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-4 flex flex-col items-center justify-between min-h-[310px]"
              >
                <div className="text-center space-y-1 w-full">
                  <h2 className="text-base font-bold text-white line-clamp-2 leading-snug">
                    {sideInfo.displayName}
                  </h2>
                  {match.games.length > 0 && (
                    <p className="text-xs text-zinc-400 tabular-nums">
                      {match.games
                        .map(
                          (g) =>
                            `R${g.gameNumber}: ${
                              side === "sideA" ? g.sideA : g.sideB
                            }`
                        )
                        .join(" · ")}
                    </p>
                  )}
                </div>

                <div
                  className={`text-[72px] sm:text-[84px] md:text-8xl font-bold tabular-nums leading-none my-4 select-none ${
                    flashing ? "animate-score-flash" : "text-white"
                  }`}
                >
                  {score}
                </div>

                {!isClosed && (
                  <div className="w-full space-y-2.5">
                    <button
                      type="button"
                      aria-label={`Tambah skor ${sideInfo.displayName}`}
                      disabled={!canIncrementScore || score >= 99}
                      onClick={() => handleScore(side, 1)}
                      className="w-full h-16 rounded-2xl bg-[#5CD669] text-black text-2xl font-extrabold active:scale-95 transition flex items-center justify-center cursor-pointer select-none touch-manipulation disabled:opacity-35"
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      aria-label={`Kurangi skor ${sideInfo.displayName}`}
                      disabled={score <= 0}
                      onClick={() => handleScore(side, -1)}
                      className="w-full h-10 rounded-full bg-[#242426] border border-white/[0.08] text-zinc-300 text-sm font-semibold active:scale-95 transition disabled:opacity-35 cursor-pointer select-none touch-manipulation"
                    >
                      -1
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Status Indicator BELOW score cards so score digits never shift */}
        <div className="min-h-[30px] flex justify-center items-center">
          {isClosed ? (
            <span className="rounded-full bg-zinc-800 text-zinc-300 px-3.5 py-1 text-xs font-semibold">
              {match.status === "cancelled"
                ? "Pertandingan Dibatalkan"
                : isTbd
                  ? "Menunggu Peserta"
                  : league.status === "completed" && match.status !== "completed"
                    ? "Liga Telah Berakhir"
                    : "Pertandingan Selesai"}
            </span>
          ) : isTimeUp ? (
            <span className="rounded-full bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30 px-3.5 py-1 text-xs font-semibold">
              Waktu Habis, silakan kirim hasil
            </span>
          ) : deuceActive ? (
            <span className="rounded-full bg-[#F59E0B]/15 text-[#F59E0B] border border-[#F59E0B]/30 px-3.5 py-1 text-xs font-semibold">
              DEUCE (Maks {settings.maxDeuceScore})
            </span>
          ) : gamePointSide ? (
            <span className="rounded-full bg-[#5CD669]/15 text-[#5CD669] border border-[#5CD669]/30 px-3.5 py-1 text-xs font-semibold">
              GAME POINT:{" "}
              {gamePointSide === "sideA"
                ? match.sideA.displayName
                : match.sideB.displayName}
            </span>
          ) : knockoutTied ? (
            <span className="text-xs text-zinc-400">
              Knockout butuh satu pemenang sebelum diakhiri.
            </span>
          ) : null}
        </div>
      </div>

      {/* Bottom Action Bar */}
      {!isClosed && (
        <div className="fixed bottom-4 inset-x-4 max-w-md mx-auto z-40">
          {needsNextGame ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleNextGame}
              className="w-full h-12 rounded-full bg-white text-black font-bold text-[15px] hover:bg-zinc-200 active:scale-[0.98] transition shadow-2xl cursor-pointer disabled:opacity-50"
            >
              {busy
                ? "Memproses..."
                : `Lanjut ke Round ${match.currentGame + 1}`}
            </button>
          ) : (
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => setConfirmOpen(true)}
              className="w-full h-12 rounded-full bg-white text-black font-bold text-[15px] hover:bg-zinc-200 active:scale-[0.98] transition shadow-2xl cursor-pointer disabled:opacity-40"
            >
              {isEarlyFinish ? "Selesaikan Lebih Awal" : "Selesai & Kirim Hasil"}
            </button>
          )}
        </div>
      )}

      {/* Confirm Submit Sheet */}
      <ConfirmSheet
        open={confirmOpen}
        title={
          isEarlyFinish
            ? "Selesaikan Pertandingan Lebih Awal?"
            : "Konfirmasi Kirim Hasil?"
        }
        description={
          isEarlyFinish
            ? "Target skor belum tercapai. Pemenang ditentukan dari skor saat ini dan langsung memperbarui klasemen."
            : "Hasil yang sudah dikirim tidak dapat diubah oleh Guest dan akan langsung memperbarui klasemen."
        }
        confirmLabel="Konfirmasi & Kirim"
        busy={busy}
        onConfirm={() => handleSubmitMatch(isEarlyFinish)}
        onCancel={() => setConfirmOpen(false)}
      >
        <div className="rounded-2xl bg-[#1A1A1C] p-4 space-y-2 text-sm">
          <div className="font-semibold text-white text-center pb-1 border-b border-white/[0.06]">
            {match.sideA.displayName} vs {match.sideB.displayName}
          </div>
          {previewGames.map((g) => (
            <div key={g.gameNumber} className="flex justify-between">
              <span className="text-zinc-400">Round {g.gameNumber}</span>
              <span className="font-bold tabular-nums text-white">
                {g.sideA} - {g.sideB}
              </span>
            </div>
          ))}
          <div className="pt-1 border-t border-white/[0.06] flex justify-between text-xs">
            <span className="text-zinc-400">Hasil</span>
            <span className="font-bold text-[#5CD669]">
              {effectiveOutcome === "draw"
                ? "Seri (Draw)"
                : effectiveOutcome === "sideA"
                  ? `Menang: ${match.sideA.displayName}`
                  : effectiveOutcome === "sideB"
                    ? `Menang: ${match.sideB.displayName}`
                    : "-"}
            </span>
          </div>
        </div>
      </ConfirmSheet>

      <ToastPill message={toast?.message ?? null} type={toast?.type} />
    </main>
  );
}
