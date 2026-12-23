import type { CompetitionType, DoublesFormat, TournamentFormat } from "@/types/firestore";

export const BWF_RULES_URL =
  "https://corporate.bwfbadminton.com/statutes/#1513733461252-a16ae05d-1fc9";

export function formatCompetitionShort(
  competitionType: CompetitionType,
  doublesFormat: DoublesFormat
): string {
  if (competitionType === "singles") return "Singles";
  return doublesFormat === "rotating" ? "Rotating Doubles" : "Fixed Doubles";
}

export function formatTournamentLabel(format: TournamentFormat): string {
  return format === "round_robin" ? "Round Robin" : "Knockout";
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
