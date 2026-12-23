"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ChevronUp, Clock, Edit3 } from "lucide-react";
import {
  AvatarBadge,
  ConfirmSheet,
  SegmentedControl,
} from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api-client";
import type { GameScore, League, Match } from "@/types/firestore";

function getRoundLabel(
  round: number,
  totalRounds: number,
  isKnockout: boolean
): string {
  if (!isKnockout) return `Ronde ${round}`;
  const remaining = totalRounds - round;
  if (remaining === 0) return "Final & Juara 3";
  if (remaining === 1) return "Semifinal";
  if (remaining === 2) return "Perempat Final";
  return `Babak ${round}`;
}

export function MatchesTab({
  league,
  matches,
  isHost,
  historyOnly = false,
  onToast,
}: {
  league: League;
  matches: Match[];
  isHost: boolean;
  historyOnly?: boolean;
  onToast: (msg: string, type?: "success" | "error") => void;
}) {
  const router = useRouter();
  const isKnockout = league.tournamentFormat === "knockout";

  const [liveOnly, setLiveOnly] = useState(false);
  const [selectedRound, setSelectedRound] = useState<number | "all">("all");
  const [collapsedRounds, setCollapsedRounds] = useState<Set<number>>(new Set());
  const [knockoutView, setKnockoutView] = useState<"list" | "bracket">("list");

  // Match summary / host edit modal state
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [editGames, setEditGames] = useState<GameScore[]>([]);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!selectedMatch || confirmCancel) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) {
        setSelectedMatch(null);
        setEditMode(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedMatch, confirmCancel, busy]);

  const visibleMatches = useMemo(() => {
    let list = matches;
    if (historyOnly) {
      list = list.filter((m) => m.status === "completed");
    } else if (liveOnly) {
      list = list.filter((m) => m.status === "live");
    }
    if (selectedRound !== "all") {
      list = list.filter((m) => m.round === selectedRound);
    }
    return list;
  }, [matches, historyOnly, liveOnly, selectedRound]);

  const rounds = useMemo(() => {
    const set = new Set(matches.map((m) => m.round));
    return [...set].sort((a, b) => a - b);
  }, [matches]);

  const totalRounds = rounds.length > 0 ? Math.max(...rounds) : 1;
  const hasLive = matches.some((m) => m.status === "live");

  const grouped = useMemo(() => {
    const map = new Map<number, Match[]>();
    for (const m of visibleMatches) {
      const arr = map.get(m.round) ?? [];
      arr.push(m);
      map.set(m.round, arr);
    }
    return [...map.entries()].sort(([a], [b]) => a - b);
  }, [visibleMatches]);

  const allCollapsed =
    grouped.length > 0 && grouped.every(([r]) => collapsedRounds.has(r));

  function toggleRound(round: number) {
    setCollapsedRounds((prev) => {
      const next = new Set(prev);
      if (next.has(round)) next.delete(round);
      else next.add(round);
      return next;
    });
  }

  function toggleAllRounds() {
    if (allCollapsed) {
      setCollapsedRounds(new Set());
    } else {
      setCollapsedRounds(new Set(grouped.map(([r]) => r)));
    }
  }

  function handleRowClick(match: Match) {
    if (match.status === "cancelled") return;
    if (match.status === "completed") {
      setSelectedMatch(match);
      setEditMode(false);
      setEditGames(
        match.games.length > 0
          ? match.games.map((g) => ({ ...g }))
          : [{ gameNumber: 1, sideA: match.liveScore.sideA, sideB: match.liveScore.sideB }]
      );
      return;
    }
    if (
      match.sideA.participantIds.length === 0 ||
      match.sideB.participantIds.length === 0
    ) {
      onToast("Menunggu pemenang babak sebelumnya.", "error");
      return;
    }
    router.push(`/league/${league.id}/match/${match.id}`);
  }

  async function handleSaveEdit() {
    if (!selectedMatch) return;
    setBusy(true);
    try {
      await apiFetch(`/api/leagues/${league.id}/matches/${selectedMatch.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "edit", games: editGames }),
      });
      onToast("Hasil pertandingan diperbarui.");
      setSelectedMatch(null);
      setEditMode(false);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal memperbarui hasil.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleCancelResult() {
    if (!selectedMatch) return;
    setBusy(true);
    try {
      await apiFetch(`/api/leagues/${league.id}/matches/${selectedMatch.id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "cancel" }),
      });
      onToast("Hasil pertandingan dibatalkan.");
      setConfirmCancel(false);
      setSelectedMatch(null);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal membatalkan hasil.",
        "error"
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top Filter Bar */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          {!historyOnly && (
            <button
              type="button"
              onClick={() => setLiveOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                liveOnly
                  ? "bg-[#2E2E30] border-white/25 text-white"
                  : "bg-[#18181A] border-white/[0.12] text-zinc-300 hover:text-white"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  hasLive ? "bg-[#EF4444] animate-pulse" : "bg-zinc-500"
                }`}
              />
              <span>Live</span>
            </button>
          )}

          {isKnockout && !historyOnly && (
            <SegmentedControl
              value={knockoutView}
              onChange={setKnockoutView}
              options={[
                { value: "list", label: "Daftar" },
                { value: "bracket", label: "Bagan" },
              ]}
            />
          )}
        </div>
      </div>

      {/* Horizontal Round Strip */}
      {rounds.length > 0 && knockoutView === "list" && (
        <div className="flex items-center gap-5 overflow-x-auto no-scrollbar pb-1 border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => setSelectedRound("all")}
            className={`pb-2 text-sm whitespace-nowrap transition cursor-pointer ${
              selectedRound === "all"
                ? "font-bold text-white"
                : "font-medium text-zinc-500 hover:text-zinc-300"
            }`}
          >
            Semua
          </button>
          {rounds.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setSelectedRound(r)}
              className={`pb-2 text-sm whitespace-nowrap transition cursor-pointer ${
                selectedRound === r
                  ? "font-bold text-white"
                  : "font-medium text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {getRoundLabel(r, totalRounds, isKnockout)}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      {matches.length === 0 ? (
        <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center space-y-2">
          <p className="text-sm text-zinc-400">
            {historyOnly
              ? "Belum ada pertandingan yang selesai."
              : "Belum ada jadwal pertandingan."}
          </p>
        </div>
      ) : isKnockout && knockoutView === "bracket" && !historyOnly ? (
        <div className="overflow-x-auto pb-2">
          <div className="flex items-start gap-4 min-w-max">
            {rounds.map((r) => {
              const list = matches.filter((m) => m.round === r);
              return (
                <div key={r} className="w-60 space-y-3">
                  <p className="text-xs font-semibold text-zinc-400 uppercase tracking-wider px-1">
                    {getRoundLabel(r, totalRounds, true)}
                  </p>
                  <div className="space-y-3">
                    {list.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleRowClick(m)}
                        className="w-full text-left rounded-[16px] bg-[#1A1A1C] border border-white/[0.08] p-3 space-y-2 hover:bg-[#222224] transition cursor-pointer"
                      >
                        {m.knockoutMeta?.isThirdPlaceMatch && (
                          <span className="text-[10px] font-semibold uppercase text-[#F59E0B]">
                            Perebutan Juara 3
                          </span>
                        )}
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span
                            className={`truncate ${
                              m.winner === "sideB"
                                ? "text-zinc-500"
                                : "text-white font-medium"
                            }`}
                          >
                            {m.sideA.displayName}
                          </span>
                          <span className="tabular-nums font-bold text-white">
                            {m.status === "scheduled"
                              ? "-"
                              : m.status === "live"
                                ? m.liveScore.sideA
                                : m.games.length > 1
                                  ? m.games.filter((g) => g.sideA > g.sideB).length
                                  : (m.games[0]?.sideA ?? m.liveScore.sideA)}
                          </span>
                        </div>
                        <div className="h-px bg-white/[0.06]" />
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <span
                            className={`truncate ${
                              m.winner === "sideA"
                                ? "text-zinc-500"
                                : "text-white font-medium"
                            }`}
                          >
                            {m.sideB.displayName}
                          </span>
                          <span className="tabular-nums font-bold text-white">
                            {m.status === "scheduled"
                              ? "-"
                              : m.status === "live"
                                ? m.liveScore.sideB
                                : m.games.length > 1
                                  ? m.games.filter((g) => g.sideB > g.sideA).length
                                  : (m.games[0]?.sideB ?? m.liveScore.sideB)}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : grouped.length === 0 ? (
        <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center">
          <p className="text-sm text-zinc-400">
            Tidak ada pertandingan pada filter ini.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {grouped.map(([round, list]) => {
            const collapsed = collapsedRounds.has(round);
            return (
              <div
                key={round}
                className="rounded-[20px] bg-[#161618] border border-white/[0.06] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleRound(round)}
                  className="w-full bg-[#222224] px-4 py-3 flex items-center justify-between cursor-pointer"
                >
                  <span className="text-sm font-semibold text-white">
                    {getRoundLabel(round, totalRounds, isKnockout)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="min-w-[24px] h-6 px-1.5 rounded-md bg-[#2E2E30] text-xs font-semibold text-zinc-200 flex items-center justify-center tabular-nums">
                      {list.length}
                    </span>
                    {collapsed ? (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    )}
                  </div>
                </button>

                {!collapsed && (
                  <div className="divide-y divide-white/[0.06]">
                    {list.map((m) => {
                      const bo3Summary =
                        m.status === "completed" && m.games.length > 1
                          ? m.games.map((g) => `${g.sideA}-${g.sideB}`).join(", ")
                          : null;
                      const sideAWins =
                        m.games.length > 1
                          ? m.games.filter((g) => g.sideA > g.sideB).length
                          : (m.games[0]?.sideA ?? m.liveScore.sideA);
                      const sideBWins =
                        m.games.length > 1
                          ? m.games.filter((g) => g.sideB > g.sideA).length
                          : (m.games[0]?.sideB ?? m.liveScore.sideB);

                      return (
                        <div
                          key={m.id}
                          onClick={() => handleRowClick(m)}
                          className={`min-h-[68px] px-3.5 py-3 flex items-center gap-2 transition relative ${
                            m.status === "cancelled"
                              ? "opacity-45 cursor-default"
                              : "hover:bg-white/[0.03] active:bg-white/[0.05] cursor-pointer"
                          }`}
                        >
                          {/* Side A */}
                          <div className="flex-1 flex items-center justify-end gap-2 text-right min-w-0">
                            <span
                              className={`text-[14px] truncate ${
                                m.status === "completed" && m.winner === "sideB"
                                  ? "text-zinc-400 font-normal"
                                  : "text-white font-medium"
                              }`}
                            >
                              {m.sideA.displayName}
                            </span>
                            <AvatarBadge name={m.sideA.displayName} size="sm" />
                          </div>

                          {/* Center Score / Status */}
                          <div className="w-[78px] shrink-0 flex flex-col items-center justify-center text-center">
                            {m.status === "scheduled" && (
                              <span className="text-xs font-medium text-zinc-400 tabular-nums">
                                #{m.matchOrder}
                              </span>
                            )}
                            {m.status === "live" && (
                              <>
                                <span className="text-[15px] font-bold text-[#5CD669] tabular-nums">
                                  {m.liveScore.sideA} - {m.liveScore.sideB}
                                </span>
                                <span className="text-[10px] font-bold text-[#EF4444] tracking-wide">
                                  • LIVE
                                </span>
                              </>
                            )}
                            {m.status === "completed" && (
                              <>
                                <span className="text-[15px] font-bold text-white tabular-nums">
                                  {sideAWins} - {sideBWins}
                                </span>
                                {bo3Summary && (
                                  <span className="text-[10px] text-zinc-400 tabular-nums">
                                    {bo3Summary}
                                  </span>
                                )}
                              </>
                            )}
                            {m.status === "cancelled" && (
                              <span className="text-xs text-zinc-500 line-through">
                                Batal
                              </span>
                            )}
                          </div>

                          {/* Side B */}
                          <div className="flex-1 flex items-center justify-start gap-2 text-left min-w-0">
                            <AvatarBadge name={m.sideB.displayName} size="sm" />
                            <span
                              className={`text-[14px] truncate ${
                                m.status === "completed" && m.winner === "sideA"
                                  ? "text-zinc-400 font-normal"
                                  : "text-white font-medium"
                              }`}
                            >
                              {m.sideB.displayName}
                            </span>
                          </div>

                          {/* Micro Meta */}
                          <div className="absolute right-3 bottom-1 flex items-center gap-1.5 text-[10px] text-zinc-500">
                            {m.knockoutMeta?.isThirdPlaceMatch && (
                              <span className="text-[#F59E0B]">Juara 3</span>
                            )}
                            {league.matchSettings.gameFormat === "best_of_3" && (
                              <span>BO3</span>
                            )}
                            {league.matchSettings.roundRobinMode ===
                              "time_limit" && (
                              <span className="inline-flex items-center gap-0.5">
                                <Clock className="w-2.5 h-2.5" />
                                {Math.round(
                                  (league.matchSettings.timeLimitSeconds ?? 0) / 60
                                )}
                                m
                              </span>
                            )}
                            {isHost && m.status === "completed" && (
                              <Edit3 className="w-2.5 h-2.5 text-zinc-400" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {grouped.length > 1 && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={toggleAllRounds}
                className="rounded-full bg-[#242426] border border-white/[0.08] px-5 py-2 text-sm font-semibold text-white inline-flex items-center gap-2 hover:bg-[#2E2E30] active:scale-[0.98] transition cursor-pointer"
              >
                <span>
                  {allCollapsed ? "Tampilkan semua" : "Sembunyikan semua"}
                </span>
                {allCollapsed ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronUp className="w-4 h-4" />
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Completed Match Summary & Host Edit Sheet */}
      {selectedMatch && !confirmCancel && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => {
            if (!busy) {
              setSelectedMatch(null);
              setEditMode(false);
            }
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] bg-[#121214] border border-white/[0.12] p-5 space-y-4"
          >
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-white">
                {editMode ? "Edit Hasil Pertandingan" : "Ringkasan Pertandingan"}
              </h3>
              <p className="text-xs text-zinc-400">
                {selectedMatch.sideA.displayName} vs{" "}
                {selectedMatch.sideB.displayName}
              </p>
            </div>

            {editMode ? (
              <div className="space-y-2.5">
                {editGames.map((g, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 rounded-2xl bg-[#1A1A1C] px-3.5 py-2.5"
                  >
                    <span className="text-xs font-medium text-zinc-400">
                      Game {idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={g.sideA}
                        onChange={(e) => {
                          const next = [...editGames];
                          next[idx] = {
                            ...next[idx],
                            sideA: Math.max(0, Number(e.target.value) || 0),
                          };
                          setEditGames(next);
                        }}
                        className="w-16 h-9 rounded-xl bg-[#121214] border border-white/[0.12] text-center text-sm font-bold tabular-nums text-white"
                      />
                      <span className="text-zinc-500">-</span>
                      <input
                        type="number"
                        min={0}
                        max={99}
                        value={g.sideB}
                        onChange={(e) => {
                          const next = [...editGames];
                          next[idx] = {
                            ...next[idx],
                            sideB: Math.max(0, Number(e.target.value) || 0),
                          };
                          setEditGames(next);
                        }}
                        className="w-16 h-9 rounded-xl bg-[#121214] border border-white/[0.12] text-center text-sm font-bold tabular-nums text-white"
                      />
                    </div>
                  </div>
                ))}
                {league.matchSettings.gameFormat === "best_of_3" &&
                  editGames.length < 3 && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditGames([
                          ...editGames,
                          {
                            gameNumber: editGames.length + 1,
                            sideA: 0,
                            sideB: 0,
                          },
                        ])
                      }
                      className="text-xs font-medium text-[#5CD669] cursor-pointer"
                    >
                      + Tambah Game {editGames.length + 1}
                    </button>
                  )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[#1A1A1C] p-4 space-y-2">
                {selectedMatch.games.map((g) => (
                  <div
                    key={g.gameNumber}
                    className="flex items-center justify-between text-sm"
                  >
                    <span className="text-zinc-400">Game {g.gameNumber}</span>
                    <span className="font-bold tabular-nums text-white">
                      {g.sideA} - {g.sideB}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs">
                  <span className="text-zinc-400">Pemenang</span>
                  <span className="font-semibold text-[#5CD669]">
                    {selectedMatch.winner === "draw"
                      ? "Seri (Draw)"
                      : selectedMatch.winner === "sideA"
                        ? selectedMatch.sideA.displayName
                        : selectedMatch.sideB.displayName}
                  </span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2 pt-1">
              {editMode ? (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setEditMode(false)}
                    className="flex-1 rounded-full bg-[#242426] py-2.5 text-sm font-semibold text-white cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleSaveEdit}
                    className="flex-1 rounded-full bg-white text-black py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busy ? "Menyimpan..." : "Simpan Skor"}
                  </button>
                </div>
              ) : (
                <>
                  {isHost && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setEditMode(true)}
                        className="flex-1 rounded-full bg-[#242426] border border-white/[0.08] py-2.5 text-sm font-semibold text-white hover:bg-[#2E2E30] cursor-pointer"
                      >
                        Edit Hasil
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmCancel(true)}
                        className="flex-1 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 py-2.5 text-sm font-semibold hover:bg-red-500/25 cursor-pointer"
                      >
                        Batalkan Hasil
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedMatch(null)}
                    className="w-full rounded-full bg-white text-black py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    Tutup
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmSheet
        open={confirmCancel && Boolean(selectedMatch)}
        title="Batalkan Hasil Pertandingan?"
        description="Pertandingan akan dikembalikan ke status terjadwal dan klasemen akan dihitung ulang secara otomatis."
        confirmLabel="Ya, Batalkan Hasil"
        destructive
        busy={busy}
        onConfirm={handleCancelResult}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
