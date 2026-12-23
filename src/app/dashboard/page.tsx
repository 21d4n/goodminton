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
import { ChevronDown, Menu, Plus, Search, Trash2, Trophy } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { AppMenu } from "@/components/AppMenu";
import { apiFetch } from "@/lib/api-client";
import { getFirebaseDb } from "@/lib/firebase/client";
import { toIsoString } from "@/lib/firebase/serialize";
import { ConfirmSheet, StatusChip, ToastPill } from "@/components/ui/Primitives";
import {
  formatCompetitionShort,
  formatTournamentLabel,
} from "@/lib/constants";
import type { League, LeagueStatus } from "@/types/firestore";

type StatusFilter = "all" | LeagueStatus;

export default function DashboardPage() {
  const router = useRouter();
  const { user, role, loading, configured, logoutHost } = useAuth();
  const [leagues, setLeagues] = useState<League[]>([]);
  const [fetching, setFetching] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [menuOpen, setMenuOpen] = useState(false);
  const [toDelete, setToDelete] = useState<League | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  async function handleDeleteLeague() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/leagues/${toDelete.id}`, { method: "DELETE" });
      setToast({ message: `Liga "${toDelete.name}" dihapus.`, type: "success" });
      setToDelete(null);
      setTimeout(() => setToast(null), 2600);
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Gagal menghapus liga.",
        type: "error",
      });
      setTimeout(() => setToast(null), 2600);
    } finally {
      setDeleting(false);
    }
  }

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

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leagues.filter((l) => {
      if (statusFilter !== "all" && l.status !== statusFilter) return false;
      if (!q) return true;
      return (
        l.name.toLowerCase().includes(q) ||
        l.location.toLowerCase().includes(q) ||
        l.invite.code.toLowerCase().includes(q)
      );
    });
  }, [leagues, search, statusFilter]);

  const activeLeagues = filtered.filter((l) => l.status === "active");
  const upcomingLeagues = filtered.filter((l) => l.status === "upcoming");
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

  function renderLeagueCard(league: League, mutedIcon = false) {
    return (
      <div
        key={league.id}
        onClick={() => router.push(`/league/${league.id}`)}
        className="w-full text-left rounded-[18px] bg-[#1A1A1C] px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#222224] active:scale-[0.99] transition cursor-pointer"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div
            className={`w-9 h-9 rounded-xl bg-[#262629] flex items-center justify-center shrink-0 ${
              mutedIcon ? "text-zinc-400" : "text-[#5CD669]"
            }`}
          >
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
        <div className="flex items-center gap-2 shrink-0">
          <StatusChip status={league.status} />
          <button
            type="button"
            aria-label={`Hapus liga ${league.name}`}
            onClick={(e) => {
              e.stopPropagation();
              setToDelete(league);
            }}
            className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-black text-white pb-12">
      <div className="max-w-3xl mx-auto px-4 md:px-6 pt-5 space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between gap-3">
          <h1 className="text-[30px] font-bold tracking-tight text-white">
            Liga Saya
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

        {/* Search Bar + Status Dropdown */}
        <div className="flex items-center gap-2.5">
          <div className="flex-1 h-11 rounded-full bg-[#161618] border border-white/[0.10] px-4 flex items-center gap-2.5 focus-within:border-white/30 transition min-w-0">
            <Search className="w-[18px] h-[18px] text-zinc-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari liga, lokasi, atau kode..."
              className="w-full bg-transparent text-sm text-white placeholder:text-zinc-500 focus:outline-none min-w-0"
            />
          </div>

          <div className="relative shrink-0">
            <select
              aria-label="Filter status liga"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              className="appearance-none h-11 rounded-full bg-[#161618] border border-white/[0.12] pl-4 pr-9 text-sm font-medium text-white focus:outline-none focus:border-white/30 transition cursor-pointer"
            >
              <option value="all" className="bg-[#161618] text-white">
                Semua
              </option>
              <option value="active" className="bg-[#161618] text-white">
                Aktif
              </option>
              <option value="upcoming" className="bg-[#161618] text-white">
                Mendatang
              </option>
              <option value="completed" className="bg-[#161618] text-white">
                Selesai
              </option>
            </select>
            <ChevronDown className="w-4 h-4 text-zinc-400 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
          </div>
        </div>

        {/* Content */}
        {fetching ? (
          <div className="space-y-2.5 animate-pulse">
            <div className="h-[68px] rounded-[18px] bg-[#1A1A1C]" />
            <div className="h-[68px] rounded-[18px] bg-[#1A1A1C]" />
          </div>
        ) : leagues.length === 0 ? (
          <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center space-y-3">
            <p className="text-sm text-zinc-400">Belum ada liga dibuat.</p>
            <button
              type="button"
              onClick={() => router.push("/leagues/new")}
              className="rounded-full bg-white text-black font-semibold text-sm px-5 py-2 hover:bg-zinc-200 active:scale-[0.98] transition cursor-pointer"
            >
              Buat Liga
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-6 text-center">
            <p className="text-sm text-zinc-400">
              Tidak ada liga pada filter ini.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Section: Aktif */}
            {activeLeagues.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-white">Aktif</h2>
                <div className="space-y-2.5">
                  {activeLeagues.map((league) => renderLeagueCard(league))}
                </div>
              </section>
            )}

            {/* Section: Mendatang */}
            {upcomingLeagues.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-white">Mendatang</h2>
                <div className="space-y-2.5">
                  {upcomingLeagues.map((league) => renderLeagueCard(league))}
                </div>
              </section>
            )}

            {/* Section: Selesai */}
            {completedLeagues.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-lg font-bold text-white">Selesai</h2>
                <div className="space-y-2.5">
                  {completedLeagues.map((league) =>
                    renderLeagueCard(league, true)
                  )}
                </div>
              </section>
            )}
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

      <ConfirmSheet
        open={Boolean(toDelete)}
        title={`Hapus Liga "${toDelete?.name}"?`}
        description="Seluruh peserta, jadwal, skor, klasemen, kode undangan, dan sesi guest liga ini akan dihapus permanen."
        confirmLabel="Ya, Hapus Permanen"
        destructive
        busy={deleting}
        onConfirm={handleDeleteLeague}
        onCancel={() => setToDelete(null)}
      />

      <ToastPill message={toast?.message ?? null} type={toast?.type} />
    </main>
  );
}
