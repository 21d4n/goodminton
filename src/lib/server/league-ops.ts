import { Timestamp } from "firebase-admin/firestore";
import { computeStandings } from "@/lib/engine/standings";
import { toIsoString, toNullableIsoString } from "@/lib/firebase/serialize";
import type { Match, Participant } from "@/types/firestore";

export function docToParticipant(
  doc: FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot
): Participant {
  const d = doc.data()!;
  return {
    id: doc.id,
    type: d.type,
    name: d.name,
    members: Array.isArray(d.members) ? d.members : [],
    status: d.status ?? "active",
    createdAt: toIsoString(d.createdAt),
  };
}

export function docToMatch(
  doc: FirebaseFirestore.QueryDocumentSnapshot | FirebaseFirestore.DocumentSnapshot
): Match {
  const d = doc.data()!;
  return {
    id: doc.id,
    round: d.round ?? 1,
    matchOrder: d.matchOrder ?? 1,
    status: d.status ?? "scheduled",
    sideA: d.sideA ?? { participantIds: [], displayName: "TBD" },
    sideB: d.sideB ?? { participantIds: [], displayName: "TBD" },
    knockoutMeta: d.knockoutMeta ?? null,
    currentGame: d.currentGame ?? 1,
    liveScore: d.liveScore ?? { sideA: 0, sideB: 0 },
    games: Array.isArray(d.games) ? d.games : [],
    timer: d.timer
      ? {
          state: d.timer.state,
          startedAt: toNullableIsoString(d.timer.startedAt),
          elapsedSeconds: d.timer.elapsedSeconds ?? 0,
        }
      : null,
    winner: d.winner ?? null,
    completedAt: toNullableIsoString(d.completedAt),
    completedBy: d.completedBy ?? null,
    updatedAt: toIsoString(d.updatedAt),
  };
}

/**
 * Writes recalculated standings inside an existing Firestore transaction.
 * Caller MUST have already read participants, matches, and existing standings docs before calling this.
 */
export function writeStandingsInTx(
  tx: FirebaseFirestore.Transaction,
  leagueRef: FirebaseFirestore.DocumentReference,
  participants: Participant[],
  matches: Match[],
  existingStandingIds: string[]
): void {
  const computed = computeStandings(participants, matches);
  const now = Timestamp.now();
  const nextIds = new Set<string>();

  for (const row of computed) {
    nextIds.add(row.participantId);
    const ref = leagueRef.collection("standings").doc(row.participantId);
    tx.set(ref, {
      participantId: row.participantId,
      name: row.name,
      played: row.played,
      won: row.won,
      lost: row.lost,
      drawn: row.drawn,
      leaguePoints: row.leaguePoints,
      pointsFor: row.pointsFor,
      pointsAgainst: row.pointsAgainst,
      pointDiff: row.pointDiff,
      winRate: row.winRate,
      updatedAt: now,
    });
  }

  for (const oldId of existingStandingIds) {
    if (!nextIds.has(oldId)) {
      tx.delete(leagueRef.collection("standings").doc(oldId));
    }
  }
}
