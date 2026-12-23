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
import {
  Clock,
  LogOut,
  Plus,
  Search,
  Trophy,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { getFirebaseDb } from "@/lib/firebase/client";
import { toIsoString } from "@/lib/firebase/serialize";
import {
  FloatingBottomNav,
  StatusChip,
} from "@/components/ui/Primitives";
import {
  formatCompetitionShort,
  formatTournamentLabel,
} from "@/lib/constants";
import type { League } from "@/types/firestore";

export default function DashboardPage() {
  const router = useRouter();
  const { user, role, loading, configured, logoutHost } = useAuth();
  const [leagues, setLeagues] = useState<League[]>([]);
  const [fetching, setFetching] = useState(true);
  const [search, setSearch] = useState("");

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return leagues;
    return leagues.filter(
      (l) =>
        l.name.toLowerCase().includes(q) ||
        l.location.toLowerCase().includes(q) ||
        l.invite.code.toLowerCase().includes(q)
    );
  }, [leagues, search]);

  const activeLeagues = filtered.filter(
    (l) => l.status === "active" || l.status === "upcoming"
  );
  const completedLeagues = filtered.filter((l) => l.status === "completed");

  if (loading || !user || role !== "host") {
    return (
      <main className="min-h-screen bg-black p-4">
        <div className="max-w-3xl mx-auto space-y-4 pt-6 animate-pulse">
          <div className="h-8 w-40 rounded-full bg-white/[0.08]" />
          <div className="h-11 w-full rounded-full bg-white/[0.06]" />
          <div className="h-20 w-full rounded-[18px] bg-[#1A1A1C]" />
          <div className="h-20 w-full rounded-[18px] bg-[#1A1A1C]" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white pb-28">
      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-5 space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-[30px] font-bold tracking-tight text-white">
            Liga Saya
          </h1>
          <button
            type="button"
            onClick={async () => {
              await logoutHost();
              router.replace("/");
            }}
            aria-label="Keluar"
            className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-zinc-300 hover:text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </header>

        {/* Pill Search Bar */}
        <div className="w-full h-11 rounded-full bg-[#161618] border border-white/[0.10] px-4 flex items-center gap-2.5 focus-within:border-white/30 transition">
          <Search className="w-[18px] h-[18px] text-zinc-400 shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari liga, lokasi, atau kode..."
            className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none"
          />
        </div>

        {/* Section 1: Aktif & Mendatang */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">Aktif & Mendatang</h2>
            <button
              type="button"
              onClick={() => router.push("/leagues/new")}
              className="text-sm font-medium text-[#5CD669] hover:opacity-80 transition cursor-pointer"
            >
              + Buat Liga
            </button>
          </div>

          {fetching ? (
            <div className="space-y-2.5 animate-pulse">
              <div className="h-[68px] rounded-[18px] bg-[#1A1A1C]" />
              <div className="h-[68px] rounded-[18px] bg-[#1A1A1C]" />
            </div>
          ) : activeLeagues.length === 0 ? (
            <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center space-y-3">
              <p className="text-sm text-zinc-400">
                Belum ada liga aktif atau mendatang.
              </p>
              <button
                type="button"
                onClick={() => router.push("/leagues/new")}
                className="rounded-full bg-white text-black font-semibold text-sm px-5 py-2 hover:bg-zinc-200 active:scale-[0.98] transition cursor-pointer"
              >
                Buat Liga Pertama
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeLeagues.map((league) => (
                <button
                  key={league.id}
                  type="button"
                  onClick={() => router.push(`/league/${league.id}`)}
                  className="w-full text-left rounded-[18px] bg-[#1A1A1C] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#222224] active:scale-[0.99] transition cursor-pointer"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-[#262629] flex items-center justify-center text-[#5CD669] shrink-0">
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
                  <StatusChip status={league.status} />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Section 2: Riwayat Selesai */}
        {completedLeagues.length > 0 && (
          <section className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">Selesai</h2>
              <button
                type="button"
                onClick={() => router.push("/history")}
                className="text-sm font-medium text-[#5CD669] hover:opacity-80 transition cursor-pointer"
              >
                Lihat semua
              </button>
            </div>

            <div className="space-y-2.5">
              {completedLeagues.slice(0, 5).map((league) => (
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
                        • {league.location}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-white text-black text-sm font-semibold px-4 py-1.5 shrink-0">
                    Lihat
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <FloatingBottomNav
        items={[
          {
            key: "leagues",
            label: "Liga",
            icon: <Trophy className="w-5 h-5" />,
            active: true,
            onClick: () => router.push("/dashboard"),
          },
          {
            key: "history",
            label: "Riwayat",
            icon: <Clock className="w-5 h-5" />,
            active: false,
            onClick: () => router.push("/history"),
          },
        ]}
        actionButton={{
          label: "Buat Liga Baru",
          icon: <Plus className="w-6 h-6" />,
          onClick: () => router.push("/leagues/new"),
        }}
      />
    </main>
  );
}
