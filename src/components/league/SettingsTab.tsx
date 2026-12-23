"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Check, KeyRound } from "lucide-react";
import { ConfirmSheet } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api-client";
import type { League } from "@/types/firestore";

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SettingsTab({
  league,
  onToast,
}: {
  league: League;
  onToast: (msg: string, type?: "success" | "error") => void;
}) {
  const router = useRouter();
  const [name, setName] = useState(league.name);
  const [location, setLocation] = useState(league.location);
  const [startDate, setStartDate] = useState(() =>
    toLocalDateTimeInput(league.startDate)
  );
  const [endDate, setEndDate] = useState(() =>
    toLocalDateTimeInput(league.endDate)
  );
  const [inviteActive, setInviteActive] = useState(league.invite.isActive);
  const [togglingInvite, setTogglingInvite] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [ending, setEnding] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setName(league.name);
    setLocation(league.location);
    setStartDate(toLocalDateTimeInput(league.startDate));
    setEndDate(toLocalDateTimeInput(league.endDate));
    setInviteActive(league.invite.isActive);
  }, [
    league.name,
    league.location,
    league.startDate,
    league.endDate,
    league.invite.isActive,
  ]);

  async function handleToggleInviteActive() {
    if (togglingInvite) return;
    const next = !inviteActive;
    setInviteActive(next);
    setTogglingInvite(true);
    try {
      await apiFetch(`/api/leagues/${league.id}`, {
        method: "PATCH",
        body: JSON.stringify({ inviteActive: next }),
      });
      onToast(
        next ? "Akses undangan diaktifkan." : "Akses undangan dinonaktifkan."
      );
    } catch (err) {
      setInviteActive(!next);
      onToast(
        err instanceof Error ? err.message : "Gagal mengubah status undangan.",
        "error"
      );
    } finally {
      setTogglingInvite(false);
    }
  }

  const inviteLink =
    typeof window !== "undefined"
      ? `${window.location.origin}/join/${league.invite.code}`
      : `/join/${league.invite.code}`;

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(inviteLink);
      setCopied(true);
      onToast("Tautan undangan disalin.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast("Gagal menyalin tautan.", "error");
    }
  }

  async function handleSaveInfo(e: React.FormEvent) {
    e.preventDefault();
    if (startDate && endDate && endDate < startDate) {
      onToast(
        "Waktu berakhir tidak boleh lebih awal dari waktu mulai.",
        "error"
      );
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/api/leagues/${league.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          location,
          inviteActive,
          startDate: startDate ? new Date(startDate).toISOString() : undefined,
          endDate: endDate ? new Date(endDate).toISOString() : undefined,
        }),
      });
      onToast("Pengaturan liga disimpan.");
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal menyimpan pengaturan.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleUpdatePassword(remove: boolean) {
    if (!remove && newPassword.trim().length < 3) {
      onToast("Password minimal 3 karakter.", "error");
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/api/leagues/${league.id}`, {
        method: "PATCH",
        body: JSON.stringify({ password: remove ? null : newPassword.trim() }),
      });
      setNewPassword("");
      onToast(remove ? "Password undangan dihapus." : "Password undangan diperbarui.");
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal memperbarui password.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleEndLeague() {
    setEnding(true);
    try {
      await apiFetch(`/api/leagues/${league.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "completed" }),
      });
      setConfirmEnd(false);
      onToast("Liga telah diakhiri.");
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal mengakhiri liga.",
        "error"
      );
    } finally {
      setEnding(false);
    }
  }

  async function handleDeleteLeague() {
    setDeleting(true);
    try {
      await apiFetch(`/api/leagues/${league.id}`, { method: "DELETE" });
      setConfirmDelete(false);
      router.replace("/dashboard");
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal menghapus liga.",
        "error"
      );
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Invite Card */}
      <section className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#5CD669]" />
            <span>Undangan Liga</span>
          </h3>
          <span className="rounded-full bg-[#242426] px-3 py-1 text-xs font-bold tracking-widest tabular-nums text-white">
            {league.invite.code}
          </span>
        </div>

        <button
          type="button"
          onClick={handleCopyLink}
          className="w-full h-10 rounded-full bg-white text-black font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-zinc-200 transition cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          <span>{copied ? "Tautan Tersalin" : "Salin Tautan Undangan"}</span>
        </button>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-zinc-300">Aktifkan Akses Undangan</span>
          <button
            type="button"
            role="switch"
            aria-checked={inviteActive}
            disabled={togglingInvite}
            onClick={handleToggleInviteActive}
            className={`w-12 h-7 rounded-full p-1 transition cursor-pointer disabled:opacity-60 ${
              inviteActive ? "bg-[#5CD669]" : "bg-[#2E2E30]"
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                inviteActive ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="pt-2 border-t border-white/[0.06] space-y-2">
          <p className="text-xs text-zinc-400">
            Status Password:{" "}
            <span className="text-white font-medium">
              {league.invite.hasPassword ? "Aktif" : "Tidak ada"}
            </span>
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password baru..."
              className="flex-1 h-10 rounded-full bg-[#121214] border border-white/[0.10] px-4 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
            />
            <button
              type="button"
              disabled={saving}
              onClick={() => handleUpdatePassword(false)}
              className="rounded-full bg-[#242426] border border-white/[0.10] px-4 text-xs font-semibold text-white hover:bg-[#2E2E30] cursor-pointer"
            >
              Simpan
            </button>
          </div>
          {league.invite.hasPassword && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handleUpdatePassword(true)}
              className="text-xs text-red-400 hover:opacity-80 cursor-pointer"
            >
              Hapus password undangan
            </button>
          )}
        </div>
      </section>

      {/* Basic Info Form */}
      <form
        onSubmit={handleSaveInfo}
        className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-3"
      >
        <h3 className="text-sm font-semibold text-white">Informasi Liga</h3>
        <div className="space-y-1.5">
          <label className="text-xs text-zinc-400">Nama Liga</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-4 text-sm text-white focus:outline-none focus:border-[#5CD669]"
          />
        </div>
        <div className="space-y-1.5">
          <label className="text-xs text-zinc-400">Lokasi</label>
          <input
            type="text"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-4 text-sm text-white focus:outline-none focus:border-[#5CD669]"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5 min-w-0">
            <label className="text-xs text-zinc-400">Waktu Mulai</label>
            <input
              type="datetime-local"
              value={startDate}
              onChange={(e) => {
                const nextStart = e.target.value;
                setStartDate(nextStart);
                if (endDate && nextStart > endDate) {
                  setEndDate(nextStart);
                }
              }}
              className="block w-full min-w-0 max-w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-3 text-sm text-white tabular-nums appearance-none focus:outline-none focus:border-[#5CD669]"
            />
          </div>
          <div className="space-y-1.5 min-w-0">
            <label className="text-xs text-zinc-400">Waktu Berakhir</label>
            <input
              type="datetime-local"
              min={startDate || undefined}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="block w-full min-w-0 max-w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-3 text-sm text-white tabular-nums appearance-none focus:outline-none focus:border-[#5CD669]"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="w-full h-10 rounded-full bg-white text-black font-semibold text-sm hover:bg-zinc-200 transition disabled:opacity-50 cursor-pointer"
        >
          {saving ? "Menyimpan..." : "Simpan Perubahan"}
        </button>
      </form>

      {/* Danger Zone */}
      {league.status !== "completed" && (
        <section className="rounded-[20px] bg-[#1A1A1C] border border-red-500/20 p-4 space-y-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-red-400">Akhiri Liga</h3>
            <p className="text-xs text-zinc-400">
              Mengubah status liga menjadi Selesai. Riwayat pertandingan dan
              klasemen tetap tersimpan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmEnd(true)}
            className="w-full h-10 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 font-semibold text-sm hover:bg-red-500/25 transition cursor-pointer"
          >
            Akhiri Liga Sekarang
          </button>
        </section>
      )}

      {/* Danger Zone: Delete League */}
      <section className="rounded-[20px] bg-[#1A1A1C] border border-red-500/20 p-4 space-y-3">
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-red-400">Hapus Liga</h3>
          <p className="text-xs text-zinc-400">
            Menghapus permanen liga ini beserta seluruh peserta, jadwal, skor,
            klasemen, dan sesi guest.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className="w-full h-10 rounded-full bg-red-500/15 text-red-400 border border-red-500/30 font-semibold text-sm hover:bg-red-500/25 transition cursor-pointer"
        >
          Hapus Liga Permanen
        </button>
      </section>

      <ConfirmSheet
        open={confirmEnd}
        title="Akhiri Liga Sekarang?"
        description="Liga akan ditandai sebagai Selesai dan pertandingan tersisa dibatalkan."
        confirmLabel="Ya, Akhiri Liga"
        destructive
        busy={ending}
        onConfirm={handleEndLeague}
        onCancel={() => setConfirmEnd(false)}
      />

      <ConfirmSheet
        open={confirmDelete}
        title={`Hapus Liga "${league.name}"?`}
        description="Seluruh data liga ini akan dihapus permanen dan tidak dapat dikembalikan."
        confirmLabel="Ya, Hapus Permanen"
        destructive
        busy={deleting}
        onConfirm={handleDeleteLeague}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
