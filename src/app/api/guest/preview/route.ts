import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError } from "@/lib/auth/server";

export async function GET(request: NextRequest) {
  const rawCode = request.nextUrl.searchParams.get("code")?.trim().toUpperCase();
  if (!rawCode || rawCode.length !== 4) {
    return apiError("Kode undangan harus 4 karakter.", 400);
  }

  try {
    const db = getAdminDb();
    const codeSnap = await db.collection("inviteCodes").doc(rawCode).get();
    if (!codeSnap.exists) {
      return apiError("Kode undangan tidak ditemukan.", 404);
    }

    const { leagueId } = codeSnap.data()!;
    const leagueSnap = await db.collection("leagues").doc(leagueId).get();
    if (!leagueSnap.exists) {
      return apiError("Liga tidak ditemukan.", 404);
    }

    const league = leagueSnap.data()!;
    if (!league.invite?.isActive) {
      return apiError("Undangan untuk liga ini sedang dinonaktifkan.", 403);
    }

    return NextResponse.json({
      league: {
        id: leagueSnap.id,
        name: league.name,
        location: league.location,
        competitionType: league.competitionType,
        doublesFormat: league.doublesFormat ?? null,
        tournamentFormat: league.tournamentFormat,
        status: league.status,
        hasPassword: Boolean(league.invite?.hasPassword),
      },
    });
  } catch {
    return apiError("Gagal memuat pratinjau liga.", 500);
  }
}
