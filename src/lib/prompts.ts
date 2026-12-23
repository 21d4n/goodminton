import type { League, Match, Participant, Standing } from "@/types/firestore";

export type PromptTemplateType = "poster" | "schedule" | "standings";

export interface PromptContext {
  league: League;
  participants: Participant[];
  matches: Match[];
  standings: Standing[];
}

function formatCompetitionLabel(league: League): string {
  const typeLabel =
    league.competitionType === "singles"
      ? "Singles"
      : league.doublesFormat === "rotating"
        ? "Doubles (Rotating Pairs)"
        : "Doubles (Fixed Pairs)";
  const formatLabel =
    league.tournamentFormat === "round_robin" ? "Round Robin" : "Knockout";
  return `${typeLabel} • ${formatLabel}`;
}

function formatDateId(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function generateLeaguePrompt(
  template: PromptTemplateType,
  ctx: PromptContext
): string {
  const { league, participants, matches, standings } = ctx;
  const activeParticipants = participants.filter((p) => p.status === "active");
  const formatLabel = formatCompetitionLabel(league);
  const dateRange = `${formatDateId(league.startDate)} – ${formatDateId(league.endDate)}`;

  if (template === "poster") {
    const names =
      activeParticipants.length > 0
        ? activeParticipants.map((p, i) => `${i + 1}. ${p.name}`).join("\n")
        : "(Belum ada peserta terdaftar)";

    return [
      `Buatkan desain poster kompetisi badminton bergaya modern sporty dark mode (latar hitam elegan dengan aksen hijau neon dan putih kontras tinggi).`,
      ``,
      `Informasi Liga:`,
      `- Nama Liga: ${league.name}`,
      `- Format: ${formatLabel}`,
      `- Lokasi: ${league.location}`,
      `- Tanggal: ${dateRange}`,
      `- Aturan Skor: ${league.matchSettings.gameFormat === "best_of_3" ? "Best of 3" : "1 Game"} target ${league.matchSettings.targetScore}${league.matchSettings.deuceEnabled ? ` (Deuce maks ${league.matchSettings.maxDeuceScore})` : " (Tanpa Deuce)"}`,
      `- Kode Undangan: ${league.invite.code}`,
      ``,
      `Daftar Peserta (${activeParticipants.length}):`,
      names,
      ``,
      `Arahan Visual:`,
      `- Sertakan ilustrasi kok badminton dinamis dan garis lapangan minimalis.`,
      `- Gunakan tipografi tebal, mudah dibaca di layar HP (rasio 4:5 untuk Instagram/WhatsApp).`,
    ].join("\n");
  }

  if (template === "schedule") {
    const byRound = new Map<number, Match[]>();
    for (const m of matches) {
      if (m.status === "cancelled") continue;
      const list = byRound.get(m.round) ?? [];
      list.push(m);
      byRound.set(m.round, list);
    }

    const roundBlocks = [...byRound.entries()]
      .sort(([a], [b]) => a - b)
      .map(([round, list]) => {
        const lines = list
          .sort((a, b) => a.matchOrder - b.matchOrder)
          .map((m) => {
            const scoreStr =
              m.status === "completed"
                ? ` (${m.games.map((g) => `${g.sideA}-${g.sideB}`).join(", ")})`
                : "";
            return `  • ${m.sideA.displayName} vs ${m.sideB.displayName}${scoreStr}`;
          });
        return `Ronde ${round}:\n${lines.join("\n")}`;
      });

    return [
      `Buatkan desain grafis jadwal pertandingan badminton yang rapi, mudah dibaca, bergaya kartu dark sports UI (latar hitam, kartu abu gelap, teks putih, aksen hijau).`,
      ``,
      `Judul: JADWAL PERTANDINGAN — ${league.name}`,
      `Lokasi: ${league.location} | Format: ${formatLabel}`,
      ``,
      roundBlocks.length > 0 ? roundBlocks.join("\n\n") : "(Belum ada jadwal pertandingan)",
      ``,
      `Arahan Visual:`,
      `- Susun pertandingan per ronde dalam kotak terpisah yang simetris.`,
      `- Gunakan format vertikal (9:16 atau 4:5) agar nyaman dibagikan di grup WhatsApp.`,
    ].join("\n");
  }

  // standings
  const rows =
    standings.length > 0
      ? standings.map(
          (s, idx) =>
            `${idx + 1}. ${s.name} — ${s.leaguePoints} pts (${s.played}M, ${s.won}W, ${s.drawn}D, ${s.lost}L, GD ${s.pointDiff >= 0 ? `+${s.pointDiff}` : s.pointDiff})`
        )
      : ["(Belum ada data klasemen)"];

  return [
    `Buatkan desain tabel klasemen liga badminton bergaya scoreboard olahraga modern dark mode (latar hitam pekat, baris tabel abu gelap, highlight hijau untuk peringkat 1 dan biru untuk peringkat 2-3).`,
    ``,
    `Judul: KLASEMEN SEMENTARA — ${league.name}`,
    `Lokasi: ${league.location} | Format: ${formatLabel}`,
    ``,
    `Peringkat:`,
    ...rows,
    ``,
    `Arahan Visual:`,
    `- Gunakan angka sejajar (tabular numbers) dengan kolom #, Nama, M, W, GD, dan PTS yang tegas.`,
    `- Tambahkan footer kecil: "Sistem Poin: Menang 3 • Seri 1 • Kalah 0".`,
  ].join("\n");
}
