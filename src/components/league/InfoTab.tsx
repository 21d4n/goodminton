"use client";

import { Copy, Check } from "lucide-react";
import { useState } from "react";
import { StatusChip } from "@/components/ui/Primitives";
import {
  formatCompetitionShort,
  formatTournamentLabel,
} from "@/lib/constants";
import { getBestOf } from "@/lib/engine/scoring";
import type { League, Participant } from "@/types/firestore";

function formatDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function InfoTab({
  league,
  participants,
  onCopyInvite,
}: {
  league: League;
  participants: Participant[];
  onCopyInvite: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const activeCount = participants.filter((p) => p.status === "active").length;
  const bestOf = getBestOf(league.matchSettings);
  const isRoundRobin = league.tournamentFormat === "round_robin";
  const isTimeLimit =
    isRoundRobin && league.matchSettings.roundRobinMode === "time_limit";

  function handleCopy() {
    onCopyInvite();
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-4">
      {/* Informasi Umum */}
      <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-white">Informasi Liga</h2>
          <StatusChip status={league.status} />
        </div>

        <div className="divide-y divide-white/[0.06] text-sm">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Nama Liga</span>
            <span className="text-white font-medium text-right">
              {league.name}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Lokasi</span>
            <span className="text-white font-medium text-right">
              {league.location || "-"}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Waktu Mulai</span>
            <span className="text-white font-medium tabular-nums text-right">
              {formatDateTimeId(league.startDate)}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Waktu Berakhir</span>
            <span className="text-white font-medium tabular-nums text-right">
              {formatDateTimeId(league.endDate)}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Peserta Aktif</span>
            <span className="text-white font-medium tabular-nums">
              {activeCount}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Kode Undangan</span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#242426] border border-white/[0.10] px-3 py-1 text-xs font-bold tracking-widest tabular-nums text-white hover:bg-[#2E2E30] transition cursor-pointer"
            >
              <span>{league.invite.code}</span>
              {copied ? (
                <Check className="w-3.5 h-3.5 text-[#5CD669]" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Format & Aturan Pertandingan */}
      <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Format & Aturan Pertandingan
        </h2>

        <div className="divide-y divide-white/[0.06] text-sm">
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Jenis Kompetisi</span>
            <span className="text-white font-medium text-right">
              {formatCompetitionShort(
                league.competitionType,
                league.doublesFormat
              )}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Sistem</span>
            <span className="text-white font-medium text-right">
              {formatTournamentLabel(league.tournamentFormat)}
            </span>
          </div>
          {isRoundRobin && (
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-zinc-400">Jumlah Leg</span>
              <span className="text-white font-medium tabular-nums">
                {league.legs ?? 1} Leg
              </span>
            </div>
          )}
          <div className="py-2.5 flex items-center justify-between gap-4">
            <span className="text-zinc-400">Mode</span>
            <span className="text-white font-medium">
              {isTimeLimit ? "Time Limit" : "Normal"}
            </span>
          </div>
          {isTimeLimit ? (
            <div className="py-2.5 flex items-center justify-between gap-4">
              <span className="text-zinc-400">Durasi</span>
              <span className="text-white font-medium tabular-nums">
                {Math.round((league.matchSettings.timeLimitSeconds ?? 0) / 60)}{" "}
                menit (seri diperbolehkan)
              </span>
            </div>
          ) : (
            <>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-zinc-400">Round</span>
                <span className="text-white font-medium">
                  {bestOf > 1 ? `Best of ${bestOf}` : "1 Round"}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-zinc-400">Target Skor</span>
                <span className="text-white font-medium tabular-nums">
                  {league.matchSettings.targetScore}
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-4">
                <span className="text-zinc-400">Aturan Deuce</span>
                <span className="text-white font-medium tabular-nums text-right">
                  {league.matchSettings.deuceEnabled
                    ? `Aktif (maks ${league.matchSettings.maxDeuceScore})`
                    : "Nonaktif"}
                </span>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
