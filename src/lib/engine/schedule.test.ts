import { describe, it, expect } from "vitest";
import {
  generateRoundRobinSchedule,
  generateRotatingDoublesSchedule,
  generateKnockoutSchedule,
} from "./schedule";
import type { Participant } from "@/types/firestore";

function makeParticipants(count: number, type: "player" | "team" = "player"): Participant[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    type,
    name: `${type === "team" ? "Tim" : "Pemain"} ${i + 1}`,
    members: type === "team" ? [`A${i + 1}`, `B${i + 1}`] : [`Pemain ${i + 1}`],
    status: "active",
    createdAt: new Date(0).toISOString(),
  }));
}

describe("generateRoundRobinSchedule (Circle Method)", () => {
  it("generates N*(N-1)/2 unique pairings for even participants", () => {
    const participants = makeParticipants(4);
    const matches = generateRoundRobinSchedule(participants);
    expect(matches).toHaveLength(6);

    const pairs = new Set(
      matches.map((m) =>
        [m.sideA.participantIds[0], m.sideB.participantIds[0]].sort().join("-")
      )
    );
    expect(pairs.size).toBe(6);
  });

  it("handles odd participants with byes and N*(N-1)/2 unique pairings grouped in Leg 1", () => {
    const participants = makeParticipants(5);
    const matches = generateRoundRobinSchedule(participants);
    expect(matches).toHaveLength(10);

    const legs = new Set(matches.map((m) => m.round));
    expect(legs.size).toBe(1);
    expect(legs.has(1)).toBe(true);

    // Every player plays 4 times
    const counts = new Map<string, number>();
    for (const m of matches) {
      for (const id of [...m.sideA.participantIds, ...m.sideB.participantIds]) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    for (const p of participants) {
      expect(counts.get(p.id)).toBe(4);
    }
  });

  it("generates multiple legs correctly (3 participants x 2 legs = 6 matches)", () => {
    const participants = makeParticipants(3);
    const matches = generateRoundRobinSchedule(participants, { legs: 2 });
    expect(matches).toHaveLength(6);
    expect(matches.filter((m) => m.round === 1)).toHaveLength(3);
    expect(matches.filter((m) => m.round === 2)).toHaveLength(3);
  });

  it("throws when fewer than 2 active participants", () => {
    expect(() => generateRoundRobinSchedule(makeParticipants(1))).toThrow();
  });
});

describe("generateRotatingDoublesSchedule", () => {
  it("creates balanced 2v2 matches for 4 players with zero repeated partners in 3 rounds", () => {
    const players = makeParticipants(4);
    const matches = generateRotatingDoublesSchedule(players, { rounds: 3 });
    expect(matches).toHaveLength(3);

    const partnerPairs = new Set<string>();
    for (const m of matches) {
      expect(m.sideA.participantIds).toHaveLength(2);
      expect(m.sideB.participantIds).toHaveLength(2);
      const allFour = new Set([...m.sideA.participantIds, ...m.sideB.participantIds]);
      expect(allFour.size).toBe(4);
      partnerPairs.add([...m.sideA.participantIds].sort().join("+"));
      partnerPairs.add([...m.sideB.participantIds].sort().join("+"));
    }
    // 4 players have C(4,2) = 6 unique pairs across 3 matches (2 pairs per match)
    expect(partnerPairs.size).toBe(6);
  });

  it("keeps play counts balanced (max diff <= 1) for 5 and 6 players", () => {
    for (const n of [5, 6, 8]) {
      const players = makeParticipants(n);
      const matches = generateRotatingDoublesSchedule(players);
      expect(matches.length).toBeGreaterThan(0);

      const counts = new Map<string, number>(players.map((p) => [p.id, 0]));
      for (const m of matches) {
        for (const id of [...m.sideA.participantIds, ...m.sideB.participantIds]) {
          counts.set(id, (counts.get(id) ?? 0) + 1);
        }
      }
      const values = [...counts.values()];
      expect(Math.max(...values) - Math.min(...values)).toBeLessThanOrEqual(1);
    }
  });

  it("throws when fewer than 4 players", () => {
    expect(() => generateRotatingDoublesSchedule(makeParticipants(3))).toThrow();
  });
});

describe("generateKnockoutSchedule", () => {
  it("generates bracket with semifinals, final, and 3rd place match for 4 participants", () => {
    const participants = makeParticipants(4);
    const matches = generateKnockoutSchedule(participants);
    // 2 semis + 1 final + 1 third-place = 4 matches
    expect(matches).toHaveLength(4);

    const thirdPlace = matches.find((m) => m.knockoutMeta?.isThirdPlaceMatch);
    expect(thirdPlace).toBeDefined();
    expect(thirdPlace?.round).toBe(2);

    const finalMatch = matches.find(
      (m) => m.round === 2 && !m.knockoutMeta?.isThirdPlaceMatch
    );
    expect(finalMatch).toBeDefined();

    const semis = matches.filter((m) => m.round === 1);
    expect(semis).toHaveLength(2);
    expect(semis[0].knockoutMeta?.nextMatchId).toBe(finalMatch?.tempId);
    expect(semis[1].knockoutMeta?.nextMatchId).toBe(finalMatch?.tempId);
  });

  it("handles non-power-of-2 participants (5 players) with byes directly placed in round 2", () => {
    const participants = makeParticipants(5);
    const matches = generateKnockoutSchedule(participants);
    // Bracket size 8: 5 players -> 3 byes, so only 1 playable match in Round 1,
    // 2 semis in Round 2 (with 3 bye players already slotted), 1 final + 1 3rd place in Round 3 = 5 matches
    const round1 = matches.filter((m) => m.round === 1);
    const round2 = matches.filter((m) => m.round === 2);
    const round3 = matches.filter((m) => m.round === 3);

    expect(round1).toHaveLength(1);
    expect(round2).toHaveLength(2);
    expect(round3).toHaveLength(2); // Final + 3rd place

    // All 5 participants appear across round 1 + bye slots in round 2
    const placedIds = new Set<string>();
    for (const m of [...round1, ...round2]) {
      for (const id of [...m.sideA.participantIds, ...m.sideB.participantIds]) {
        placedIds.add(id);
      }
    }
    expect(placedIds.size).toBe(5);
  });
});
