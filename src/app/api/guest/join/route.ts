import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  apiError,
  attachGuestCookie,
  generateSessionToken,
  GUEST_SESSION_TTL_MS,
  INVITE_CODE_REGEX,
  MAX_PASSWORD_BYTES,
  sha256,
} from "@/lib/auth/server";

export async function POST(request: NextRequest) {
  let body: { code?: unknown; password?: unknown };
  try {
    const parsed = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return apiError("Payload tidak valid.", 400);
    }
    body = parsed as { code?: unknown; password?: unknown };
  } catch {
    return apiError("Payload tidak valid.", 400);
  }

  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!INVITE_CODE_REGEX.test(code)) {
    return apiError("Kode undangan tidak valid (4 karakter alfanumerik).", 400);
  }

  try {
    const db = getAdminDb();
    const codeSnap = await db.collection("inviteCodes").doc(code).get();
    if (!codeSnap.exists) {
      return apiError("Kode undangan tidak ditemukan.", 404);
    }

    const leagueId = codeSnap.data()!.leagueId as string;
    const leagueRef = db.collection("leagues").doc(leagueId);
    const leagueSnap = await leagueRef.get();
    if (!leagueSnap.exists) {
      return apiError("Liga tidak ditemukan.", 404);
    }

    const league = leagueSnap.data()!;
    if (!league.invite?.isActive) {
      return apiError("Akses undangan liga ini sedang dinonaktifkan.", 403);
    }

    if (league.invite?.hasPassword) {
      const password = typeof body.password === "string" ? body.password.trim() : "";
      if (!password) {
        return apiError("Password liga wajib diisi.", 401);
      }
      if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
        return apiError("Password liga salah.", 401);
      }
      const secSnap = await leagueRef.collection("private").doc("security").get();
      const passwordHash = secSnap.data()?.passwordHash as string | null | undefined;
      if (!passwordHash) {
        return apiError("Konfigurasi password liga tidak valid.", 500);
      }
      const match = await bcrypt.compare(password, passwordHash);
      if (!match) {
        return apiError("Password liga salah.", 401);
      }
    }

    const rawToken = generateSessionToken();
    const tokenHash = sha256(rawToken);
    const now = Timestamp.now();
    const expiresAt = Timestamp.fromMillis(Date.now() + GUEST_SESSION_TTL_MS);

    await db.collection("guestSessions").doc(tokenHash).set({
      leagueId,
      isRevoked: false,
      expiresAt,
      createdAt: now,
    });

    const customToken = await getAdminAuth().createCustomToken(
      `guest_${tokenHash.slice(0, 24)}`,
      {
        role: "guest",
        leagueId,
        sessionId: tokenHash,
      }
    );

    const response = NextResponse.json({ leagueId, customToken });
    attachGuestCookie(response, rawToken);
    return response;
  } catch {
    return apiError("Gagal memproses permintaan gabung liga.", 500);
  }
}
