import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, verifyLeagueHost } from "@/lib/auth/server";

interface AddParticipantPayload {
  name?: string;
  members?: string[];
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string }> }
) {
  const { leagueId } = await context.params;
  const verified = await verifyLeagueHost(request, leagueId);
  if (!verified) return apiError("Akses ditolak.", 403);

  let body: AddParticipantPayload;
  try {
    body = await request.json();
  } catch {
    return apiError("Payload tidak valid.", 400);
  }

  const isFixedDoubles =
    verified.leagueData.competitionType === "doubles" &&
    verified.leagueData.doublesFormat === "fixed";

  const name = body.name?.trim();
  if (!name || name.length < 1 || name.length > 60) {
    return apiError("Nama peserta/tim harus diisi (maks 60 karakter).", 400);
  }

  let members: string[] = [name];
  if (isFixedDoubles) {
    const cleaned = (body.members ?? []).map((m) => m.trim()).filter(Boolean);
    if (cleaned.length !== 2) {
      return apiError("Tim Fixed Doubles harus memiliki tepat 2 nama anggota.", 400);
    }
    members = cleaned;
  }

  try {
    const db = getAdminDb();
    const leagueRef = db.collection("leagues").doc(leagueId);
    const participantRef = leagueRef.collection("participants").doc();
    const now = Timestamp.now();

    const batch = db.batch();
    batch.set(participantRef, {
      type: isFixedDoubles ? "team" : "player",
      name,
      members,
      status: "active",
      createdAt: now,
    });

    if (verified.leagueData.tournamentFormat === "round_robin") {
      batch.set(leagueRef.collection("standings").doc(participantRef.id), {
        participantId: participantRef.id,
        name,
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

    await batch.commit();
    return NextResponse.json({ id: participantRef.id }, { status: 201 });
  } catch {
    return apiError("Gagal menambahkan peserta.", 500);
  }
}
