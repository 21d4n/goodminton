"use client";

import { useMemo, useState } from "react";
import { AvatarBadge, SegmentedControl } from "@/components/ui/Primitives";
import { computeStandings } from "@/lib/engine/standings";
import type { League, Match, Participant } from "@/types/firestore";

type FormResult = "W" | "D" | "L";

function computeRecentForm(
  matches: Match[]
): Map<string, FormResult[]> {
  const completed = matches
    .filter((m) => m.status === "completed" && m.winner !== null)
    .sort((a, b) => {
      const ta = new Date(a.completedAt ?? a.updatedAt).getTime();
      const tb = new Date(b.completedAt ?? b.updatedAt).getTime();
      return ta - tb;
    });

  const formMap = new Map<string, FormResult[]>();
  const pushResult = (id: string, res: FormResult) => {
    const arr = formMap.get(id) ?? [];
    arr.push(res);
    if (arr.length > 5) arr.shift();
    formMap.set(id, arr);
  };

  for (const m of completed) {
    const resA: FormResult =
      m.winner === "draw" ? "D" : m.winner === "sideA" ? "W" : "L";
    const resB: FormResult =
      m.winner === "draw" ? "D" : m.winner === "sideB" ? "W" : "L";
    for (const id of m.sideA.participantIds) pushResult(id, resA);
    for (const id of m.sideB.participantIds) pushResult(id, resB);
  }

  return formMap;
}

function getRankStyle(rank: number): { bar: string | null; text: string } {
  if (rank === 1) return { bar: "bg-[#EAB308]", text: "text-[#EAB308]" }; // Gold
  if (rank === 2) return { bar: "bg-[#CBD5E1]", text: "text-[#CBD5E1]" }; // Silver
  if (rank === 3) return { bar: "bg-[#CD7F32]", text: "text-[#CD7F32]" }; // Bronze
  return { bar: null, text: "text-white" };
}

export function StandingsTab({
  league,
  participants,
  matches,
}: {
  league: League;
  participants: Participant[];
  matches: Match[];
}) {
  const [viewMode, setViewMode] = useState<"table" | "form">("table");

  const rows = useMemo(
    () => computeStandings(participants, matches),
    [participants, matches]
  );

  const formMap = useMemo(() => computeRecentForm(matches), [matches]);

  const entityLabel =
    league.competitionType === "doubles" && league.doublesFormat === "fixed"
      ? "Tim"
      : "Pemain";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <SegmentedControl
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: "table", label: "Klasemen" },
            { value: "form", label: "Form" },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center">
          <p className="text-sm text-zinc-400">
            Belum ada peserta atau klasemen untuk ditampilkan.
          </p>
        </div>
      ) : viewMode === "form" ? (
        <div className="rounded-[20px] bg-[#18181A] border border-white/[0.06] overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.06] text-xs font-medium text-zinc-400">
                <th className="py-3 pl-3 pr-1 w-8 text-center">#</th>
                <th className="py-3 px-2">{entityLabel}</th>
                <th className="py-3 px-2 text-right">5 Terakhir</th>
                <th className="py-3 pl-1.5 pr-3 text-center w-11 text-white">
                  PTS
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.map((row, idx) => {
                const rank = idx + 1;
                const rankStyle = getRankStyle(rank);
                const recent = formMap.get(row.participantId) ?? [];

                return (
                  <tr
                    key={row.participantId}
                    className="h-[52px] hover:bg-white/[0.02] transition relative"
                  >
                    <td
                      className={`pl-3 pr-1 text-center text-sm font-semibold tabular-nums relative ${rankStyle.text}`}
                    >
                      {rankStyle.bar && (
                        <span
                          className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full ${rankStyle.bar}`}
                        />
                      )}
                      {rank}
                    </td>
                    <td className="px-2 max-w-[140px] sm:max-w-none">
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarBadge name={row.name} size="xs" />
                        <span className="truncate text-[14px] font-medium text-white">
                          {row.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-2">
                      <div className="flex items-center justify-end gap-1">
                        {recent.length === 0 ? (
                          <span className="text-xs text-zinc-500">-</span>
                        ) : (
                          recent.map((res, i) => (
                            <span
                              key={i}
                              className={`w-6 h-6 rounded-md text-[11px] font-bold inline-flex items-center justify-center ${
                                res === "W"
                                  ? "bg-[#5CD669] text-black"
                                  : res === "D"
                                    ? "bg-zinc-600 text-white"
                                    : "bg-[#EF4444] text-white"
                              }`}
                            >
                              {res}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="pl-1.5 pr-3 text-center text-sm font-bold text-white tabular-nums">
                      {row.leaguePoints}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-[20px] bg-[#18181A] border border-white/[0.06] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.06] text-xs font-medium text-zinc-400">
                  <th className="py-3 pl-3 pr-1 w-8 text-center">#</th>
                  <th className="py-3 px-2">{entityLabel}</th>
                  <th className="py-3 px-1.5 text-center w-9">P</th>
                  <th className="py-3 px-1.5 text-center w-9">W</th>
                  <th className="py-3 px-1.5 text-center w-9">D</th>
                  <th className="py-3 px-1.5 text-center w-9">L</th>
                  <th className="py-3 px-1.5 text-center whitespace-nowrap">
                    +/-
                  </th>
                  <th className="py-3 px-1.5 text-center w-11">GD</th>
                  <th className="py-3 px-1.5 text-center w-12">WR</th>
                  <th className="py-3 pl-1.5 pr-3 text-center w-11 text-white">
                    PTS
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {rows.map((row, idx) => {
                  const rank = idx + 1;
                  const rankStyle = getRankStyle(rank);
                  return (
                    <tr
                      key={row.participantId}
                      className="h-[52px] hover:bg-white/[0.02] transition relative"
                    >
                      <td
                        className={`pl-3 pr-1 text-center text-sm font-semibold tabular-nums relative ${rankStyle.text}`}
                      >
                        {rankStyle.bar && (
                          <span
                            className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full ${rankStyle.bar}`}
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
                      <td className="px-1.5 text-center text-sm text-zinc-400 tabular-nums">
                        {row.drawn}
                      </td>
                      <td className="px-1.5 text-center text-sm text-zinc-400 tabular-nums">
                        {row.lost}
                      </td>
                      <td className="px-1.5 text-center text-xs text-zinc-300 tabular-nums whitespace-nowrap">
                        {row.pointsFor}-{row.pointsAgainst}
                      </td>
                      <td className="px-1.5 text-center text-sm text-zinc-200 tabular-nums">
                        {row.pointDiff > 0 ? `+${row.pointDiff}` : row.pointDiff}
                      </td>
                      <td className="px-1.5 text-center text-xs text-zinc-300 tabular-nums">
                        {Math.round(row.winRate)}%
                      </td>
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

      <div className="px-1 text-xs text-zinc-500 space-y-1 leading-relaxed">
        <p>
          Poin: Menang 3, Seri 1, Kalah 0. Urutan tie-breaker: Menang, selisih
          skor, head-to-head, lalu jumlah main.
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
