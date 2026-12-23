"use client";

import { useEffect, type ReactNode } from "react";
import { getInitials } from "@/lib/constants";
import type { LeagueStatus } from "@/types/firestore";

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className = "",
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex p-1 rounded-full bg-[#1A1A1C] border border-white/[0.06] ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`rounded-full px-4 py-1.5 text-sm transition cursor-pointer ${
              active
                ? "bg-[#3A3A3C] text-[#5CD669] font-semibold"
                : "text-white/80 hover:text-white font-medium"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export function AvatarBadge({
  name,
  size = "sm",
}: {
  name: string;
  size?: "xs" | "sm" | "md";
}) {
  const sizeClass =
    size === "xs"
      ? "w-6 h-6 text-[10px]"
      : size === "md"
        ? "w-9 h-9 text-xs"
        : "w-7 h-7 text-[11px]";
  return (
    <span
      className={`${sizeClass} rounded-full bg-[#2A2A2E] text-white font-bold inline-flex items-center justify-center shrink-0 select-none`}
    >
      {getInitials(name)}
    </span>
  );
}

export function StatusChip({ status }: { status: LeagueStatus }) {
  const styles: Record<LeagueStatus, { label: string; cls: string }> = {
    active: { label: "Aktif", cls: "bg-[#5CD669]/15 text-[#5CD669]" },
    upcoming: { label: "Mendatang", cls: "bg-[#3B82F6]/15 text-[#60A5FA]" },
    completed: { label: "Selesai", cls: "bg-zinc-800 text-zinc-400" },
  };
  const cfg = styles[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold shrink-0 ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

export function ConfirmSheet({
  open,
  title,
  description,
  children,
  confirmLabel = "Konfirmasi",
  cancelLabel = "Batal",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description?: string;
  children?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-[28px] bg-[#121214] border border-white/[0.12] p-5 shadow-2xl shadow-black/90 space-y-4"
      >
        <div className="space-y-1.5">
          <h2 className="text-lg font-bold text-white">{title}</h2>
          {description && (
            <p className="text-sm text-zinc-400 leading-relaxed">{description}</p>
          )}
        </div>
        {children}
        <div className="flex items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex-1 rounded-full bg-[#242426] border border-white/[0.08] py-2.5 text-sm font-semibold text-white hover:bg-[#2E2E30] active:scale-[0.98] transition disabled:opacity-50 cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`flex-1 rounded-full py-2.5 text-sm font-semibold active:scale-[0.98] transition disabled:opacity-50 cursor-pointer ${
              destructive
                ? "bg-red-500/20 text-red-400 border border-red-500/35 hover:bg-red-500/30"
                : "bg-white text-black hover:bg-zinc-200"
            }`}
          >
            {busy ? "Memproses..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ToastPill({
  message,
  type = "success",
}: {
  message: string | null;
  type?: "success" | "error";
}) {
  if (!message) return null;
  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full flex justify-center">
      <div className="inline-flex items-center gap-2 rounded-full bg-[#242426] border border-white/[0.12] px-4 py-2.5 text-sm text-white shadow-xl max-w-[calc(100vw-32px)]">
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            type === "error" ? "bg-[#EF4444]" : "bg-[#5CD669]"
          }`}
        />
        <span className="text-center leading-snug">{message}</span>
      </div>
    </div>
  );
}

export interface BottomNavItem {
  key: string;
  label: string;
  icon: ReactNode;
  active: boolean;
  onClick: () => void;
}

export function FloatingBottomNav({
  items,
  actionButton,
}: {
  items: BottomNavItem[];
  actionButton?: {
    label: string;
    icon: ReactNode;
    onClick: () => void;
  };
}) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-32px)] max-w-md flex items-center gap-2.5"
    >
      <div className="flex-1 min-w-0 flex items-center justify-around p-1.5 rounded-full bg-[#18181A]/90 backdrop-blur-xl border border-white/[0.12] shadow-2xl shadow-black/80">
        {items.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={item.onClick}
            className={`flex flex-col items-center gap-0.5 rounded-full px-2.5 sm:px-4 py-1.5 min-w-0 transition cursor-pointer ${
              item.active
                ? "bg-white/[0.12] text-[#5CD669]"
                : "text-white/80 hover:text-white"
            }`}
          >
            {item.icon}
            <span className="text-[11px] font-medium leading-tight truncate">
              {item.label}
            </span>
          </button>
        ))}
      </div>
      {actionButton && (
        <button
          type="button"
          aria-label={actionButton.label}
          onClick={actionButton.onClick}
          className="w-14 h-14 shrink-0 rounded-full bg-[#18181A]/90 backdrop-blur-xl border border-white/[0.12] flex items-center justify-center text-white hover:bg-[#242426] active:scale-95 transition shadow-2xl shadow-black/80 cursor-pointer"
        >
          {actionButton.icon}
        </button>
      )}
    </nav>
  );
}
