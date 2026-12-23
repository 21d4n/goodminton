import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, verifyLeagueActor } from "@/lib/auth/server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string; matchId: string }> }
) {
  const { leagueId, matchId } = await context.params;
  const actor = await verifyLeagueActor(request, leagueId);
  if (!actor) return apiError("Sesi tidak valid atau akses ditolak.", 401);

  let action: string | undefined;
  try {
    const body = (await request.json()) as { action?: string };
    action = body.action;
  } catch {
    return apiError("Payload tidak valid.", 400);
  }

  if (action !== "start" && action !== "pause") {
    return apiError("Aksi timer harus 'start' atau 'pause'.", 400);
  }

  const db = getAdminDb();
  const leagueRef = db.collection("leagues").doc(leagueId);
  const matchRef = leagueRef.collection("matches").doc(matchId);

  try {
    await db.runTransaction(async (tx) => {
      const [leagueSnap, matchSnap] = await Promise.all([
        tx.get(leagueRef),
        tx.get(matchRef),
      ]);
      if (!leagueSnap.exists || !matchSnap.exists) throw new Error("NOT_FOUND");

      const league = leagueSnap.data()!;
      const match = matchSnap.data()!;

      if (league.status === "completed") {
        throw new Error("LEAGUE_COMPLETED");
      }
      if (match.status === "completed" || match.status === "cancelled") {
        throw new Error("MATCH_CLOSED");
      }

      if (
        league.tournamentFormat !== "round_robin" ||
        league.matchSettings?.roundRobinMode !== "time_limit"
      ) {
        throw new Error("TIMER_DISABLED");
      }

      const now = Timestamp.now();
      const timer = match.timer ?? {
        state: "idle",
        startedAt: null,
        elapsedSeconds: 0,
      };

      if (action === "start") {
        if (timer.state === "running") return;
        tx.update(matchRef, {
          status: "live",
          timer: {
            state: "running",
            startedAt: now,
            elapsedSeconds: timer.elapsedSeconds ?? 0,
          },
          updatedAt: now,
        });
      } else {
        if (timer.state !== "running") return;
        const startedMs = (timer.startedAt as Timestamp | null)?.toMillis() ?? now.toMillis();
        const deltaSec = Math.max(0, Math.floor((now.toMillis() - startedMs) / 1000));
        tx.update(matchRef, {
          timer: {
            state: "paused",
            startedAt: null,
            elapsedSeconds: (timer.elapsedSeconds ?? 0) + deltaSec,
          },
          updatedAt: now,
        });
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "NOT_FOUND") return apiError("Pertandingan tidak ditemukan.", 404);
    if (code === "LEAGUE_COMPLETED") return apiError("Liga sudah berakhir.", 409);
    if (code === "MATCH_CLOSED") return apiError("Pertandingan sudah selesai.", 409);
    if (code === "TIMER_DISABLED") {
      return apiError("Timer hanya tersedia untuk Round Robin mode Time Limit.", 400);
    }
    return apiError("Gagal memperbarui timer.", 500);
  }
}
