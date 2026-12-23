import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, verifyLeagueHost } from "@/lib/auth/server";
import {
  generateKnockoutSchedule,
  generateRotatingDoublesSchedule,
  generateRoundRobinSchedule,
  type GeneratedMatch,
} from "@/lib/engine/schedule";
import { docToParticipant } from "@/lib/server/league-ops";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string }> }
) {
  const { leagueId } = await context.params;
  const verified = await verifyLeagueHost(request, leagueId);
  if (!verified) return apiError("Akses ditolak.", 403);

  let rounds: number | undefined;
  try {
    const body = (await request.json()) as { rounds?: number };
    if (typeof body.rounds === "number" && body.rounds >= 1 && body.rounds <= 30) {
      rounds = Math.floor(body.rounds);
    }
  } catch {
    rounds = undefined;
  }

  try {
    const db = getAdminDb();
    const leagueRef = db.collection("leagues").doc(leagueId);

    const [participantsSnap, existingMatchesSnap] = await Promise.all([
      leagueRef.collection("participants").get(),
      leagueRef.collection("matches").get(),
    ]);

    const hasPlayedMatches = existingMatchesSnap.docs.some((d) => {
      const s = d.data().status;
      return s === "completed" || s === "live";
    });
    if (hasPlayedMatches) {
      return apiError(
        "Tidak dapat membuat ulang jadwal karena sudah ada pertandingan yang berlangsung atau selesai.",
        409
      );
    }

    const participants = participantsSnap.docs.map(docToParticipant);
    const league = verified.leagueData;

    let generated: GeneratedMatch[];
    try {
      if (league.tournamentFormat === "knockout") {
        generated = generateKnockoutSchedule(participants);
      } else if (
        league.competitionType === "doubles" &&
        league.doublesFormat === "rotating"
      ) {
        generated = generateRotatingDoublesSchedule(participants, { rounds });
      } else {
        generated = generateRoundRobinSchedule(participants);
      }
    } catch (err) {
      return apiError(
        err instanceof Error ? err.message : "Gagal membuat jadwal.",
        400
      );
    }

    // Pre-allocate Firestore doc refs so Knockout nextMatchId references real IDs
    const matchesCol = leagueRef.collection("matches");
    const idMap = new Map<string, FirebaseFirestore.DocumentReference>();
    for (const gm of generated) {
      idMap.set(gm.tempId, matchesCol.doc());
    }

    const now = Timestamp.now();
    const isTimeLimit =
      league.tournamentFormat === "round_robin" &&
      league.matchSettings?.roundRobinMode === "time_limit";

    const batch = db.batch();

    // Remove previous unplayed scheduled/cancelled matches
    for (const oldDoc of existingMatchesSnap.docs) {
      batch.delete(oldDoc.ref);
    }

    for (const gm of generated) {
      const ref = idMap.get(gm.tempId)!;
      const knockoutMeta = gm.knockoutMeta
        ? {
            ...gm.knockoutMeta,
            nextMatchId: gm.knockoutMeta.nextMatchId
              ? (idMap.get(gm.knockoutMeta.nextMatchId)?.id ?? null)
              : null,
          }
        : null;

      batch.set(ref, {
        round: gm.round,
        matchOrder: gm.matchOrder,
        status: "scheduled",
        sideA: gm.sideA,
        sideB: gm.sideB,
        knockoutMeta,
        currentGame: 1,
        liveScore: { sideA: 0, sideB: 0 },
        games: [],
        timer: isTimeLimit
          ? { state: "idle", startedAt: null, elapsedSeconds: 0 }
          : null,
        winner: null,
        completedAt: null,
        completedBy: null,
        updatedAt: now,
      });
    }

    if (league.status === "upcoming") {
      batch.update(leagueRef, { status: "active", updatedAt: now });
    }

    await batch.commit();

    return NextResponse.json({ count: generated.length }, { status: 201 });
  } catch {
    return apiError("Gagal menyimpan jadwal pertandingan.", 500);
  }
}
