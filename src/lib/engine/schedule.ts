import type { KnockoutMeta, MatchSide, Participant } from "@/types/firestore";

export interface GeneratedMatch {
  tempId: string;
  round: number;
  matchOrder: number;
  sideA: MatchSide;
  sideB: MatchSide;
  knockoutMeta: KnockoutMeta | null;
}

function activeOnly(participants: Participant[]): Participant[] {
  return participants.filter((p) => p.status === "active");
}

function makeSingleSide(p: Participant): MatchSide {
  return {
    participantIds: [p.id],
    displayName: p.name,
  };
}

function makeDoubleSide(p1: Participant, p2: Participant): MatchSide {
  return {
    participantIds: [p1.id, p2.id],
    displayName: `${p1.name} / ${p2.name}`,
  };
}

/**
 * Round Robin using Circle Method, grouped by Leg.
 * Each leg contains all N*(N-1)/2 unique pairings with `round = leg`.
 */
export function generateRoundRobinSchedule(
  participants: Participant[],
  options?: { legs?: number }
): GeneratedMatch[] {
  const active = activeOnly(participants);
  if (active.length < 2) {
    throw new Error("Minimal 2 peserta aktif untuk membuat jadwal Round Robin.");
  }

  const totalLegs = Math.max(1, Math.min(10, Math.floor(options?.legs ?? 1)));

  const list: Array<Participant | null> = [...active];
  if (list.length % 2 === 1) {
    list.push(null); // virtual BYE
  }

  const n = list.length;
  const internalRounds = n - 1;
  const half = n / 2;
  const matches: GeneratedMatch[] = [];
  let seq = 1;

  for (let leg = 1; leg <= totalLegs; leg++) {
    const rotating = list.slice(1);
    const fixed = list[0];
    const legPairs: Array<[Participant, Participant]> = [];

    for (let r = 1; r <= internalRounds; r++) {
      const roundPairs: Array<[Participant, Participant]> = [];

      const firstOpponent = rotating[0];
      if (fixed && firstOpponent) {
        const flip = (r + leg) % 2 === 0;
        roundPairs.push(flip ? [fixed, firstOpponent] : [firstOpponent, fixed]);
      }

      for (let i = 1; i < half; i++) {
        const a = rotating[i];
        const b = rotating[n - 1 - i];
        if (a && b) {
          const flip = (r + i + leg) % 2 === 0;
          roundPairs.push(flip ? [a, b] : [b, a]);
        }
      }

      // Rotate display order per internal round for variety
      const shift = roundPairs.length > 0 ? (r - 1) % roundPairs.length : 0;
      legPairs.push(...roundPairs.slice(shift), ...roundPairs.slice(0, shift));

      // Circle rotation: move last element to front
      const last = rotating.pop()!;
      rotating.unshift(last);
    }

    legPairs.forEach(([a, b], idx) => {
      matches.push({
        tempId: `rr-${seq++}`,
        round: leg,
        matchOrder: idx + 1,
        sideA: makeSingleSide(a),
        sideB: makeSingleSide(b),
        knockoutMeta: null,
      });
    });
  }

  return matches;
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/**
 * Rotating Doubles scheduler.
 * Prioritizes balanced match counts, maximizes partner variety, and minimizes repeat opponents.
 */
export function generateRotatingDoublesSchedule(
  participants: Participant[],
  options?: { legs?: number; rounds?: number }
): GeneratedMatch[] {
  const active = activeOnly(participants);
  if (active.length < 4) {
    throw new Error("Minimal 4 pemain aktif untuk format Rotating Doubles.");
  }

  const n = active.length;
  const matchesPerRound = Math.floor(n / 4);
  const defaultLegs = n === 4 ? 3 : Math.min(Math.max(n, 4), 10);
  const totalRounds = Math.max(1, options?.legs ?? options?.rounds ?? defaultLegs);

  const playCount = new Map<string, number>(active.map((p) => [p.id, 0]));
  const lastPlayedRound = new Map<string, number>(active.map((p) => [p.id, 0]));
  const partnerCount = new Map<string, number>();
  const opponentCount = new Map<string, number>();

  const getCount = (map: Map<string, number>, a: string, b: string) =>
    map.get(pairKey(a, b)) ?? 0;
  const incCount = (map: Map<string, number>, a: string, b: string) => {
    const k = pairKey(a, b);
    map.set(k, (map.get(k) ?? 0) + 1);
  };

  const matches: GeneratedMatch[] = [];
  let seq = 1;

  for (let round = 1; round <= totalRounds; round++) {
    // Sort players by fewest plays, then longest rest (smallest lastPlayedRound), then deterministic tie-break
    const sorted = [...active].sort((a, b) => {
      const diffPlay = (playCount.get(a.id) ?? 0) - (playCount.get(b.id) ?? 0);
      if (diffPlay !== 0) return diffPlay;
      const diffRest =
        (lastPlayedRound.get(a.id) ?? 0) - (lastPlayedRound.get(b.id) ?? 0);
      if (diffRest !== 0) return diffRest;
      return ((a.id.charCodeAt(0) + round) % n) - ((b.id.charCodeAt(0) + round) % n);
    });

    const pool = sorted.slice(0, matchesPerRound * 4);
    const available = [...pool];

    for (let mIdx = 0; mIdx < matchesPerRound; mIdx++) {
      // Pick best 4 players from remaining available (take first 4 if only 4 left)
      const group = available.splice(0, 4);
      const [p0, p1, p2, p3] = group;

      // 3 unique 2v2 partitions of 4 players
      const candidates: Array<[[Participant, Participant], [Participant, Participant]]> = [
        [
          [p0, p1],
          [p2, p3],
        ],
        [
          [p0, p2],
          [p1, p3],
        ],
        [
          [p0, p3],
          [p1, p2],
        ],
      ];

      let best = candidates[0];
      let bestCost = Number.POSITIVE_INFINITY;

      for (const [sideA, sideB] of candidates) {
        const partnerPenalty =
          (getCount(partnerCount, sideA[0].id, sideA[1].id) +
            getCount(partnerCount, sideB[0].id, sideB[1].id)) *
          100;
        const opponentPenalty =
          (getCount(opponentCount, sideA[0].id, sideB[0].id) +
            getCount(opponentCount, sideA[0].id, sideB[1].id) +
            getCount(opponentCount, sideA[1].id, sideB[0].id) +
            getCount(opponentCount, sideA[1].id, sideB[1].id)) *
          10;

        const cost = partnerPenalty + opponentPenalty;
        if (cost < bestCost) {
          bestCost = cost;
          best = [sideA, sideB];
        }
      }

      const [sideA, sideB] = best;
      incCount(partnerCount, sideA[0].id, sideA[1].id);
      incCount(partnerCount, sideB[0].id, sideB[1].id);
      for (const a of sideA) {
        for (const b of sideB) {
          incCount(opponentCount, a.id, b.id);
        }
      }
      for (const p of [...sideA, ...sideB]) {
        playCount.set(p.id, (playCount.get(p.id) ?? 0) + 1);
        lastPlayedRound.set(p.id, round);
      }

      matches.push({
        tempId: `rot-${seq++}`,
        round,
        matchOrder: mIdx + 1,
        sideA: makeDoubleSide(sideA[0], sideA[1]),
        sideB: makeDoubleSide(sideB[0], sideB[1]),
        knockoutMeta: null,
      });
    }
  }

  return matches;
}

const TBD_SIDE: MatchSide = { participantIds: [], displayName: "TBD" };

/**
 * Standard single-elimination Knockout bracket generator.
 * - Handles BYEs by placing top seeds directly into Round 2 slots.
 * - Adds 3rd-place playoff match when participants >= 4.
 */
export function generateKnockoutSchedule(
  participants: Participant[]
): GeneratedMatch[] {
  const active = activeOnly(participants);
  if (active.length < 2) {
    throw new Error("Minimal 2 peserta aktif untuk membuat bracket Knockout.");
  }

  const n = active.length;
  let bracketSize = 2;
  while (bracketSize < n) bracketSize *= 2;

  const totalRounds = Math.log2(bracketSize);
  const byes = bracketSize - n;

  // Build rounds from Final backwards or Round 1 forwards using a lookup table
  const roundMatches: Map<number, GeneratedMatch[]> = new Map();

  // Pre-create skeleton matches for rounds 2..totalRounds
  for (let r = totalRounds; r >= 2; r--) {
    const count = bracketSize / Math.pow(2, r);
    const list: GeneratedMatch[] = [];
    for (let pos = 0; pos < count; pos++) {
      const nextRoundList = roundMatches.get(r + 1);
      const nextMatch = nextRoundList ? nextRoundList[Math.floor(pos / 2)] : null;
      list.push({
        tempId: `ko-r${r}-p${pos + 1}`,
        round: r,
        matchOrder: pos + 1,
        sideA: { ...TBD_SIDE },
        sideB: { ...TBD_SIDE },
        knockoutMeta: {
          bracketPosition: pos + 1,
          nextMatchId: nextMatch ? nextMatch.tempId : null,
          nextMatchSlot: nextMatch ? (pos % 2 === 0 ? "sideA" : "sideB") : null,
          isThirdPlaceMatch: false,
        },
      });
    }
    roundMatches.set(r, list);
  }

  // Round 1: handle single match if n === 2
  if (totalRounds === 1) {
    return [
      {
        tempId: "ko-r1-p1",
        round: 1,
        matchOrder: 1,
        sideA: makeSingleSide(active[0]),
        sideB: makeSingleSide(active[1]),
        knockoutMeta: {
          bracketPosition: 1,
          nextMatchId: null,
          nextMatchSlot: null,
          isThirdPlaceMatch: false,
        },
      },
    ];
  }

  // Pair up Round 1 slots: top `byes` participants skip Round 1 directly into Round 2
  const round1Slots = bracketSize / 2;
  const round2List = roundMatches.get(2)!;
  const round1Playable: GeneratedMatch[] = [];

  // Distribute byes evenly across Round 1 slots
  let participantCursor = 0;
  let remainingByes = byes;

  for (let pos = 0; pos < round1Slots; pos++) {
    const targetR2 = round2List[Math.floor(pos / 2)];
    const targetSlot: "sideA" | "sideB" = pos % 2 === 0 ? "sideA" : "sideB";

    if (remainingByes > 0) {
      // Bye: single participant advances straight to Round 2
      const p = active[participantCursor++];
      remainingByes -= 1;
      targetR2[targetSlot] = makeSingleSide(p);
    } else {
      const pA = active[participantCursor++];
      const pB = active[participantCursor++];
      round1Playable.push({
        tempId: `ko-r1-p${pos + 1}`,
        round: 1,
        matchOrder: round1Playable.length + 1,
        sideA: makeSingleSide(pA),
        sideB: makeSingleSide(pB),
        knockoutMeta: {
          bracketPosition: pos + 1,
          nextMatchId: targetR2.tempId,
          nextMatchSlot: targetSlot,
          isThirdPlaceMatch: false,
        },
      });
    }
  }

  roundMatches.set(1, round1Playable);

  // Add 3rd place match if at least 4 participants (2 semifinals exist)
  if (n >= 4) {
    const finalRoundList = roundMatches.get(totalRounds)!;
    finalRoundList.push({
      tempId: `ko-r${totalRounds}-3rd`,
      round: totalRounds,
      matchOrder: finalRoundList.length + 1,
      sideA: { ...TBD_SIDE },
      sideB: { ...TBD_SIDE },
      knockoutMeta: {
        bracketPosition: 2,
        nextMatchId: null,
        nextMatchSlot: null,
        isThirdPlaceMatch: true,
      },
    });
  }

  const allMatches: GeneratedMatch[] = [];
  for (let r = 1; r <= totalRounds; r++) {
    allMatches.push(...(roundMatches.get(r) ?? []));
  }
  return allMatches;
}
