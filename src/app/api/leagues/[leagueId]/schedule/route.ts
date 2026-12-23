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

  let requestedLegs: number | undefined;
  try {
    const body = (await request.json()) as { legs?: number; rounds?: number };
    const raw = typeof body.legs === "number" ? body.legs : body.rounds;
    if (typeof raw === "number" && raw >= 1 && raw <= 20) {
      requestedLegs = Math.floor(raw);
    }
  } catch {
    requestedLegs = undefined;
  }

  try {
    const db = getAdminDb();
    const leagueRef = db.collection("leagues").doc(leagueId);

    const count = await db.runTransaction(async (tx) => {
      const [leagueSnap, participantsSnap, existingMatchesSnap] =
        await Promise.all([
          tx.get(leagueRef),
          tx.get(leagueRef.collection("participants")),
          tx.get(leagueRef.collection("matches")),
        ]);

      if (!leagueSnap.exists) throw new Error("NOT_FOUND");
      const league = leagueSnap.data()!;
      if (league.status === "completed") throw new Error("LEAGUE_COMPLETED");

      const hasPlayedMatches = existingMatchesSnap.docs.some((d) => {
        const s = d.data().status;
        return s === "completed" || s === "live";
      });
      if (hasPlayedMatches) throw new Error("HAS_PLAYED");

      const participants = participantsSnap.docs.map(docToParticipant);
      const removedParticipantDocs = participantsSnap.docs.filter(
        (d) => d.data().status === "removed"
      );
      const effectiveLegs =
        requestedLegs ??
        (typeof league.legs === "number" && league.legs >= 1 ? league.legs : 1);

      let generated: GeneratedMatch[];
      if (league.tournamentFormat === "knockout") {
        generated = generateKnockoutSchedule(participants);
      } else if (
        league.competitionType === "doubles" &&
        league.doublesFormat === "rotating"
      ) {
        generated = generateRotatingDoublesSchedule(participants, {
          legs: effectiveLegs,
        });
      } else {
        generated = generateRoundRobinSchedule(participants, {
          legs: effectiveLegs,
        });
      }

      if (
        existingMatchesSnap.size +
          generated.length +
          removedParticipantDocs.length >
        480
      ) {
        throw new Error("TOO_MANY_MATCHES");
      }

      const matchesCol = leagueRef.collection("matches");
      const idMap = new Map<string, FirebaseFirestore.DocumentReference>();
      for (const gm of generated) {
        idMap.set(gm.tempId, matchesCol.doc());
      }

      const now = Timestamp.now();
      const isTimeLimit =
        league.tournamentFormat === "round_robin" &&
        league.matchSettings?.roundRobinMode === "time_limit";

      for (const oldDoc of existingMatchesSnap.docs) {
        tx.delete(oldDoc.ref);
      }
      for (const removedDoc of removedParticipantDocs) {
        tx.delete(removedDoc.ref);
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

        tx.set(ref, {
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
        tx.update(leagueRef, { status: "active", updatedAt: now });
      }

      return generated.length;
    });

    return NextResponse.json({ count }, { status: 201 });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "NOT_FOUND") return apiError("Liga tidak ditemukan.", 404);
    if (code === "LEAGUE_COMPLETED") return apiError("Liga sudah berakhir.", 409);
    if (code === "HAS_PLAYED") {
      return apiError(
        "Tidak dapat membuat ulang jadwal karena sudah ada pertandingan yang berlangsung atau selesai.",
        409
      );
    }
    if (code === "TOO_MANY_MATCHES") {
      return apiError("Jumlah pertandingan melebihi batas maksimal (480 operasi).", 400);
    }
    if (err instanceof Error && err.message.startsWith("Minimal")) {
      return apiError(err.message, 400);
    }
    return apiError("Gagal menyimpan jadwal pertandingan.", 500);
  }
}
