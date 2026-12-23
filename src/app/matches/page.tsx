"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Menu,
  Plus,
  Trophy,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AppMenu } from "@/components/AppMenu";
import { AvatarBadge } from "@/components/ui/Primitives";
import { getFirebaseDb } from "@/lib/firebase/client";
import { toIsoString, toNullableIsoString } from "@/lib/firebase/serialize";
import type { League, Match } from "@/types/firestore";

function toLocalDateKey(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function isoToLocalDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return toLocalDateKey(d);
}

interface DateTab {
  key: string;
  label: string;
  isToday: boolean;
}

function buildDateTabs(): DateTab[] {
  const tabs: DateTab[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);

  for (let offset = -7; offset <= 7; offset++) {
    const d = new Date(base);
    d.setDate(base.getDate() + offset);
    const key = toLocalDateKey(d);
    let label: string;
    if (offset === -1) label = "Kemarin";
    else if (offset === 0) label = "Hari Ini";
    else if (offset === 1) label = "Besok";
    else {
      label = d.toLocaleDateString("id-ID", {
        weekday: "short",
        day: "numeric",
        month: "short",
      });
    }
    tabs.push({ key, label, isToday: offset === 0 });
  }
  return tabs;
}

export default function HostMatchesPage() {
  const router = useRouter();
  const { user, role, loading, configured, logoutHost } = useAuth();

  const dateTabs = useMemo(() => buildDateTabs(), []);
  const todayKey = useMemo(() => toLocalDateKey(new Date()), []);
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [leagues, setLeagues] = useState<League[]>([]);
  const [matchesByLeague, setMatchesByLeague] = useState<
    Record<string, Match[]>
  >({});
  const [fetching, setFetching] = useState(true);
  const [collapsedLeagues, setCollapsedLeagues] = useState<Set<string>>(
    new Set()
  );
  const [menuOpen, setMenuOpen] = useState(false);

  const todayTabRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user || role !== "host") {
      router.replace("/");
    }
  }, [loading, user, role, router]);

  // Center "Hari Ini" in the horizontal date strip on initial mount
  useEffect(() => {
    todayTabRef.current?.scrollIntoView({
      inline: "center",
      block: "nearest",
    });
  }, [loading]);

  // Load host's leagues
  useEffect(() => {
    if (!configured || !user || role !== "host") return;
    const db = getFirebaseDb();
    const q = query(
      collection(db, "leagues"),
      where("hostId", "==", user.uid),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: League[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            hostId: data.hostId,
            name: data.name,
            location: data.location,
            competitionType: data.competitionType,
            doublesFormat: data.doublesFormat ?? null,
            tournamentFormat: data.tournamentFormat,
            legs: typeof data.legs === "number" ? data.legs : 1,
            status: data.status,
            startDate: toIsoString(data.startDate),
            endDate: toIsoString(data.endDate),
            matchSettings: data.matchSettings,
            invite: data.invite,
            createdAt: toIsoString(data.createdAt),
            updatedAt: toIsoString(data.updatedAt),
          };
        });
        setLeagues(list);
        setFetching(false);
      },
      () => {
        setFetching(false);
      }
    );
    return unsub;
  }, [configured, user, role]);

  // Filter leagues active on the selected calendar date
  const visibleLeagues = useMemo(() => {
    return leagues.filter((league) => {
      const startKey = isoToLocalDateKey(league.startDate);
      const endKey = isoToLocalDateKey(league.endDate);
      if (!startKey || !endKey) return selectedDate === todayKey;
      return selectedDate >= startKey && selectedDate <= endKey;
    });
  }, [leagues, selectedDate, todayKey]);

  const visibleLeagueIdsKey = useMemo(
    () => visibleLeagues.map((l) => l.id).join(","),
    [visibleLeagues]
  );

  // Subscribe to matches for leagues visible on the selected date
  useEffect(() => {
    if (!configured || !user || role !== "host") return;
    const ids = visibleLeagueIdsKey ? visibleLeagueIdsKey.split(",") : [];
    if (ids.length === 0) return;

    const db = getFirebaseDb();
    const unsubs = ids.map((leagueId) => {
      const q = query(
        collection(db, "leagues", leagueId, "matches"),
        orderBy("round", "asc"),
        orderBy("matchOrder", "asc")
      );
      return onSnapshot(
        q,
        (snap) => {
          const list: Match[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              round: d.round ?? 1,
              matchOrder: d.matchOrder ?? 1,
              status: d.status ?? "scheduled",
              sideA: d.sideA ?? { participantIds: [], displayName: "TBD" },
              sideB: d.sideB ?? { participantIds: [], displayName: "TBD" },
              knockoutMeta: d.knockoutMeta ?? null,
              currentGame: d.currentGame ?? 1,
              liveScore: d.liveScore ?? { sideA: 0, sideB: 0 },
              games: Array.isArray(d.games) ? d.games : [],
              timer: d.timer
                ? {
                    state: d.timer.state,
                    startedAt: toNullableIsoString(d.timer.startedAt),
                    elapsedSeconds: d.timer.elapsedSeconds ?? 0,
                  }
                : null,
              winner: d.winner ?? null,
              completedAt: toNullableIsoString(d.completedAt),
              completedBy: d.completedBy ?? null,
              updatedAt: toIsoString(d.updatedAt),
            };
          });
          setMatchesByLeague((prev) => ({ ...prev, [leagueId]: list }));
        },
        () => {
          // Ignore transient listener errors during logout
        }
      );
    });

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [configured, user, role, visibleLeagueIdsKey]);

  function toggleLeague(leagueId: string) {
    setCollapsedLeagues((prev) => {
      const next = new Set(prev);
      if (next.has(leagueId)) next.delete(leagueId);
      else next.add(leagueId);
      return next;
    });
  }

  if (loading || !user || role !== "host") {
    return (
      <main className="min-h-screen bg-black p-4">
        <div className="max-w-3xl mx-auto space-y-4 pt-6 animate-pulse">
          <div className="h-8 w-44 rounded-full bg-white/[0.08]" />
          <div className="h-10 w-full rounded-full bg-white/[0.06]" />
          <div className="h-32 w-full rounded-[20px] bg-[#1A1A1C]" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white pb-12">
      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-5 space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <h1 className="font-brand text-[28px] font-bold tracking-tight text-white">
            goodminton
          </h1>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => router.push("/leagues/new")}
              aria-label="Buat Liga"
              className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-[#5CD669] hover:bg-[#242426] active:scale-95 transition cursor-pointer"
            >
              <Plus className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Buka Menu"
              className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Scrollable Date Tabs */}
        <div className="-mx-4 px-4 md:-mx-6 md:px-6 flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 border-b border-white/[0.06] scroll-px-4">
          {dateTabs.map((tab) => {
            const active = selectedDate === tab.key;
            return (
              <button
                key={tab.key}
                ref={tab.isToday ? todayTabRef : undefined}
                type="button"
                onClick={() => setSelectedDate(tab.key)}
                className={`px-3.5 py-2 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer shrink-0 ${
                  active
                    ? "bg-white text-black"
                    : "bg-[#18181A] text-zinc-400 hover:text-white border border-white/[0.08]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* League-Grouped Matches */}
        {fetching ? (
          <div className="space-y-3 animate-pulse">
            <div className="h-36 rounded-[20px] bg-[#1A1A1C]" />
            <div className="h-36 rounded-[20px] bg-[#1A1A1C]" />
          </div>
        ) : visibleLeagues.length === 0 ? (
          <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center space-y-4">
            <p className="text-sm text-zinc-400">
              Tidak ada jadwal liga pada tanggal ini.
            </p>
            <div className="flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => router.push("/dashboard")}
                className="rounded-full bg-[#242426] border border-white/[0.08] text-white font-semibold text-xs px-4 py-2 hover:bg-[#2E2E30] transition cursor-pointer"
              >
                Lihat Semua Liga
              </button>
              <button
                type="button"
                onClick={() => router.push("/leagues/new")}
                className="rounded-full bg-white text-black font-semibold text-xs px-4 py-2 hover:bg-zinc-200 transition cursor-pointer"
              >
                Buat Liga
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleLeagues.map((league) => {
              const leagueMatches = matchesByLeague[league.id] ?? [];
              const collapsed = collapsedLeagues.has(league.id);
              const leagueCompleted = league.status === "completed";

              return (
                <section
                  key={league.id}
                  className="rounded-[20px] bg-[#161618] border border-white/[0.06] overflow-hidden"
                >
                  {/* League Accordion Header */}
                  <div className="bg-[#222224] px-4 py-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        router.push(`/league/${league.id}?from=matches`)
                      }
                      className="flex items-center gap-2.5 min-w-0 text-left hover:opacity-85 transition cursor-pointer"
                    >
                      <div className="w-7 h-7 rounded-lg bg-[#2E2E30] flex items-center justify-center text-[#5CD669] shrink-0">
                        <Trophy className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white truncate">
                          {league.name}
                        </p>
                        <p className="text-[11px] text-zinc-400 truncate">
                          {league.location || "-"}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                    </button>

                    <button
                      type="button"
                      aria-label={collapsed ? "Buka daftar" : "Tutup daftar"}
                      onClick={() => toggleLeague(league.id)}
                      className="flex items-center gap-1.5 text-zinc-400 hover:text-white transition cursor-pointer shrink-0"
                    >
                      <span className="min-w-[24px] h-6 px-1.5 rounded-md bg-[#2E2E30] text-xs font-semibold text-zinc-200 flex items-center justify-center tabular-nums">
                        {leagueMatches.length}
                      </span>
                      {collapsed ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronUp className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Matches List inside League */}
                  {!collapsed &&
                    (leagueMatches.length === 0 ? (
                      <div className="px-4 py-5 text-center space-y-2">
                        <p className="text-xs text-zinc-400">
                          Jadwal pertandingan belum dibuat.
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            router.push(`/league/${league.id}?from=matches`)
                          }
                          className="text-xs font-semibold text-[#5CD669] hover:opacity-80 cursor-pointer"
                        >
                          Buka Liga
                        </button>
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.06]">
                        {leagueMatches.map((m) => {
                          const cancelled =
                            m.status === "cancelled" ||
                            (leagueCompleted && m.status !== "completed");
                          const isTbd =
                            m.sideA.participantIds.length === 0 ||
                            m.sideB.participantIds.length === 0;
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
                              onClick={() => {
                                if (cancelled || isTbd) return;
                                if (m.status === "completed") {
                                  router.push(
                                    `/league/${league.id}?from=matches`
                                  );
                                  return;
                                }
                                router.push(
                                  `/league/${league.id}/match/${m.id}?from=matches`
                                );
                              }}
                              className={`min-h-[64px] px-3.5 py-3 flex items-center gap-2 transition ${
                                cancelled || isTbd
                                  ? "opacity-50 cursor-default"
                                  : "hover:bg-white/[0.03] active:bg-white/[0.05] cursor-pointer"
                              }`}
                            >
                              {/* Side A */}
                              <div className="flex-1 flex items-center justify-end gap-2 text-right min-w-0">
                                <span
                                  className={`text-[14px] truncate ${
                                    cancelled
                                      ? "text-zinc-500 line-through"
                                      : m.status === "completed" &&
                                          m.winner === "sideB"
                                        ? "text-zinc-400 font-normal"
                                        : "text-white font-medium"
                                  }`}
                                >
                                  {m.sideA.displayName}
                                </span>
                                <AvatarBadge
                                  name={m.sideA.displayName}
                                  size="sm"
                                />
                              </div>

                              {/* Center */}
                              <div className="w-[82px] shrink-0 flex flex-col items-center justify-center text-center">
                                {cancelled ? (
                                  <span className="text-[11px] font-medium text-zinc-500">
                                    Dibatalkan
                                  </span>
                                ) : m.status === "scheduled" ? (
                                  <span className="text-xs font-semibold text-zinc-400">
                                    vs
                                  </span>
                                ) : m.status === "live" ? (
                                  <>
                                    <span className="text-[15px] font-bold text-[#5CD669] tabular-nums">
                                      {m.liveScore.sideA} - {m.liveScore.sideB}
                                    </span>
                                    <span className="text-[10px] font-bold text-[#EF4444]">
                                      LIVE
                                    </span>
                                  </>
                                ) : (
                                  <span className="text-[15px] font-bold text-white tabular-nums">
                                    {sideAWins} - {sideBWins}
                                  </span>
                                )}
                              </div>

                              {/* Side B */}
                              <div className="flex-1 flex items-center justify-start gap-2 text-left min-w-0">
                                <AvatarBadge
                                  name={m.sideB.displayName}
                                  size="sm"
                                />
                                <span
                                  className={`text-[14px] truncate ${
                                    cancelled
                                      ? "text-zinc-500 line-through"
                                      : m.status === "completed" &&
                                          m.winner === "sideA"
                                        ? "text-zinc-400 font-normal"
                                        : "text-white font-medium"
                                  }`}
                                >
                                  {m.sideB.displayName}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                </section>
              );
            })}
          </div>
        )}
      </div>

      <AppMenu
        open={menuOpen}
        isHost
        userName={user.displayName || user.email || ""}
        onClose={() => setMenuOpen(false)}
        onLogout={async () => {
          await logoutHost();
          router.replace("/");
        }}
      />
    </main>
  );
}
