import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth } from "@/lib/firebase/admin";
import { apiError, verifyGuestCookie } from "@/lib/auth/server";

export async function POST(request: NextRequest) {
  let leagueId: string | undefined;
  try {
    const body = (await request.json()) as { leagueId?: string };
    leagueId = body.leagueId;
  } catch {
    leagueId = undefined;
  }

  const guest = await verifyGuestCookie(request, leagueId);
  if (!guest) {
    return apiError("Sesi guest tidak ditemukan atau sudah berakhir.", 401);
  }

  try {
    const customToken = await getAdminAuth().createCustomToken(
      `guest_${guest.sessionId.slice(0, 24)}`,
      {
        role: "guest",
        leagueId: guest.leagueId,
        sessionId: guest.sessionId,
      }
    );
    return NextResponse.json({
      leagueId: guest.leagueId,
      customToken,
    });
  } catch {
    return apiError("Gagal memperbarui token sesi guest.", 500);
  }
}
