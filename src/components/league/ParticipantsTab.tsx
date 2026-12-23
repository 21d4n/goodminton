"use client";

import { useState } from "react";
import { CalendarPlus, Trash2 } from "lucide-react";
import { AvatarBadge, ConfirmSheet } from "@/components/ui/Primitives";
import { apiFetch } from "@/lib/api-client";
import type { League, Match, Participant } from "@/types/firestore";

export function ParticipantsTab({
  league,
  participants,
  matches,
  onScheduleGenerated,
  onToast,
}: {
  league: League;
  participants: Participant[];
  matches: Match[];
  onScheduleGenerated: () => void;
  onToast: (msg: string, type?: "success" | "error") => void;
}) {
  const isFixedDoubles =
    league.competitionType === "doubles" && league.doublesFormat === "fixed";
  const isRotating =
    league.competitionType === "doubles" && league.doublesFormat === "rotating";

  const [name, setName] = useState("");
  const [member1, setMember1] = useState("");
  const [member2, setMember2] = useState("");
  const [legsInput, setLegsInput] = useState(String(league.legs ?? 1));
  const [adding, setAdding] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [toDelete, setToDelete] = useState<Participant | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeList = participants.filter((p) => p.status === "active");
  const removedList = participants.filter((p) => p.status === "removed");
  const isCompleted = league.status === "completed";
  const minRequired = isRotating ? 4 : 2;
  const hasPlayedMatches = matches.some(
    (m) => m.status === "completed" || m.status === "live"
  );

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setAdding(true);
    try {
      await apiFetch(`/api/leagues/${league.id}/participants`, {
        method: "POST",
        body: JSON.stringify(
          isFixedDoubles
            ? { name: name.trim(), members: [member1.trim(), member2.trim()] }
            : { name: name.trim() }
        ),
      });
      setName("");
      setMember1("");
      setMember2("");
      onToast(isFixedDoubles ? "Tim ditambahkan." : "Peserta ditambahkan.");
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal menambahkan peserta.",
        "error"
      );
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete() {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await apiFetch(`/api/leagues/${league.id}/participants/${toDelete.id}`, {
        method: "DELETE",
      });
      onToast(`${toDelete.name} dihapus.`);
      setToDelete(null);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal menghapus peserta.",
        "error"
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleGenerateSchedule() {
    setGenerating(true);
    const parsedLegs = Math.floor(Number(legsInput));
    const legs =
      Number.isFinite(parsedLegs) && parsedLegs >= 1
        ? Math.min(10, parsedLegs)
        : (league.legs ?? 1);
    try {
      const res = await apiFetch<{ count: number }>(
        `/api/leagues/${league.id}/schedule`,
        {
          method: "POST",
          body: JSON.stringify(
            league.tournamentFormat === "round_robin" ? { legs } : {}
          ),
        }
      );
      onToast(`Berhasil membuat ${res.count} pertandingan.`);
      onScheduleGenerated();
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Gagal membuat jadwal.",
        "error"
      );
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="space-y-5">
      {isCompleted && (
        <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] px-4 py-3 text-xs text-zinc-400">
          Liga sudah selesai. Daftar peserta dan jadwal dikunci.
        </div>
      )}

      {/* Add Participant Form */}
      {!isCompleted && (
        <form
          onSubmit={handleAdd}
          className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-3"
        >
        <h3 className="text-sm font-semibold text-white">
          {isFixedDoubles ? "Tambah Tim Baru" : "Tambah Peserta"}
        </h3>
        {isFixedDoubles ? (
          <div className="space-y-2.5">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Tim (mis. Tim Garuda)"
              className="w-full h-11 rounded-2xl bg-[#121214] border border-white/[0.10] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={member1}
                onChange={(e) => setMember1(e.target.value)}
                placeholder="Pemain 1"
                className="w-full h-10 rounded-2xl bg-[#121214] border border-white/[0.10] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
              />
              <input
                type="text"
                required
                value={member2}
                onChange={(e) => setMember2(e.target.value)}
                placeholder="Pemain 2"
                className="w-full h-10 rounded-2xl bg-[#121214] border border-white/[0.10] px-3.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
              />
            </div>
            <button
              type="submit"
              disabled={adding}
              className="w-full h-10 rounded-full bg-white text-black font-semibold text-sm hover:bg-zinc-200 transition disabled:opacity-50 cursor-pointer"
            >
              {adding ? "Menambahkan..." : "Tambah Tim"}
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama pemain..."
              className="flex-1 h-11 rounded-full bg-[#121214] border border-white/[0.10] px-4 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#5CD669]"
            />
            <button
              type="submit"
              disabled={adding}
              className="h-11 rounded-full bg-white text-black font-semibold text-sm px-5 hover:bg-zinc-200 active:scale-[0.98] transition disabled:opacity-50 cursor-pointer"
            >
              {adding ? "..." : "Tambah"}
            </button>
          </div>
        )}
        </form>
      )}

      {/* Active Participants List */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-semibold text-zinc-300">
            Peserta Aktif ({activeList.length})
          </h3>
          <span className="text-xs text-zinc-500">Min. {minRequired} peserta</span>
        </div>

        {activeList.length === 0 ? (
          <div className="rounded-[18px] bg-[#1A1A1C] p-5 text-center text-sm text-zinc-400">
            Belum ada peserta terdaftar.
          </div>
        ) : (
          <div className="space-y-2">
            {activeList.map((p) => (
              <div
                key={p.id}
                className="rounded-[18px] bg-[#1A1A1C] px-4 py-3 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <AvatarBadge name={p.name} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white truncate">
                      {p.name}
                    </p>
                    {p.type === "team" && p.members.length === 2 && (
                      <p className="text-xs text-zinc-400 truncate">
                        {p.members[0]} & {p.members[1]}
                      </p>
                    )}
                  </div>
                </div>
                {!isCompleted && (
                  <button
                    type="button"
                    aria-label={`Hapus ${p.name}`}
                    onClick={() => setToDelete(p)}
                    className="w-9 h-9 rounded-full flex items-center justify-center text-zinc-500 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Generate Schedule CTA */}
      {!isCompleted && (
        <div className="rounded-[20px] bg-[#1A1A1C] border border-white/[0.06] p-4 space-y-3">
        {league.tournamentFormat === "round_robin" && (
          <div className="flex items-center justify-between gap-3">
            <label className="text-xs text-zinc-300">Jumlah Leg</label>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={10}
              value={legsInput}
              onChange={(e) => setLegsInput(e.target.value)}
              onBlur={() => {
                const n = Math.floor(Number(legsInput));
                setLegsInput(
                  String(Number.isFinite(n) && n >= 1 ? Math.min(10, n) : 1)
                );
              }}
              className="w-20 h-9 rounded-full bg-[#121214] border border-white/[0.12] text-center text-sm font-semibold tabular-nums text-white"
            />
          </div>
        )}
        <button
          type="button"
          disabled={
            generating || activeList.length < minRequired || hasPlayedMatches
          }
          onClick={handleGenerateSchedule}
          className="w-full h-11 rounded-full bg-white text-black font-semibold text-sm inline-flex items-center justify-center gap-2 hover:bg-zinc-200 active:scale-[0.98] transition disabled:opacity-40 cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" />
          <span>
            {generating
              ? "Membuat Jadwal..."
              : matches.length > 0
                ? "Buat Ulang Jadwal Pertandingan"
                : "Buat Jadwal Pertandingan"}
          </span>
        </button>
        {hasPlayedMatches && (
          <p className="text-xs text-zinc-500 text-center">
            Jadwal tidak dapat dibuat ulang karena sudah ada pertandingan berjalan
            atau selesai.
          </p>
        )}
        </div>
      )}

      {/* Removed Participants (only shown if there are already played matches referencing them) */}
      {removedList.length > 0 && hasPlayedMatches && (
        <div className="space-y-2 opacity-60">
          <h3 className="text-xs font-semibold text-zinc-500 px-1">
            Dihapus ({removedList.length})
          </h3>
          {removedList.map((p) => (
            <div
              key={p.id}
              className="rounded-[16px] bg-[#161618] px-4 py-2.5 text-xs text-zinc-500 line-through"
            >
              {p.name}
            </div>
          ))}
        </div>
      )}

      <ConfirmSheet
        open={Boolean(toDelete)}
        title={`Hapus ${toDelete?.name}?`}
        description="Pertandingan yang sudah selesai tetap dihitung di klasemen. Pertandingan tersisa yang melibatkan peserta ini akan dibatalkan."
        confirmLabel="Hapus Peserta"
        destructive
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
