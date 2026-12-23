"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch } from "@/lib/api-client";
import { SegmentedControl } from "@/components/ui/Primitives";
import type {
  CompetitionType,
  GameFormat,
  RoundRobinMode,
  TournamentFormat,
} from "@/types/firestore";

function todayInputValue(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function NewLeaguePage() {
  const router = useRouter();
  const { user, role, loading } = useAuth();

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [startDate, setStartDate] = useState(() => todayInputValue(0));
  const [endDate, setEndDate] = useState(() => todayInputValue(7));

  const [competitionType, setCompetitionType] = useState<CompetitionType>("doubles");
  const [doublesFormat, setDoublesFormat] = useState<"fixed" | "rotating">("rotating");
  const [tournamentFormat, setTournamentFormat] =
    useState<TournamentFormat>("round_robin");

  const [gameFormat, setGameFormat] = useState<GameFormat>("single_game");
  const [targetScore, setTargetScore] = useState(21);
  const [deuceEnabled, setDeuceEnabled] = useState(true);
  const [maxDeuceScore, setMaxDeuceScore] = useState(30);
  const [roundRobinMode, setRoundRobinMode] = useState<RoundRobinMode>("normal");
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(15);

  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && (!user || role !== "host")) {
      router.replace("/");
    }
  }, [loading, user, role, router]);

  function handleFormatChange(next: TournamentFormat) {
    setTournamentFormat(next);
    if (next === "knockout") {
      setRoundRobinMode("normal");
      if (competitionType === "doubles" && doublesFormat === "rotating") {
        setDoublesFormat("fixed");
      }
    }
  }

  function handleDoublesFormatChange(next: "fixed" | "rotating") {
    setDoublesFormat(next);
    if (next === "rotating") {
      setTournamentFormat("round_robin");
    }
  }

  function handleRoundRobinModeChange(next: RoundRobinMode) {
    setRoundRobinMode(next);
    if (next === "time_limit") {
      setGameFormat("single_game");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ id: string; code: string }>("/api/leagues", {
        method: "POST",
        body: JSON.stringify({
          name,
          location,
          competitionType,
          doublesFormat: competitionType === "doubles" ? doublesFormat : null,
          tournamentFormat,
          startDate,
          endDate,
          matchSettings: {
            gameFormat:
              tournamentFormat === "round_robin" && roundRobinMode === "time_limit"
                ? "single_game"
                : gameFormat,
            targetScore,
            deuceEnabled,
            maxDeuceScore: deuceEnabled ? maxDeuceScore : targetScore,
            roundRobinMode:
              tournamentFormat === "knockout" ? "normal" : roundRobinMode,
            timeLimitSeconds:
              tournamentFormat === "round_robin" && roundRobinMode === "time_limit"
                ? timeLimitMinutes * 60
                : null,
          },
          password: usePassword ? password : null,
        }),
      });
      router.replace(`/league/${res.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal membuat liga.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white pb-16">
      <div className="max-w-2xl mx-auto px-4 pt-4 space-y-5">
        <header className="flex items-center gap-3">
          <button
            type="button"
            aria-label="Kembali"
            onClick={() => router.back()}
            className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-bold tracking-tight">Buat Liga Baru</h1>
        </header>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Informasi Dasar */}
          <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-300">Informasi Dasar</h2>
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">Nama Liga</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Misal: Liga Minggu Pagi"
                className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">Lokasi / GOR</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Misal: GOR Senayan"
                className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">Tanggal Mulai</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartDate(nextStart);
                    if (endDate && nextStart > endDate) {
                      setEndDate(nextStart);
                    }
                  }}
                  className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-3 text-sm text-white tabular-nums focus:outline-none focus:border-[#5CD669]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">Tanggal Berakhir</label>
                <input
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-3 text-sm text-white tabular-nums focus:outline-none focus:border-[#5CD669]"
                />
              </div>
            </div>
          </section>

          {/* Format Kompetisi */}
          <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-300">Format Kompetisi</h2>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-sm text-zinc-300">Jenis</span>
              <SegmentedControl
                value={competitionType}
                onChange={setCompetitionType}
                options={[
                  { value: "singles", label: "Singles" },
                  { value: "doubles", label: "Doubles" },
                ]}
              />
            </div>

            {competitionType === "doubles" && (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm text-zinc-300">Pasangan</span>
                <SegmentedControl
                  value={doublesFormat}
                  onChange={handleDoublesFormatChange}
                  options={[
                    { value: "fixed", label: "Fixed Pairs" },
                    { value: "rotating", label: "Rotating Pairs" },
                  ]}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-sm text-zinc-300">Sistem</span>
              <SegmentedControl
                value={tournamentFormat}
                onChange={handleFormatChange}
                options={
                  competitionType === "doubles" && doublesFormat === "rotating"
                    ? [{ value: "round_robin", label: "Round Robin" }]
                    : [
                        { value: "round_robin", label: "Round Robin" },
                        { value: "knockout", label: "Knockout" },
                      ]
                }
              />
            </div>
          </section>

          {/* Aturan Pertandingan */}
          <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-300">
              Aturan Pertandingan
            </h2>

            {tournamentFormat === "round_robin" && (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-sm text-zinc-300">Mode</span>
                <SegmentedControl
                  value={roundRobinMode}
                  onChange={handleRoundRobinModeChange}
                  options={[
                    { value: "normal", label: "Normal" },
                    { value: "time_limit", label: "Time Limit" },
                  ]}
                />
              </div>
            )}

            {roundRobinMode === "time_limit" &&
            tournamentFormat === "round_robin" ? (
              <div className="space-y-1.5">
                <label className="text-xs text-zinc-400">
                  Durasi Pertandingan (menit) — 1 Game, seri diperbolehkan
                </label>
                <div className="flex items-center gap-2">
                  {[10, 15, 20].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTimeLimitMinutes(m)}
                      className={`rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums transition cursor-pointer ${
                        timeLimitMinutes === m
                          ? "bg-white text-black"
                          : "bg-[#242426] text-zinc-300"
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={timeLimitMinutes}
                    onChange={(e) =>
                      setTimeLimitMinutes(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-20 h-9 rounded-full bg-[#121214] border border-white/[0.12] px-3 text-center text-sm tabular-nums text-white focus:outline-none focus:border-[#5CD669]"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm text-zinc-300">Format Game</span>
                  <SegmentedControl
                    value={gameFormat}
                    onChange={setGameFormat}
                    options={[
                      { value: "single_game", label: "1 Game" },
                      { value: "best_of_3", label: "Best of 3" },
                    ]}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs text-zinc-400">Target Skor</label>
                  <div className="flex items-center gap-2">
                    {[15, 21, 30].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setTargetScore(preset);
                          if (maxDeuceScore <= preset) {
                            setMaxDeuceScore(preset + 9);
                          }
                        }}
                        className={`rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums transition cursor-pointer ${
                          targetScore === preset
                            ? "bg-white text-black"
                            : "bg-[#242426] text-zinc-300"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={targetScore}
                      onChange={(e) =>
                        setTargetScore(Math.max(1, Number(e.target.value) || 21))
                      }
                      className="w-20 h-9 rounded-full bg-[#121214] border border-white/[0.12] px-3 text-center text-sm tabular-nums text-white focus:outline-none focus:border-[#5CD669]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div>
                    <p className="text-sm font-medium text-white">Aktifkan Deuce</p>
                    <p className="text-xs text-zinc-400">
                      Selisih 2 poin saat seri hingga batas maksimal
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={deuceEnabled}
                    onClick={() => setDeuceEnabled((v) => !v)}
                    className={`w-12 h-7 rounded-full p-1 transition cursor-pointer ${
                      deuceEnabled ? "bg-[#5CD669]" : "bg-[#2E2E30]"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        deuceEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                {deuceEnabled && (
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-sm text-zinc-300">
                      Batas Maksimal Deuce
                    </label>
                    <input
                      type="number"
                      min={targetScore + 1}
                      max={99}
                      value={maxDeuceScore}
                      onChange={(e) =>
                        setMaxDeuceScore(
                          Math.max(targetScore + 1, Number(e.target.value) || 30)
                        )
                      }
                      className="w-24 h-10 rounded-full bg-[#121214] border border-white/[0.12] px-3 text-center text-sm font-semibold tabular-nums text-white focus:outline-none focus:border-[#5CD669]"
                    />
                  </div>
                )}
              </>
            )}
          </section>

          {/* Akses Undangan */}
          <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Password Undangan (Opsional)
                </h2>
                <p className="text-xs text-zinc-400">
                  Kode 4 karakter dibuat otomatis setelah liga disimpan
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={usePassword}
                onClick={() => setUsePassword((v) => !v)}
                className={`w-12 h-7 rounded-full p-1 transition cursor-pointer ${
                  usePassword ? "bg-[#5CD669]" : "bg-[#2E2E30]"
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    usePassword ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {usePassword && (
              <input
                type="password"
                required
                minLength={3}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password untuk guest..."
                className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
              />
            )}
          </section>

          {error && <p className="text-xs text-red-400 px-1">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full h-12 rounded-full bg-white text-black font-bold text-[15px] hover:bg-zinc-200 active:scale-[0.98] transition disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Membuat Liga..." : "Simpan & Buat Liga"}
          </button>
        </form>
      </div>
    </main>
  );
}
