import { describe, it, expect } from "vitest";
import { computeStandings } from "./standings";
import type { Match, Participant } from "@/types/firestore";

const now = new Date(0).toISOString();

function p(id: string, name: string, status: "active" | "removed" = "active"): Participant {
  return { id, type: "player", name, members: [name], status, createdAt: now };
}

function completedMatch(
  id: string,
  sideAIds: string[],
  sideBIds: string[],
  scoreA: number,
  scoreB: number,
  winner: "sideA" | "sideB" | "draw"
): Match {
  return {
    id,
    round: 1,
    matchOrder: 1,
    status: "completed",
    sideA: { participantIds: sideAIds, displayName: sideAIds.join(" / ") },
    sideB: { participantIds: sideBIds, displayName: sideBIds.join(" / ") },
    knockoutMeta: null,
    currentGame: 1,
    liveScore: { sideA: scoreA, sideB: scoreB },
    games: [{ gameNumber: 1, sideA: scoreA, sideB: scoreB }],
    timer: null,
    winner,
    completedAt: now,
    completedBy: "host",
    updatedAt: now,
  };
}

describe("computeStandings", () => {
  it("computes points (3/1/0), pointDiff, winRate, and sorts by tie-breakers including head-to-head", () => {
    const participants = [p("a", "Andi"), p("b", "Budi"), p("c", "Candra")];
    // Andi beats Budi 21-19 (+2); Budi beats Candra 21-19 (+2); Candra loses to Andi? No:
    // Make Andi & Budi tied on leaguePoints (3), won (1), pointDiff (+2), played (1):
    // Wait: let's test direct head-to-head between Andi and Budi:
    // Andi vs Budi: Andi wins 21-18 (Andi +3, Budi -3)
    // Budi vs Candra: Budi wins 21-15 (Budi +6 -> total +3, Candra -6)
    // Candra vs Andi: Candra wins 21-21? No, let's give Candra a 21-21 draw? No:
    // Andi (1W 1L, pts 3, diff 0) vs Budi (1W 1L, pts 3, diff 0) where Andi beat Budi!
    const matches = [
      completedMatch("m1", ["a"], ["b"], 21, 18, "sideA"), // Andi +3, Budi -3
      completedMatch("m2", ["b"], ["c"], 21, 18, "sideA"), // Budi +3 (total 0), Candra -3
      completedMatch("m3", ["c"], ["a"], 21, 18, "sideA"), // Candra +3 (total 0), Andi -3 (total 0)
    ];
    // 3-way circular tie: all have pts 3, won 1, diff 0, played 2 -> sorted alphabetically
    const circular = computeStandings(participants, matches);
    expect(circular.map((s) => s.participantId)).toEqual(["a", "b", "c"]);

    // 2-way tie with clear head-to-head: Budi beat Andi, both have 1W 1L, diff 0
    const matches2 = [
      completedMatch("m1", ["b"], ["a"], 21, 19, "sideA"), // Budi beat Andi (+2 / -2)
      completedMatch("m2", ["a"], ["c"], 21, 19, "sideA"), // Andi +2 -> total 0
      completedMatch("m3", ["c"], ["b"], 21, 19, "sideA"), // Budi -2 -> total 0
      completedMatch("m4", ["c"], ["d"], 21, 10, "sideA"), // Candra leads with 2W
    ];
    const four = [...participants, p("d", "Deni")];
    const standings = computeStandings(four, matches2);
    // Candra is #1 (2W, 6 pts). Andi & Budi tied (1W, 3 pts, diff 0), Budi beat Andi -> Budi #2, Andi #3
    expect(standings.map((s) => s.participantId)).toEqual(["c", "b", "a", "d"]);
  });

  it("supports draws (1 point) and rotating doubles individual stats", () => {
    const players = [p("p1", "A"), p("p2", "B"), p("p3", "C"), p("p4", "D")];
    const matches = [
      completedMatch("m1", ["p1", "p2"], ["p3", "p4"], 15, 15, "draw"),
      completedMatch("m2", ["p1", "p3"], ["p2", "p4"], 21, 15, "sideA"),
    ];
    const standings = computeStandings(players, matches);
    const s1 = standings.find((s) => s.participantId === "p1")!;
    const s2 = standings.find((s) => s.participantId === "p2")!;
    expect(s1.played).toBe(2);
    expect(s1.won).toBe(1);
    expect(s1.drawn).toBe(1);
    expect(s1.leaguePoints).toBe(4);
    expect(s1.pointDiff).toBe(6);
    expect(s2.leaguePoints).toBe(1);
    expect(s2.lost).toBe(1);
  });

  it("retains completed match stats even if a participant was later removed", () => {
    const players = [p("a", "Andi", "active"), p("b", "Budi", "removed")];
    const matches = [completedMatch("m1", ["a"], ["b"], 21, 10, "sideA")];
    const standings = computeStandings(players, matches);
    expect(standings.find((s) => s.participantId === "a")?.won).toBe(1);
    expect(standings.find((s) => s.participantId === "b")?.played).toBe(1);
  });
});
