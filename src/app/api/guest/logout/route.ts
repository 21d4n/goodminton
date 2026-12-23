import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  clearGuestCookie,
  GUEST_COOKIE_NAME,
  sha256,
} from "@/lib/auth/server";

export async function POST(request: NextRequest) {
  const rawToken = request.cookies.get(GUEST_COOKIE_NAME)?.value;
  if (rawToken) {
    try {
      const tokenHash = sha256(rawToken);
      const ref = getAdminDb().collection("guestSessions").doc(tokenHash);
      const snap = await ref.get();
      if (snap.exists) {
        await ref.update({ isRevoked: true });
      }
      await getAdminAuth().revokeRefreshTokens(`guest_${tokenHash.slice(0, 24)}`);
    } catch {
      // Best-effort revoke; still clear cookie below
    }
  }

  const response = NextResponse.json({ ok: true });
  clearGuestCookie(response);
  return response;
}
