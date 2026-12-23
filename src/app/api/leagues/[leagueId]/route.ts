import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, verifyLeagueHost } from "@/lib/auth/server";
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

  if (body.startDate !== undefined) {
    const d = new Date(body.startDate);
    if (Number.isNaN(d.getTime())) return apiError("Tanggal mulai tidak valid.", 400);
    updates.startDate = Timestamp.fromDate(d);
  }

  if (body.endDate !== undefined) {
    const d = new Date(body.endDate);
    if (Number.isNaN(d.getTime())) return apiError("Tanggal berakhir tidak valid.", 400);
    updates.endDate = Timestamp.fromDate(d);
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

    if (body.password !== undefined) {
      const trimmed = body.password?.trim() ?? "";
      const passwordHash = trimmed ? await bcrypt.hash(trimmed, 10) : null;
      updates["invite.hasPassword"] = Boolean(passwordHash);
      batch.set(
        leagueRef.collection("private").doc("security"),
        { passwordHash, updatedAt: Timestamp.now() },
        { merge: true }
      );
    }

    batch.update(leagueRef, updates);
    await batch.commit();

    return NextResponse.json({ ok: true });
  } catch {
    return apiError("Gagal memperbarui pengaturan liga.", 500);
  }
}
