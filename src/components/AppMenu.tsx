"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  History,
  Info,
  LogOut,
  Plus,
  Sparkles,
  Trophy,
} from "lucide-react";
import { BWF_RULES_URL } from "@/lib/constants";

export function AppMenu({
  open,
  isHost,
  userName,
  leagueId,
  onClose,
  onOpenInfo,
  onLogout,
}: {
  open: boolean;
  isHost: boolean;
  userName: string;
  leagueId?: string;
  onClose: () => void;
  onOpenInfo?: () => void;
  onLogout: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden">
      {/* Full-viewport backdrop with subtle blur & darken (avoids mobile landscape crop) */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
        onClick={onClose}
      />
      {/* Anchored slightly below the top-right hamburger button */}
      <div className="relative z-10 max-w-4xl mx-auto px-4 md:px-6 pt-16 flex justify-end pointer-events-none">
        <div
          onClick={(e) => e.stopPropagation()}
          className="pointer-events-auto w-full max-w-[300px] sm:max-w-xs rounded-[28px] bg-[#0E0E10] border border-white/[0.12] p-4 shadow-2xl shadow-black/80"
        >
        <div className="flex items-center justify-between px-1 pb-4">
          <h2 className="text-2xl font-bold text-white">Menu</h2>
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs text-zinc-400 truncate max-w-[140px]">
              {isHost ? userName || "Host" : "Guest"}
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#242426] border border-white/15 flex items-center justify-center text-sm font-bold text-white shrink-0">
              {isHost ? (userName?.[0] ?? "H").toUpperCase() : "G"}
            </div>
          </div>
        </div>

        <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] px-3 py-6">
          {isHost ? (
            <div className="grid grid-cols-3 gap-y-7 gap-x-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push("/leagues/new");
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <Plus className="w-7 h-7 text-[#5CD669]" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Buat Liga
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push("/dashboard");
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <Trophy className="w-7 h-7 text-white" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Liga
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  router.push("/history");
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <History className="w-7 h-7 text-white" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Riwayat
                </span>
              </button>

              {leagueId && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push(`/league/${leagueId}/prompts`);
                  }}
                  className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
                >
                  <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#5CD669] to-[#3B82F6] flex items-center justify-center text-black">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <span className="text-[12px] font-medium text-zinc-200">
                    AI Prompt
                  </span>
                </button>
              )}

              <a
                href={BWF_RULES_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition"
              >
                <BookOpen className="w-7 h-7 text-white" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Aturan BWF
                </span>
              </a>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <LogOut className="w-7 h-7 text-red-400" />
                <span className="text-[12px] font-medium text-red-400">
                  Logout
                </span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-x-2">
              {onOpenInfo && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInfo();
                  }}
                  className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
                >
                  <Info className="w-7 h-7 text-white" />
                  <span className="text-[12px] font-medium text-zinc-200">
                    Info Liga
                  </span>
                </button>
              )}

              <a
                href={BWF_RULES_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition"
              >
                <BookOpen className="w-7 h-7 text-white" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Aturan BWF
                </span>
              </a>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <LogOut className="w-7 h-7 text-red-400" />
                <span className="text-[12px] font-medium text-red-400">
                  Keluar Sesi
                </span>
              </button>
            </div>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
