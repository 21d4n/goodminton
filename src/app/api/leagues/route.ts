import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  apiError,
  generateInviteCode,
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  verifyHostRequest,
} from "@/lib/auth/server";
import { validateMatchSettings } from "@/lib/engine/scoring";
import type {
  CompetitionType,
  DoublesFormat,
  MatchSettings,
  TournamentFormat,
} from "@/types/firestore";

interface CreateLeaguePayload {
  name?: string;
  location?: string;
  competitionType?: CompetitionType;
  doublesFormat?: DoublesFormat;
  tournamentFormat?: TournamentFormat;
  legs?: number;
  startDate?: string;
  endDate?: string;
  matchSettings?: MatchSettings;
  password?: string | null;
}

export async function POST(request: NextRequest) {
  const host = await verifyHostRequest(request);
  if (!host) return apiError("Autentikasi host diperlukan.", 401);

  let body: CreateLeaguePayload;
  try {
    body = await request.json();
  } catch {
    return apiError("Payload tidak valid.", 400);
  }

  const name = body.name?.trim();
  const location = body.location?.trim() || "-";
  if (!name || name.length < 2 || name.length > 80) {
    return apiError("Nama liga harus antara 2 hingga 80 karakter.", 400);
  }

  const competitionType: CompetitionType =
    body.competitionType === "doubles" ? "doubles" : "singles";
  const doublesFormat: DoublesFormat =
    competitionType === "doubles"
      ? body.doublesFormat === "rotating"
        ? "rotating"
        : "fixed"
      : null;
  const tournamentFormat: TournamentFormat =
    body.tournamentFormat === "knockout" ? "knockout" : "round_robin";

  if (doublesFormat === "rotating" && tournamentFormat === "knockout") {
    return apiError("Format Rotating Doubles hanya tersedia untuk Round Robin.", 400);
  }

  const startDate = body.startDate ? new Date(body.startDate) : new Date();
  const endDate = body.endDate
    ? new Date(body.endDate)
    : new Date(startDate.getTime() + 7 * 24 * 60 * 60 * 1000);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return apiError("Tanggal mulai atau berakhir tidak valid.", 400);
  }
  const minAllowedDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
  if (startDate < minAllowedDate) {
    return apiError("Tanggal mulai tidak boleh sebelum hari ini.", 400);
  }
  if (endDate < startDate) {
    return apiError("Waktu berakhir tidak boleh lebih awal dari waktu mulai.", 400);
  }

  const rawLegs = body.legs !== undefined ? Math.floor(Number(body.legs)) : 1;
  const legs =
    tournamentFormat === "knockout"
      ? 1
      : Number.isFinite(rawLegs) && rawLegs >= 1 && rawLegs <= 10
        ? rawLegs
        : 1;

  let normalizedSettings: MatchSettings;
  try {
    normalizedSettings = validateMatchSettings(
      body.matchSettings ?? {
        gameFormat: "single_game",
        targetScore: 21,
        deuceEnabled: true,
        maxDeuceScore: 30,
        roundRobinMode: "normal",
        timeLimitSeconds: null,
      },
      tournamentFormat
    );
  } catch (err) {
    return apiError(err instanceof Error ? err.message : "Pengaturan skor tidak valid.", 400);
  }

  const rawPassword = typeof body.password === "string" ? body.password.trim() : "";
  if (rawPassword) {
    if (rawPassword.length < MIN_PASSWORD_LENGTH) {
      return apiError(`Password undangan minimal ${MIN_PASSWORD_LENGTH} karakter.`, 400);
    }
    if (Buffer.byteLength(rawPassword, "utf8") > MAX_PASSWORD_BYTES) {
      return apiError("Password undangan terlalu panjang.", 400);
    }
  }
  const passwordHash = rawPassword ? await bcrypt.hash(rawPassword, 10) : null;

  try {
    const db = getAdminDb();
    const leagueRef = db.collection("leagues").doc();
    const now = Timestamp.now();

    // Allocate unique 4-char invite code inside a transaction (up to 8 attempts)
    let allocatedCode = "";
    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = generateInviteCode();
      const codeRef = db.collection("inviteCodes").doc(candidate);
      const claimed = await db.runTransaction(async (tx) => {
        const snap = await tx.get(codeRef);
        if (snap.exists) return false;

        tx.set(codeRef, {
          leagueId: leagueRef.id,
          createdAt: now,
        });

        tx.set(leagueRef, {
          hostId: host.uid,
          name,
          location,
          competitionType,
          doublesFormat,
          tournamentFormat,
          legs,
          status: "upcoming",
          startDate: Timestamp.fromDate(startDate),
          endDate: Timestamp.fromDate(endDate),
          matchSettings: normalizedSettings,
          invite: {
            code: candidate,
            hasPassword: Boolean(passwordHash),
            isActive: true,
          },
          createdAt: now,
          updatedAt: now,
        });

        tx.set(leagueRef.collection("private").doc("security"), {
          passwordHash,
          updatedAt: now,
        });

        return true;
      });

      if (claimed) {
        allocatedCode = candidate;
        break;
      }
    }

    if (!allocatedCode) {
      return apiError("Gagal membuat kode undangan unik. Coba lagi.", 500);
    }

    return NextResponse.json(
      { id: leagueRef.id, code: allocatedCode },
      { status: 201 }
    );
  } catch {
    return apiError("Gagal membuat liga.", 500);
  }
}
