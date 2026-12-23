"use client";

import { useEffect } from "react";
import {
  BookOpen,
  History,
  Info,
  KeyRound,
  LogOut,
  Settings,
  Sparkles,
  Users,
} from "lucide-react";
import { BWF_RULES_URL } from "@/lib/constants";

export function ExpandedMenu({
  open,
  isHost,
  userName,
  onClose,
  onNavigateTab,
  onOpenPrompts,
  onOpenHistory,
  onOpenInfo,
  onCopyInvite,
  onLogout,
}: {
  open: boolean;
  isHost: boolean;
  userName: string;
  onClose: () => void;
  onNavigateTab: (tab: "participants" | "settings") => void;
  onOpenPrompts: () => void;
  onOpenHistory: () => void;
  onOpenInfo: () => void;
  onCopyInvite: () => void;
  onLogout: () => void;
}) {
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
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-start justify-center sm:justify-end p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm mt-12 rounded-[28px] bg-[#0E0E10] border border-white/[0.10] p-4 shadow-2xl shadow-black/90"
      >
        <div className="flex items-center justify-between px-1 pb-4">
          <h2 className="text-2xl font-bold text-white">Menu</h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">
              {isHost ? userName || "Host" : "Guest"}
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#242426] border border-white/15 flex items-center justify-center text-sm font-bold text-white">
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
                  onOpenPrompts();
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#5CD669] to-[#3B82F6] flex items-center justify-center text-black">
                  <Sparkles className="w-5 h-5" />
                </span>
                <span className="text-[12px] font-medium text-zinc-200">
                  AI Prompt
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateTab("participants");
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <Users className="w-7 h-7 text-white" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Peserta
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onCopyInvite();
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <KeyRound className="w-7 h-7 text-white" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Undangan
                </span>
              </button>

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
                  onOpenHistory();
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <History className="w-7 h-7 text-white" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Riwayat Liga
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigateTab("settings");
                }}
                className="flex flex-col items-center gap-2 text-center active:scale-95 transition cursor-pointer"
              >
                <Settings className="w-7 h-7 text-white" />
                <span className="text-[12px] font-medium text-zinc-200">
                  Pengaturan
                </span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-x-2">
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
  );
}
