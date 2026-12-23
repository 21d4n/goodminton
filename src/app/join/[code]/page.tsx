"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, Lock, MapPin, Trophy } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { StatusChip } from "@/components/ui/Primitives";
import {
  formatCompetitionShort,
  formatTournamentLabel,
} from "@/lib/constants";
import type {
  CompetitionType,
  DoublesFormat,
  LeagueStatus,
  TournamentFormat,
} from "@/types/firestore";

interface LeaguePreview {
  id: string;
  name: string;
  location: string;
  competitionType: CompetitionType;
  doublesFormat: DoublesFormat;
  tournamentFormat: TournamentFormat;
  status: LeagueStatus;
  hasPassword: boolean;
}

export default function JoinLeaguePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { signInGuestToken } = useAuth();
  const code = (params.code ?? "").toUpperCase();

  const [preview, setPreview] = useState<LeaguePreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [password, setPassword] = useState("");
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadPreview() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/guest/preview?code=${encodeURIComponent(code)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Kode tidak ditemukan.");
        if (active) setPreview(data.league);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Gagal memuat liga.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    if (code) loadPreview();
    return () => {
      active = false;
    };
  }, [code]);

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setJoining(true);
    try {
      const res = await fetch("/api/guest/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ code, password: password || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Gagal bergabung ke liga.");
      await signInGuestToken(data.customToken);
      router.replace(`/league/${data.leagueId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal bergabung ke liga.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <main className="min-h-screen bg-black text-white px-4 py-6">
      <div className="max-w-md mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Kembali"
            onClick={() => router.push("/")}
            className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="rounded-full bg-[#18181A] border border-white/[0.12] px-3.5 py-1.5 text-xs font-bold tracking-widest tabular-nums text-zinc-200">
            KODE: {code}
          </span>
          <div className="w-10" />
        </div>

        {loading ? (
          <div className="rounded-[24px] bg-[#1A1A1C] p-6 space-y-4 animate-pulse">
            <div className="h-6 w-2/3 rounded-full bg-white/[0.08]" />
            <div className="h-4 w-1/2 rounded-full bg-white/[0.06]" />
            <div className="h-11 w-full rounded-full bg-white/[0.08]" />
          </div>
        ) : preview ? (
          <form
            onSubmit={handleJoin}
            className="rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-5 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-12 h-12 rounded-2xl bg-[#242426] border border-white/[0.08] flex items-center justify-center text-[#5CD669] shrink-0">
                  <Trophy className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-xl font-bold text-white truncate">
                    {preview.name}
                  </h1>
                  <p className="text-xs text-zinc-400 flex items-center gap-1 mt-0.5 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{preview.location}</span>
                  </p>
                </div>
              </div>
              <StatusChip status={preview.status} />
            </div>

            <div className="flex flex-wrap gap-2 text-xs text-zinc-300">
              <span className="rounded-full bg-[#242426] px-3 py-1">
                {formatCompetitionShort(
                  preview.competitionType,
                  preview.doublesFormat
                )}
              </span>
              <span className="rounded-full bg-[#242426] px-3 py-1">
                {formatTournamentLabel(preview.tournamentFormat)}
              </span>
            </div>

            {preview.hasPassword && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-zinc-400 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Password Liga</span>
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan password undangan..."
                  className="w-full h-11 rounded-full bg-[#121214] border border-white/[0.12] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
                />
              </div>
            )}

            {error && <p className="text-xs text-red-400">{error}</p>}

            <button
              type="submit"
              disabled={joining}
              className="w-full h-11 rounded-full bg-white text-black font-semibold text-sm hover:bg-zinc-200 active:scale-[0.98] transition disabled:opacity-50 cursor-pointer"
            >
              {joining ? "Masuk ke Liga..." : "Masuk ke Liga"}
            </button>
          </form>
        ) : (
          <div className="rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-6 text-center space-y-4">
            <p className="text-sm text-red-400">
              {error || "Kode undangan tidak valid."}
            </p>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="rounded-full bg-white text-black font-semibold text-sm px-6 py-2.5 hover:bg-zinc-200 transition cursor-pointer"
            >
              Kembali ke Beranda
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
