import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import {
  apiError,
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  verifyLeagueHost,
} from "@/lib/auth/server";
import { validateMatchSettings } from "@/lib/engine/scoring";
import type { LeagueStatus, MatchSettings, TournamentFormat } from "@/types/firestore";

interface UpdateLeaguePayload {
  name?: string;
  location?: string;
  status?: LeagueStatus;
  startDate?: string;
  endDate?: string;
  matchSettings?: MatchSettings;
  inviteActive?: boolean;
  password?: string | null; // string => set new password; null => remove password; undefined => unchanged
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string }> }
) {
  const { leagueId } = await context.params;
  const verified = await verifyLeagueHost(request, leagueId);
  if (!verified) return apiError("Akses ditolak.", 403);

  let body: UpdateLeaguePayload;
  try {
    body = await request.json();
  } catch {
    return apiError("Payload tidak valid.", 400);
  }

  const updates: Record<string, unknown> = {
    updatedAt: Timestamp.now(),
  };

  if (body.name !== undefined) {
    const trimmed = body.name.trim();
    if (trimmed.length < 2 || trimmed.length > 80) {
      return apiError("Nama liga harus antara 2 hingga 80 karakter.", 400);
    }
    updates.name = trimmed;
  }

  if (body.location !== undefined) {
    updates.location = body.location.trim() || "-";
  }

  if (body.status !== undefined) {
    if (!["upcoming", "active", "completed"].includes(body.status)) {
      return apiError("Status liga tidak valid.", 400);
    }
    updates.status = body.status;
  }

  let nextStartDate: Date | null = null;
  let nextEndDate: Date | null = null;

  if (body.startDate !== undefined) {
    const d = new Date(body.startDate);
    if (Number.isNaN(d.getTime())) return apiError("Waktu mulai tidak valid.", 400);
    nextStartDate = d;
    updates.startDate = Timestamp.fromDate(d);
  }

  if (body.endDate !== undefined) {
    const d = new Date(body.endDate);
    if (Number.isNaN(d.getTime())) return apiError("Waktu berakhir tidak valid.", 400);
    nextEndDate = d;
    updates.endDate = Timestamp.fromDate(d);
  }

  if (nextStartDate || nextEndDate) {
    const existingStart = verified.leagueData.startDate?.toDate?.() as Date | undefined;
    const existingEnd = verified.leagueData.endDate?.toDate?.() as Date | undefined;
    const effectiveStart = nextStartDate ?? existingStart;
    const effectiveEnd = nextEndDate ?? existingEnd;
    if (effectiveStart && effectiveEnd && effectiveEnd < effectiveStart) {
      return apiError("Waktu berakhir tidak boleh lebih awal dari waktu mulai.", 400);
    }
  }

  if (body.matchSettings !== undefined) {
    try {
      const tournamentFormat = verified.leagueData.tournamentFormat as TournamentFormat;
      updates.matchSettings = validateMatchSettings(body.matchSettings, tournamentFormat);
    } catch (err) {
      return apiError(
        err instanceof Error ? err.message : "Pengaturan pertandingan tidak valid.",
        400
      );
    }
  }

  if (body.inviteActive !== undefined) {
    updates["invite.isActive"] = Boolean(body.inviteActive);
  }

  try {
    const db = getAdminDb();
    const leagueRef = db.collection("leagues").doc(leagueId);
    const batch = db.batch();

    let shouldRevokeGuests = body.inviteActive === false;

    if (body.password !== undefined) {
      if (body.password === null) {
        updates["invite.hasPassword"] = false;
        batch.set(
          leagueRef.collection("private").doc("security"),
          { passwordHash: null, updatedAt: Timestamp.now() },
          { merge: true }
        );
      } else if (typeof body.password === "string") {
        const trimmed = body.password.trim();
        if (trimmed.length < MIN_PASSWORD_LENGTH) {
          return apiError(`Password undangan minimal ${MIN_PASSWORD_LENGTH} karakter.`, 400);
        }
        if (Buffer.byteLength(trimmed, "utf8") > MAX_PASSWORD_BYTES) {
          return apiError("Password undangan terlalu panjang.", 400);
        }
        const passwordHash = await bcrypt.hash(trimmed, 10);
        updates["invite.hasPassword"] = true;
        shouldRevokeGuests = true;
        batch.set(
          leagueRef.collection("private").doc("security"),
          { passwordHash, updatedAt: Timestamp.now() },
          { merge: true }
        );
      } else {
        return apiError("Format password tidak valid.", 400);
      }
    }

    if (body.status === "completed") {
      const matchesSnap = await leagueRef.collection("matches").get();
      const now = Timestamp.now();
      for (const mDoc of matchesSnap.docs) {
        const status = mDoc.data().status;
        if (status === "scheduled" || status === "live") {
          batch.update(mDoc.ref, {
            status: "cancelled",
            timer: null,
            updatedAt: now,
          });
        }
      }
    }

    if (shouldRevokeGuests) {
      const sessionsSnap = await db
        .collection("guestSessions")
        .where("leagueId", "==", leagueId)
        .where("isRevoked", "==", false)
        .get();
      for (const s of sessionsSnap.docs) {
        batch.update(s.ref, { isRevoked: true });
      }
      batch.update(leagueRef, updates);
      await batch.commit();
      await Promise.allSettled(
        sessionsSnap.docs.map((s) =>
          getAdminAuth().revokeRefreshTokens(`guest_${s.id.slice(0, 24)}`)
        )
      );
      return NextResponse.json({ ok: true });
    }

    batch.update(leagueRef, updates);
    await batch.commit();

    return NextResponse.json({ ok: true });
  } catch {
    return apiError("Gagal memperbarui pengaturan liga.", 500);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string }> }
) {
  const { leagueId } = await context.params;
  const verified = await verifyLeagueHost(request, leagueId);
  if (!verified) return apiError("Akses ditolak.", 403);

  try {
    const db = getAdminDb();
    const leagueRef = db.collection("leagues").doc(leagueId);
    const inviteCode = verified.leagueData.invite?.code as string | undefined;

    // Find all guest sessions for this league so we can revoke tokens and delete them
    const sessionsSnap = await db
      .collection("guestSessions")
      .where("leagueId", "==", leagueId)
      .get();

    // Delete invite code & guest sessions in chunked batches (max 450 ops per batch)
    const refsToDelete: FirebaseFirestore.DocumentReference[] = [];
    if (inviteCode) {
      refsToDelete.push(db.collection("inviteCodes").doc(inviteCode));
    }
    for (const s of sessionsSnap.docs) {
      refsToDelete.push(s.ref);
    }

    for (let i = 0; i < refsToDelete.length; i += 450) {
      const batch = db.batch();
      for (const ref of refsToDelete.slice(i, i + 450)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    // Revoke refresh tokens for any active guest sessions (best-effort)
    if (sessionsSnap.docs.length > 0) {
      await Promise.allSettled(
        sessionsSnap.docs.map((s) =>
          getAdminAuth().revokeRefreshTokens(`guest_${s.id.slice(0, 24)}`)
        )
      );
    }

    // Recursively delete league document and all subcollections
    // (participants, matches, standings, private)
    await db.recursiveDelete(leagueRef);

    return NextResponse.json({ ok: true });
  } catch {
    return apiError("Gagal menghapus liga.", 500);
  }
}
