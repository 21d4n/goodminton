export type CompetitionType = "singles" | "doubles";
export type DoublesFormat = "fixed" | "rotating" | null;
export type TournamentFormat = "round_robin" | "knockout";
export type LeagueStatus = "upcoming" | "active" | "completed";
export type GameFormat = "single_game" | "best_of_3";
export type RoundRobinMode = "normal" | "time_limit";

export interface MatchSettings {
  gameFormat: GameFormat;
  bestOf?: number; // Odd integer >= 1 (1, 3, 5, 7, 9); falls back to gameFormat for legacy docs
  targetScore: number;
  deuceEnabled: boolean;
  maxDeuceScore: number;
  roundRobinMode: RoundRobinMode;
  timeLimitSeconds: number | null;
}

export interface LeagueInvite {
  code: string;
  hasPassword: boolean;
  isActive: boolean;
}

export interface League {
  id: string;
  hostId: string;
  name: string;
  location: string;
  competitionType: CompetitionType;
  doublesFormat: DoublesFormat;
  tournamentFormat: TournamentFormat;
  legs?: number; // Number of legs for Round Robin / Rotating Doubles (default 1)
  status: LeagueStatus;
  startDate: string; // ISO string on client; Firestore Timestamp in DB
  endDate: string;
  matchSettings: MatchSettings;
  invite: LeagueInvite;
  createdAt: string;
  updatedAt: string;
}

export type ParticipantType = "player" | "team";
export type ParticipantStatus = "active" | "removed";

export interface Participant {
  id: string;
  type: ParticipantType;
  name: string;
  members: string[];
  status: ParticipantStatus;
  createdAt: string;
}

export type MatchStatus = "scheduled" | "live" | "completed" | "cancelled";
export type MatchWinner = "sideA" | "sideB" | "draw" | null;

export interface MatchSide {
  participantIds: string[];
  displayName: string;
}

export interface KnockoutMeta {
  bracketPosition: number;
  nextMatchId: string | null;
  nextMatchSlot: "sideA" | "sideB" | null;
  isThirdPlaceMatch: boolean;
}

export interface GameScore {
  gameNumber: number;
  sideA: number;
  sideB: number;
}

export interface MatchTimer {
  state: "idle" | "running" | "paused";
  startedAt: string | null; // ISO string on client; Timestamp in DB
  elapsedSeconds: number;
}

export interface Match {
  id: string;
  round: number;
  matchOrder: number;
  status: MatchStatus;
  sideA: MatchSide;
  sideB: MatchSide;
  knockoutMeta: KnockoutMeta | null;
  currentGame: number;
  liveScore: {
    sideA: number;
    sideB: number;
  };
  games: GameScore[];
  timer: MatchTimer | null;
  winner: MatchWinner;
  completedAt: string | null;
  completedBy: string | null;
  updatedAt: string;
}

export interface Standing {
  id: string;
  participantId: string;
  name: string;
  played: number;
  won: number;
  lost: number;
  drawn: number;
  leaguePoints: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  winRate: number;
  updatedAt: string;
}

export interface InviteCodeRecord {
  leagueId: string;
  createdAt: string;
}

export interface GuestSessionRecord {
  leagueId: string;
  isRevoked: boolean;
  expiresAt: string;
  createdAt: string;
}
