import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, verifyLeagueHost } from "@/lib/auth/server";
import {
  docToMatch,
  docToParticipant,
  writeStandingsInTx,
} from "@/lib/server/league-ops";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string; participantId: string }> }
) {
  const { leagueId, participantId } = await context.params;
  const verified = await verifyLeagueHost(request, leagueId);
  if (!verified) return apiError("Akses ditolak.", 403);

  try {
    const db = getAdminDb();
    const leagueRef = db.collection("leagues").doc(leagueId);
    const participantRef = leagueRef.collection("participants").doc(participantId);

    const cancelledCount = await db.runTransaction(async (tx) => {
      const [partSnap, allParticipantsSnap, allMatchesSnap, allStandingsSnap] =
        await Promise.all([
          tx.get(participantRef),
          tx.get(leagueRef.collection("participants")),
          tx.get(leagueRef.collection("matches")),
          tx.get(leagueRef.collection("standings")),
        ]);

      if (!partSnap.exists) {
        throw new Error("NOT_FOUND");
      }

      const now = Timestamp.now();
      tx.update(participantRef, { status: "removed" });

      let cancelled = 0;
      const updatedMatches = allMatchesSnap.docs.map((doc) => {
        const m = docToMatch(doc);
        const involved =
          m.sideA.participantIds.includes(participantId) ||
          m.sideB.participantIds.includes(participantId);
        if (involved && (m.status === "scheduled" || m.status === "live")) {
          cancelled += 1;
          tx.update(doc.ref, {
            status: "cancelled",
            timer: null,
            updatedAt: now,
          });
          return { ...m, status: "cancelled" as const, timer: null };
        }
        return m;
      });

      if (verified.leagueData.tournamentFormat === "round_robin") {
        const updatedParticipants = allParticipantsSnap.docs.map((doc) => {
          const p = docToParticipant(doc);
          return p.id === participantId ? { ...p, status: "removed" as const } : p;
        });
        writeStandingsInTx(
          tx,
          leagueRef,
          updatedParticipants,
          updatedMatches,
          allStandingsSnap.docs.map((d) => d.id)
        );
      }

      return cancelled;
    });

    return NextResponse.json({ ok: true, cancelledMatches: cancelledCount });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return apiError("Peserta tidak ditemukan.", 404);
    }
    return apiError("Gagal menghapus peserta.", 500);
  }
}
