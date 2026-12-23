"use client";

import { useMemo, useState } from "react";
import { BookOpen } from "lucide-react";
import { AvatarBadge, SegmentedControl } from "@/components/ui/Primitives";
import { computeStandings } from "@/lib/engine/standings";
import { BWF_RULES_URL } from "@/lib/constants";
import type { League, Match, Participant } from "@/types/firestore";

export function StandingsTab({
  league,
  participants,
  matches,
}: {
  league: League;
  participants: Participant[];
  matches: Match[];
}) {
  const [viewMode, setViewMode] = useState<"short" | "full">("short");

  // Always apply full tie-breaker (including head-to-head) on live data
  const rows = useMemo(
    () => computeStandings(participants, matches),
    [participants, matches]
  );

  const entityLabel =
    league.competitionType === "doubles" && league.doublesFormat === "fixed"
      ? "Tim"
      : "Pemain";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <SegmentedControl
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: "short", label: "Ringkas" },
            { value: "full", label: "Lengkap" },
          ]}
        />
        <a
          href={BWF_RULES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#18181A] border border-white/[0.12] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#242426] transition"
        >
          <BookOpen className="w-3.5 h-3.5 text-[#5CD669]" />
          <span>Aturan BWF</span>
        </a>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center">
          <p className="text-sm text-zinc-400">
            Belum ada peserta atau klasemen untuk ditampilkan.
          </p>
        </div>
      ) : (
        <div className="rounded-[20px] bg-[#18181A] border border-white/[0.06] overflow-hidden">
          <div className={viewMode === "full" ? "overflow-x-auto" : ""}>
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] text-xs font-medium text-zinc-400">
                  <th className="py-3 pl-3 pr-1 w-8 text-center">#</th>
                  <th className="py-3 px-2">{entityLabel}</th>
                  <th className="py-3 px-1.5 text-center w-9">M</th>
                  <th className="py-3 px-1.5 text-center w-9">W</th>
                  {viewMode === "full" && (
                    <>
                      <th className="py-3 px-1.5 text-center w-9">D</th>
                      <th className="py-3 px-1.5 text-center w-9">L</th>
                      <th className="py-3 px-1.5 text-center whitespace-nowrap">
                        +/-
                      </th>
                    </>
                  )}
                  <th className="py-3 px-1.5 text-center w-11">GD</th>
                  {viewMode === "full" && (
                    <th className="py-3 px-1.5 text-center w-12">WR</th>
                  )}
                  <th className="py-3 pl-1.5 pr-3 text-center w-11 text-white">
                    PTS
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map((row, idx) => {
                  const rank = idx + 1;
                  const zoneColor =
                    rank === 1
                      ? "bg-[#5CD669]"
                      : rank <= 3
                        ? "bg-[#3B82F6]"
                        : null;
                  return (
                    <tr
                      key={row.participantId}
                      className="h-[52px] hover:bg-white/[0.02] transition relative"
                    >
                      <td className="pl-3 pr-1 text-center text-sm font-medium text-white tabular-nums relative">
                        {zoneColor && (
                          <span
                            className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full ${zoneColor}`}
                          />
                        )}
                        {rank}
                      </td>
                      <td className="px-2 max-w-[160px] sm:max-w-none">
                        <div className="flex items-center gap-2 min-w-0">
                          <AvatarBadge name={row.name} size="xs" />
                          <span className="truncate text-[14px] font-medium text-white">
                            {row.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-1.5 text-center text-sm text-zinc-200 tabular-nums">
                        {row.played}
                      </td>
                      <td className="px-1.5 text-center text-sm text-zinc-200 tabular-nums">
                        {row.won}
                      </td>
                      {viewMode === "full" && (
                        <>
                          <td className="px-1.5 text-center text-sm text-zinc-400 tabular-nums">
                            {row.drawn}
                          </td>
                          <td className="px-1.5 text-center text-sm text-zinc-400 tabular-nums">
                            {row.lost}
                          </td>
                          <td className="px-1.5 text-center text-xs text-zinc-300 tabular-nums whitespace-nowrap">
                            {row.pointsFor}-{row.pointsAgainst}
                          </td>
                        </>
                      )}
                      <td className="px-1.5 text-center text-sm text-zinc-200 tabular-nums">
                        {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
                      </td>
                      {viewMode === "full" && (
                        <td className="px-1.5 text-center text-xs text-zinc-300 tabular-nums">
                          {Math.round(row.winRate)}%
                        </td>
                      )}
                      <td className="pl-1.5 pr-3 text-center text-sm font-bold text-white tabular-nums">
                        {row.leaguePoints}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="px-1 text-xs text-zinc-500 space-y-1">
        <p>
          Poin: Menang 3 • Seri 1 • Kalah 0 · Tie-breaker: Menang → Selisih Skor →
          Head-to-Head → Main
        </p>
        {league.competitionType === "doubles" &&
          league.doublesFormat === "rotating" && (
            <p className="text-zinc-400">
              Klasemen Rotating Doubles dihitung per individu.
            </p>
          )}
      </div>
    </div>
  );
}
