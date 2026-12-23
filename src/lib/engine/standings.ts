import type { Match, Participant, Standing } from "@/types/firestore";

function getMatchPoints(match: Match): { a: number; b: number } {
  if (match.games.length > 0) {
    return match.games.reduce(
      (acc, g) => ({ a: acc.a + g.sideA, b: acc.b + g.sideB }),
      { a: 0, b: 0 }
    );
  }
  return { a: match.liveScore.sideA, b: match.liveScore.sideB };
}

/**
 * Computes Round Robin standings from participants and completed matches.
 * Tie-breaker order:
 * 1. leaguePoints (desc)
 * 2. won (desc)
 * 3. pointDiff (desc)
 * 4. head-to-head points between the two compared entities (desc)
 * 5. played (asc)
 * 6. name (asc)
 */
export function computeStandings(
  participants: Participant[],
  matches: Match[]
): Standing[] {
  const now = new Date().toISOString();
  const map = new Map<string, Standing>();

  for (const p of participants) {
    map.set(p.id, {
      id: p.id,
      participantId: p.id,
      name: p.name,
      played: 0,
      won: 0,
      lost: 0,
      drawn: 0,
      leaguePoints: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
      winRate: 0,
      updatedAt: now,
    });
  }

  const completed = matches.filter(
    (m) => m.status === "completed" && m.winner !== null
  );

  for (const match of completed) {
    const { a: ptsA, b: ptsB } = getMatchPoints(match);

    for (const id of match.sideA.participantIds) {
      const row = map.get(id);
      if (!row) continue;
      row.played += 1;
      row.pointsFor += ptsA;
      row.pointsAgainst += ptsB;
      if (match.winner === "sideA") {
        row.won += 1;
        row.leaguePoints += 3;
      } else if (match.winner === "draw") {
        row.drawn += 1;
        row.leaguePoints += 1;
      } else {
        row.lost += 1;
      }
    }

    for (const id of match.sideB.participantIds) {
      const row = map.get(id);
      if (!row) continue;
      row.played += 1;
      row.pointsFor += ptsB;
      row.pointsAgainst += ptsA;
      if (match.winner === "sideB") {
        row.won += 1;
        row.leaguePoints += 3;
      } else if (match.winner === "draw") {
        row.drawn += 1;
        row.leaguePoints += 1;
      } else {
        row.lost += 1;
      }
    }
  }

  const standings: Standing[] = [];
  for (const row of map.values()) {
    row.pointDiff = row.pointsFor - row.pointsAgainst;
    row.winRate =
      row.played > 0 ? Math.round((row.won / row.played) * 1000) / 10 : 0;
    // Include active participants and any removed participant who already played
    const participant = participants.find((p) => p.id === row.participantId);
    if (participant?.status === "active" || row.played > 0) {
      standings.push(row);
    }
  }

  function headToHeadDiff(idA: string, idB: string): number {
    let ptsA = 0;
    let ptsB = 0;
    for (const m of completed) {
      const aInSideA = m.sideA.participantIds.includes(idA);
      const bInSideB = m.sideB.participantIds.includes(idB);
      const aInSideB = m.sideB.participantIds.includes(idA);
      const bInSideA = m.sideA.participantIds.includes(idB);

      if (aInSideA && bInSideB) {
        if (m.winner === "sideA") ptsA += 3;
        else if (m.winner === "sideB") ptsB += 3;
        else if (m.winner === "draw") {
          ptsA += 1;
          ptsB += 1;
        }
      } else if (aInSideB && bInSideA) {
        if (m.winner === "sideB") ptsA += 3;
        else if (m.winner === "sideA") ptsB += 3;
        else if (m.winner === "draw") {
          ptsA += 1;
          ptsB += 1;
        }
      }
    }
    return ptsB - ptsA;
  }

  // Precompute tie-group sizes on (leaguePoints, won, pointDiff) so pairwise H2H
  // is only applied when exactly 2 entities are tied (preserves strict weak ordering).
  const tieCounts = new Map<string, number>();
  for (const row of standings) {
    const key = `${row.leaguePoints}|${row.won}|${row.pointDiff}`;
    tieCounts.set(key, (tieCounts.get(key) ?? 0) + 1);
  }

  standings.sort((a, b) => {
    if (b.leaguePoints !== a.leaguePoints) return b.leaguePoints - a.leaguePoints;
    if (b.won !== a.won) return b.won - a.won;
    if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;

    const tieKey = `${a.leaguePoints}|${a.won}|${a.pointDiff}`;
    if ((tieCounts.get(tieKey) ?? 0) === 2) {
      const h2h = headToHeadDiff(a.participantId, b.participantId);
      if (h2h !== 0) return h2h;
    }

    if (a.played !== b.played) return a.played - b.played;
    return a.name.localeCompare(b.name);
  });

  return standings;
}
