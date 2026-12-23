import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";

export const GUEST_COOKIE_NAME = "goodminton_guest_session";
export const GUEST_SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const INVITE_CODE_REGEX = /^[A-HJ-NP-Z2-9]{4}$/;
export const MIN_PASSWORD_LENGTH = 3;
export const MAX_PASSWORD_BYTES = 72;

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

export function generateInviteCode(): string {
  const bytes = crypto.randomBytes(4);
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += INVITE_ALPHABET[bytes[i] % INVITE_ALPHABET.length];
  }
  return code;
}

export function apiError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export interface HostIdentity {
  role: "host";
  uid: string;
  email: string | null;
  name: string | null;
}

export interface GuestIdentity {
  role: "guest";
  sessionId: string;
  leagueId: string;
}

export type LeagueActor = HostIdentity | GuestIdentity;

export async function verifyHostRequest(
  request: NextRequest
): Promise<HostIdentity | null> {
  const authHeader = request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  try {
    const decoded = await getAdminAuth().verifyIdToken(idToken, true);
    if (decoded.role === "guest") return null;
    if (decoded.firebase?.sign_in_provider && decoded.firebase.sign_in_provider !== "google.com") {
      return null;
    }
    return {
      role: "host",
      uid: decoded.uid,
      email: decoded.email ?? null,
      name: (decoded.name as string | undefined) ?? null,
    };
  } catch {
    return null;
  }
}

export async function verifyLeagueHost(
  request: NextRequest,
  leagueId: string
): Promise<{ host: HostIdentity; leagueData: FirebaseFirestore.DocumentData } | null> {
  const host = await verifyHostRequest(request);
  if (!host) return null;

  const db = getAdminDb();
  const snap = await db.collection("leagues").doc(leagueId).get();
  if (!snap.exists) return null;
  const data = snap.data()!;
  if (data.hostId !== host.uid) return null;

  return { host, leagueData: data };
}

export async function verifyGuestCookie(
  request: NextRequest,
  expectedLeagueId?: string
): Promise<GuestIdentity | null> {
  const rawToken = request.cookies.get(GUEST_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256(rawToken);
  const db = getAdminDb();
  const snap = await db.collection("guestSessions").doc(tokenHash).get();
  if (!snap.exists) return null;

  const session = snap.data()!;
  if (session.isRevoked) return null;

  const expiresAt = session.expiresAt as Timestamp | undefined;
  if (!expiresAt || expiresAt.toMillis() <= Date.now()) return null;

  if (expectedLeagueId && session.leagueId !== expectedLeagueId) return null;

  return {
    role: "guest",
    sessionId: tokenHash,
    leagueId: session.leagueId as string,
  };
}

export async function verifyLeagueActor(
  request: NextRequest,
  leagueId: string
): Promise<LeagueActor | null> {
  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const verified = await verifyLeagueHost(request, leagueId);
    if (verified) return verified.host;
  }
  return verifyGuestCookie(request, leagueId);
}

export function attachGuestCookie(response: NextResponse, rawToken: string): void {
  response.cookies.set(GUEST_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(GUEST_SESSION_TTL_MS / 1000),
  });
}

export function clearGuestCookie(response: NextResponse): void {
  response.cookies.set(GUEST_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}
