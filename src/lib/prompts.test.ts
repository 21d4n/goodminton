import { describe, it, expect } from "vitest";
import { generateLeaguePrompt } from "./prompts";
import type { League, Match, Participant, Standing } from "@/types/firestore";

const now = new Date(0).toISOString();

const mockLeague: League = {
  id: "l1",
  hostId: "u1",
  name: "Liga Minggu Pagi",
  location: "GOR Senayan",
  competitionType: "doubles",
  doublesFormat: "rotating",
  tournamentFormat: "round_robin",
  status: "active",
  startDate: "2026-12-23T00:00:00.000Z",
  endDate: "2026-12-30T00:00:00.000Z",
  matchSettings: {
    gameFormat: "single_game",
    targetScore: 21,
    deuceEnabled: true,
    maxDeuceScore: 30,
    roundRobinMode: "normal",
    timeLimitSeconds: null,
  },
  invite: { code: "A7K9", hasPassword: false, isActive: true },
  createdAt: now,
  updatedAt: now,
};

const mockParticipants: Participant[] = [
  { id: "p1", type: "player", name: "Andi", members: ["Andi"], status: "active", createdAt: now },
  { id: "p2", type: "player", name: "Budi", members: ["Budi"], status: "active", createdAt: now },
];

const mockMatches: Match[] = [
  {
    id: "m1",
    round: 1,
    matchOrder: 1,
    status: "scheduled",
    sideA: { participantIds: ["p1"], displayName: "Andi" },
    sideB: { participantIds: ["p2"], displayName: "Budi" },
    knockoutMeta: null,
    currentGame: 1,
    liveScore: { sideA: 0, sideB: 0 },
    games: [],
    timer: null,
    winner: null,
    completedAt: null,
    completedBy: null,
    updatedAt: now,
  },
];

const mockStandings: Standing[] = [
  {
    id: "p1",
    participantId: "p1",
    name: "Andi",
    played: 1,
    won: 1,
    lost: 0,
    drawn: 0,
    leaguePoints: 3,
    pointsFor: 21,
    pointsAgainst: 15,
    pointDiff: 6,
    winRate: 100,
    updatedAt: now,
  },
];

describe("generateLeaguePrompt", () => {
  it("generates poster prompt containing league metadata and participants", () => {
    const prompt = generateLeaguePrompt("poster", {
      league: mockLeague,
      participants: mockParticipants,
      matches: mockMatches,
      standings: mockStandings,
    });
    expect(prompt).toContain("Liga Minggu Pagi");
    expect(prompt).toContain("GOR Senayan");
    expect(prompt).toContain("Andi");
  });

  it("generates schedule prompt containing matches", () => {
    const prompt = generateLeaguePrompt("schedule", {
      league: mockLeague,
      participants: mockParticipants,
      matches: mockMatches,
      standings: mockStandings,
    });
    expect(prompt).toContain("Ronde 1");
    expect(prompt).toContain("Andi vs Budi");
  });

  it("generates standings prompt containing ranking table", () => {
    const prompt = generateLeaguePrompt("standings", {
      league: mockLeague,
      participants: mockParticipants,
      matches: mockMatches,
      standings: mockStandings,
    });
    expect(prompt).toContain("1. Andi");
    expect(prompt).toContain("3 pts");
  });
});
