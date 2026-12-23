"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ChevronLeft,
  Menu,
  Share2,
  Trophy,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { useLeagueData } from "@/hooks/useLeagueData";
import { StandingsTab } from "@/components/league/StandingsTab";
import { MatchesTab } from "@/components/league/MatchesTab";
import { ParticipantsTab } from "@/components/league/ParticipantsTab";
import { SettingsTab } from "@/components/league/SettingsTab";
import { AppMenu } from "@/components/AppMenu";
import { ToastPill } from "@/components/ui/Primitives";
import {
  formatCompetitionShort,
  formatTournamentLabel,
} from "@/lib/constants";
import { getBestOf } from "@/lib/engine/scoring";

type LeagueTab =
  | "standings"
  | "schedule"
  | "history"
  | "participants"
  | "settings";

export default function LeagueDetailPage() {
  const params = useParams<{ leagueId: string }>();
  const router = useRouter();
  const { user, logoutHost, logoutGuest } = useAuth();
  const leagueId = params.leagueId;

  const { league, participants, matches, isHost, loading, error } =
    useLeagueData(leagueId);

  const [activeTab, setActiveTab] = useState<LeagueTab>("schedule");
  const [tabInitialized, setTabInitialized] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ message, type });
      toastTimerRef.current = setTimeout(() => setToast(null), 2600);
    },
    []
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Set default tab once league loads: Klasemen for Round Robin, Jadwal for Knockout
  useEffect(() => {
    if (league && !tabInitialized) {
      setActiveTab(
        league.tournamentFormat === "round_robin" ? "standings" : "schedule"
      );
      setTabInitialized(true);
    }
  }, [league, tabInitialized]);

  async function copyInvite() {
    if (!league) return;
    const url = `${window.location.origin}/join/${league.invite.code}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Tautan undangan (${league.invite.code}) disalin.`);
    } catch {
      showToast(`Kode undangan: ${league.invite.code}`);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-black text-white">
        <div className="bg-[#121214] p-4 space-y-4 animate-pulse">
          <div className="h-10 w-full rounded-full bg-white/[0.06]" />
          <div className="h-12 w-2/3 rounded-2xl bg-white/[0.08]" />
        </div>
        <div className="max-w-4xl mx-auto p-4 space-y-3 animate-pulse">
          <div className="h-48 rounded-[20px] bg-[#1A1A1C]" />
        </div>
      </main>
    );
  }

  if (error || !league) {
    return (
      <main className="min-h-screen bg-black text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-[24px] bg-[#1A1A1C] border border-white/[0.08] p-6 text-center space-y-4">
          <p className="text-sm text-red-400">
            {error || "Liga tidak ditemukan."}
          </p>
          <button
            type="button"
            onClick={() => router.replace("/")}
            className="rounded-full bg-white text-black font-semibold text-sm px-6 py-2.5 hover:bg-zinc-200 transition cursor-pointer"
          >
            Kembali ke Beranda
          </button>
        </div>
      </main>
    );
  }

  const isRoundRobin = league.tournamentFormat === "round_robin";

  const tabs: Array<{ key: LeagueTab; label: string }> = [
    ...(isRoundRobin ? [{ key: "standings" as const, label: "Klasemen" }] : []),
    { key: "schedule", label: isRoundRobin ? "Jadwal" : "Bracket" },
    { key: "history", label: "Riwayat" },
    ...(isHost
      ? [
          { key: "participants" as const, label: "Peserta" },
          { key: "settings" as const, label: "Pengaturan" },
        ]
      : []),
  ];

  return (
    <main className="min-h-screen bg-black text-white pb-12">
      {/* Header Area */}
      <header className="bg-[#121214] border-b border-white/[0.06]">
        <div className="max-w-4xl mx-auto px-4 md:px-6 pt-3">
          {/* Top Control Bar */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              aria-label="Kembali"
              onClick={() => router.push(isHost ? "/dashboard" : "/")}
              className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              {/* Grouped Control Pill */}
              <div className="inline-flex items-center gap-1 p-1 rounded-full bg-[#18181A] border border-white/[0.12]">
                <button
                  type="button"
                  aria-label="Bagikan undangan"
                  onClick={copyInvite}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] transition cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={copyInvite}
                  className="rounded-full bg-white text-black font-semibold text-xs px-3.5 py-1.5 tabular-nums hover:bg-zinc-200 active:scale-[0.98] transition cursor-pointer"
                >
                  {league.invite.code}
                </button>
              </div>

              <button
                type="button"
                aria-label="Buka Menu"
                onClick={() => setMenuOpen(true)}
                className="w-10 h-10 rounded-full bg-[#18181A] border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Hero Block */}
          <div className="mt-5 mb-4 flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-[#1F1F22] border border-white/10 flex items-center justify-center text-[#5CD669] shrink-0">
              <Trophy className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold tracking-tight text-white truncate">
                {league.name}
              </h1>
              <p className="text-sm text-zinc-400 truncate">
                {league.location} •{" "}
                {formatCompetitionShort(
                  league.competitionType,
                  league.doublesFormat
                )}{" "}
                • {formatTournamentLabel(league.tournamentFormat)}
              </p>
            </div>
          </div>

          {/* Horizontal Navigation Tabs */}
          <div className="flex items-center gap-6 overflow-x-auto no-scrollbar">
            {tabs.map((t) => {
              const active = activeTab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setActiveTab(t.key)}
                  className={`pb-3 text-[15px] font-semibold whitespace-nowrap transition border-b-2 cursor-pointer ${
                    active
                      ? "text-white border-white"
                      : "text-zinc-400 border-transparent hover:text-zinc-200"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 md:px-6 pt-5">
        {activeTab === "standings" && isRoundRobin && (
          <StandingsTab
            league={league}
            participants={participants}
            matches={matches}
          />
        )}

        {activeTab === "schedule" && (
          <MatchesTab
            league={league}
            matches={matches}
            isHost={isHost}
            onToast={showToast}
          />
        )}

        {activeTab === "history" && (
          <MatchesTab
            league={league}
            matches={matches}
            isHost={isHost}
            historyOnly
            onToast={showToast}
          />
        )}

        {activeTab === "participants" && isHost && (
          <ParticipantsTab
            league={league}
            participants={participants}
            matches={matches}
            onScheduleGenerated={() => setActiveTab("schedule")}
            onToast={showToast}
          />
        )}

        {activeTab === "settings" && isHost && (
          <SettingsTab league={league} onToast={showToast} />
        )}
      </div>

      {/* Hamburger Menu */}
      <AppMenu
        open={menuOpen}
        isHost={isHost}
        userName={user?.displayName || user?.email || ""}
        leagueId={league.id}
        onClose={() => setMenuOpen(false)}
        onOpenInfo={() => setInfoOpen(true)}
        onLogout={async () => {
          if (isHost) {
            await logoutHost();
          } else {
            await logoutGuest();
          }
          router.replace("/");
        }}
      />

      {/* Guest Info Liga Sheet */}
      {infoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
          onClick={() => setInfoOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[28px] bg-[#121214] border border-white/[0.12] p-5 space-y-4"
          >
            <h2 className="text-lg font-bold text-white">Info & Aturan Liga</h2>
            <div className="rounded-2xl bg-[#1A1A1C] p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-400">Format</span>
                <span className="text-white font-medium">
                  {formatCompetitionShort(
                    league.competitionType,
                    league.doublesFormat
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Sistem</span>
                <span className="text-white font-medium">
                  {formatTournamentLabel(league.tournamentFormat)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Round</span>
                <span className="text-white font-medium">
                  {getBestOf(league.matchSettings) > 1
                    ? `Best of ${getBestOf(league.matchSettings)}`
                    : "1 Round"}
                </span>
              </div>
              {isRoundRobin && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">Jumlah Leg</span>
                  <span className="text-white font-medium tabular-nums">
                    {league.legs ?? 1} Leg
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-zinc-400">Target Skor</span>
                <span className="text-white font-medium tabular-nums">
                  {league.matchSettings.targetScore}
                  {league.matchSettings.deuceEnabled
                    ? ` (Deuce maks ${league.matchSettings.maxDeuceScore})`
                    : " (Tanpa Deuce)"}
                </span>
              </div>
              {league.matchSettings.roundRobinMode === "time_limit" && (
                <div className="flex justify-between">
                  <span className="text-zinc-400">Time Limit</span>
                  <span className="text-white font-medium tabular-nums">
                    {Math.round((league.matchSettings.timeLimitSeconds ?? 0) / 60)}{" "}
                    menit (seri diperbolehkan)
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setInfoOpen(false)}
              className="w-full rounded-full bg-white text-black py-2.5 text-sm font-semibold cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      <ToastPill message={toast?.message ?? null} type={toast?.type} />
    </main>
  );
}
