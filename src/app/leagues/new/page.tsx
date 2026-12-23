"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { apiFetch } from "@/lib/api-client";
import { SegmentedControl } from "@/components/ui/Primitives";
import type {
  CompetitionType,
  RoundRobinMode,
  TournamentFormat,
} from "@/types/firestore";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalDateTime(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function todayStartDateTime(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T00:00`;
}

function defaultStartDateTime(): string {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return formatLocalDateTime(d);
}

function defaultEndDateTime(): string {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  d.setHours(22, 0, 0, 0);
  return formatLocalDateTime(d);
}

function normalizeOddBestOf(raw: string): number {
  const parsed = Math.floor(Number(raw));
  if (!Number.isFinite(parsed) || parsed < 3) return 3;
  const clamped = Math.min(9, parsed);
  return clamped % 2 === 0 ? Math.min(9, clamped + 1) : clamped;
}

export default function NewLeaguePage() {
  const router = useRouter();
  const { user, role, loading } = useAuth();

  const todayMin = todayStartDateTime();
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [startDate, setStartDate] = useState(() => defaultStartDateTime());
  const [endDate, setEndDate] = useState(() => defaultEndDateTime());

  const [competitionType, setCompetitionType] =
    useState<CompetitionType>("doubles");
  const [doublesFormat, setDoublesFormat] = useState<"fixed" | "rotating">(
    "rotating"
  );
  const [tournamentFormat, setTournamentFormat] =
    useState<TournamentFormat>("round_robin");
  const [legsInput, setLegsInput] = useState("1");

  const [roundMode, setRoundMode] = useState<"single" | "best_of">("single");
  const [bestOfInput, setBestOfInput] = useState("3");
  const [targetScoreInput, setTargetScoreInput] = useState("21");
  const [deuceEnabled, setDeuceEnabled] = useState(true);
  const [maxDeuceInput, setMaxDeuceInput] = useState("30");
  const [roundRobinMode, setRoundRobinMode] =
    useState<RoundRobinMode>("normal");
  const [timeLimitInput, setTimeLimitInput] = useState("15");

  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && (!user || role !== "host")) {
      router.replace("/");
    }
  }, [loading, user, role, router]);

  function getNormalizedTargetScore(): number {
    const parsed = Math.floor(Number(targetScoreInput));
    if (!Number.isFinite(parsed) || parsed < 1) return 21;
    return Math.min(99, parsed);
  }

  function getNormalizedMaxDeuce(target: number): number {
    const minValid = Math.min(99, target + 1);
    const parsed = Math.floor(Number(maxDeuceInput));
    if (!Number.isFinite(parsed) || parsed <= target) return minValid;
    return Math.min(99, parsed);
  }

  function applyTargetScore(nextTarget: number) {
    const clamped = Math.max(1, Math.min(99, nextTarget));
    setTargetScoreInput(String(clamped));
    setMaxDeuceInput(String(Math.min(99, clamped + 9)));
  }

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
      setRoundMode("single");
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (startDate < todayMin) {
      setError("Waktu mulai minimal hari ini.");
      return;
    }
    if (endDate < todayMin) {
      setError("Waktu berakhir tidak boleh sebelum hari ini.");
      return;
    }
    if (endDate < startDate) {
      setError("Waktu berakhir tidak boleh lebih awal dari waktu mulai.");
      return;
    }

    const targetScore = getNormalizedTargetScore();
    const maxDeuceScore = deuceEnabled
      ? getNormalizedMaxDeuce(targetScore)
      : targetScore;
    const isTimeLimit =
      tournamentFormat === "round_robin" && roundRobinMode === "time_limit";
    const bestOf =
      isTimeLimit || roundMode === "single"
        ? 1
        : normalizeOddBestOf(bestOfInput);
    const parsedLegs = Math.floor(Number(legsInput));
    const legs =
      tournamentFormat === "knockout"
        ? 1
        : Number.isFinite(parsedLegs) && parsedLegs >= 1
          ? Math.min(10, parsedLegs)
          : 1;
    const parsedMinutes = Math.floor(Number(timeLimitInput));
    const timeLimitMinutes =
      Number.isFinite(parsedMinutes) && parsedMinutes >= 1
        ? Math.min(120, parsedMinutes)
        : 15;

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
          legs,
          startDate: new Date(startDate).toISOString(),
          endDate: new Date(endDate).toISOString(),
          matchSettings: {
            gameFormat: bestOf > 1 ? "best_of_3" : "single_game",
            bestOf,
            targetScore,
            deuceEnabled,
            maxDeuceScore,
            roundRobinMode:
              tournamentFormat === "knockout" ? "normal" : roundRobinMode,
            timeLimitSeconds: isTimeLimit ? timeLimitMinutes * 60 : null,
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

  const endMin = startDate > todayMin ? startDate : todayMin;
  const parsedTargetForPreset = Number(targetScoreInput);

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
          {/* Informasi Liga */}
          <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-300">
              Informasi Liga
            </h2>
            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">Nama Liga</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Liga Josjis"
                className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-zinc-400">Lokasi</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="GOR Wergu Wetan"
                className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 min-w-0">
                <label className="text-xs text-zinc-400">Waktu Mulai</label>
                <input
                  type="datetime-local"
                  required
                  min={todayMin}
                  value={startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartDate(nextStart);
                    if (endDate && nextStart > endDate) {
                      setEndDate(nextStart);
                    }
                  }}
                  className="block w-full min-w-0 max-w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-3 text-sm text-white tabular-nums appearance-none focus:outline-none focus:border-[#5CD669]"
                />
              </div>
              <div className="space-y-1.5 min-w-0">
                <label className="text-xs text-zinc-400">Waktu Berakhir</label>
                <input
                  type="datetime-local"
                  required
                  min={endMin}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="block w-full min-w-0 max-w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-3 text-sm text-white tabular-nums appearance-none focus:outline-none focus:border-[#5CD669]"
                />
              </div>
            </div>
          </section>

          {/* Format Kompetisi */}
          <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-4">
            <h2 className="text-sm font-semibold text-zinc-300">
              Format Kompetisi
            </h2>

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-sm text-zinc-300">Jenis</span>
              <SegmentedControl
                className="w-[224px]"
                equalWidth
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
                  className="w-[224px]"
                  equalWidth
                  value={doublesFormat}
                  onChange={handleDoublesFormatChange}
                  options={[
                    { value: "fixed", label: "Fixed" },
                    { value: "rotating", label: "Rotating" },
                  ]}
                />
              </div>
            )}

            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-sm text-zinc-300">Sistem</span>
              <SegmentedControl
                className="w-[224px]"
                equalWidth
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

            {tournamentFormat === "round_robin" && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-3">
                  <label className="text-sm text-zinc-300">Jumlah Leg</label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={10}
                    value={legsInput}
                    onChange={(e) => setLegsInput(e.target.value)}
                    onBlur={() => {
                      const n = Math.floor(Number(legsInput));
                      setLegsInput(
                        String(Number.isFinite(n) && n >= 1 ? Math.min(10, n) : 1)
                      );
                    }}
                    className="w-24 h-10 rounded-full bg-[#121214] border border-white/[0.12] px-3 text-center text-sm font-semibold tabular-nums text-white focus:outline-none focus:border-[#5CD669]"
                  />
                </div>
                <p className="text-xs text-zinc-500">
                  Jumlah putaran pertemuan. Contoh: 3 peserta dengan 2 leg
                  menghasilkan 6 pertandingan.
                </p>
              </div>
            )}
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
                  className="w-[224px]"
                  equalWidth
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
              <div className="space-y-2">
                <label className="text-xs text-zinc-400">
                  Durasi pertandingan dalam menit. Pertandingan berjalan 1 round
                  dan hasil seri diperbolehkan.
                </label>
                <div className="flex items-center gap-2">
                  {[10, 15, 20].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setTimeLimitInput(String(m))}
                      className={`rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums transition cursor-pointer ${
                        Number(timeLimitInput) === m
                          ? "bg-white text-black"
                          : "bg-[#242426] text-zinc-300"
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={120}
                    value={timeLimitInput}
                    onChange={(e) => setTimeLimitInput(e.target.value)}
                    onBlur={() => {
                      const n = Math.floor(Number(timeLimitInput));
                      setTimeLimitInput(
                        String(
                          Number.isFinite(n) && n >= 1 ? Math.min(120, n) : 15
                        )
                      );
                    }}
                    className="w-20 h-9 rounded-full bg-[#121214] border border-white/[0.12] px-3 text-center text-sm tabular-nums text-white focus:outline-none focus:border-[#5CD669]"
                  />
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-sm text-zinc-300">Round</span>
                  <SegmentedControl
                    className="w-[224px]"
                    equalWidth
                    value={roundMode}
                    onChange={setRoundMode}
                    options={[
                      { value: "single", label: "1 Round" },
                      { value: "best_of", label: "Best of" },
                    ]}
                  />
                </div>

                {roundMode === "best_of" && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <label className="text-sm text-zinc-300">
                        Jumlah Round (Best of)
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={3}
                        max={9}
                        step={2}
                        value={bestOfInput}
                        onChange={(e) => setBestOfInput(e.target.value)}
                        onBlur={() =>
                          setBestOfInput(String(normalizeOddBestOf(bestOfInput)))
                        }
                        className="w-24 h-10 rounded-full bg-[#121214] border border-white/[0.12] px-3 text-center text-sm font-semibold tabular-nums text-white focus:outline-none focus:border-[#5CD669]"
                      />
                    </div>
                    <p className="text-xs text-zinc-500">
                      Gunakan angka ganjil, misalnya 3, 5, atau 7.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs text-zinc-400">Target Skor</label>
                  <div className="flex items-center gap-2">
                    {[15, 21].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyTargetScore(preset)}
                        className={`rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums transition cursor-pointer ${
                          parsedTargetForPreset === preset
                            ? "bg-white text-black"
                            : "bg-[#242426] text-zinc-300"
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={99}
                      value={targetScoreInput}
                      onChange={(e) => {
                        setTargetScoreInput(e.target.value);
                        const parsed = Math.floor(Number(e.target.value));
                        if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 99) {
                          setMaxDeuceInput(String(Math.min(99, parsed + 9)));
                        }
                      }}
                      onBlur={() => {
                        const normalized = getNormalizedTargetScore();
                        setTargetScoreInput(String(normalized));
                        const curMax = Math.floor(Number(maxDeuceInput));
                        if (!Number.isFinite(curMax) || curMax <= normalized) {
                          setMaxDeuceInput(String(Math.min(99, normalized + 9)));
                        }
                      }}
                      placeholder="Skor"
                      className="w-24 h-9 rounded-full bg-[#121214] border border-white/[0.12] px-3 text-center text-sm tabular-nums text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <div>
                    <p className="text-sm font-medium text-white">
                      Aktifkan Deuce
                    </p>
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
                      inputMode="numeric"
                      max={99}
                      value={maxDeuceInput}
                      onChange={(e) => setMaxDeuceInput(e.target.value)}
                      onBlur={() => {
                        const target = getNormalizedTargetScore();
                        setMaxDeuceInput(String(getNormalizedMaxDeuce(target)));
                      }}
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
