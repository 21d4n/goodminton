"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
} from "firebase/firestore";
import { Menu, Search, Trophy } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AppMenu } from "@/components/AppMenu";
import { getFirebaseDb } from "@/lib/firebase/client";
import { toIsoString } from "@/lib/firebase/serialize";
import {
  formatCompetitionShort,
  formatTournamentLabel,
} from "@/lib/constants";
import type { League } from "@/types/firestore";

export default function LeagueHistoryPage() {
  const router = useRouter();
  const { user, role, loading, configured, logoutHost } = useAuth();
  const [leagues, setLeagues] = useState<League[]>([]);
  const [search, setSearch] = useState("");
  const [fetching, setFetching] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user || role !== "host") {
      router.replace("/");
    }
  }, [loading, user, role, router]);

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
        const list: League[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              hostId: data.hostId,
              name: data.name,
              location: data.location,
              competitionType: data.competitionType,
              doublesFormat: data.doublesFormat ?? null,
              tournamentFormat: data.tournamentFormat,
              status: data.status,
              startDate: toIsoString(data.startDate),
              endDate: toIsoString(data.endDate),
              matchSettings: data.matchSettings,
              invite: data.invite,
              createdAt: toIsoString(data.createdAt),
              updatedAt: toIsoString(data.updatedAt),
            };
          })
          .filter((l) => l.status === "completed");
        setLeagues(list);
        setFetching(false);
      },
      () => setFetching(false)
    );
    return unsub;
  }, [configured, user, role]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return leagues;
    return leagues.filter(
      (l) =>
        l.name.toLowerCase().includes(q) || l.location.toLowerCase().includes(q)
    );
  }, [leagues, search]);

  if (loading || !user || role !== "host") {
    return (
      <main className="min-h-screen bg-black p-4">
        <div className="max-w-3xl mx-auto space-y-4 pt-6 animate-pulse">
          <div className="h-8 w-40 rounded-full bg-white/[0.08]" />
          <div className="h-11 w-full rounded-full bg-white/[0.06]" />
          <div className="h-20 w-full rounded-[18px] bg-[#1A1A1C]" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white pb-12">
      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-5 space-y-6">
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-[30px] font-bold tracking-tight text-white">
            Riwayat Liga
          </h1>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Buka Menu"
            className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
        </header>

        <div className="w-full h-11 rounded-full bg-[#161618] border border-white/[0.10] px-4 flex items-center gap-2.5 focus-within:border-white/30 transition">
          <Search className="w-[18px] h-[18px] text-zinc-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari riwayat liga..."
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
        </div>

        {fetching ? (
          <div className="space-y-2.5 animate-pulse">
            <div className="h-[68px] rounded-[18px] bg-[#1A1A1C]" />
            <div className="h-[68px] rounded-[18px] bg-[#1A1A1C]" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center">
            <p className="text-sm text-zinc-400">
              Belum ada liga yang selesai.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((league) => (
              <div
                key={league.id}
                onClick={() => router.push(`/league/${league.id}`)}
                className="rounded-[18px] bg-[#1A1A1C] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#222224] transition cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#262629] flex items-center justify-center text-zinc-400 shrink-0">
                    <Trophy className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[15px] font-medium text-white truncate">
                      {league.name}
                    </p>
                    <p className="text-xs text-zinc-400 truncate">
                      {formatCompetitionShort(
                        league.competitionType,
                        league.doublesFormat
                      )}{" "}
                      • {formatTournamentLabel(league.tournamentFormat)} •{" "}
                      {league.location}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-white text-black text-sm font-semibold px-4 py-1.5 shrink-0">
                  Lihat
                </span>
              </div>
            ))}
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
