import { NextRequest, NextResponse } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, verifyLeagueActor } from "@/lib/auth/server";
import {
  evaluateGameWinner,
  getBestOf,
  getWinsNeeded,
} from "@/lib/engine/scoring";
import type { GameScore, MatchSettings } from "@/types/firestore";

interface ScorePayload {
  action?: "increment" | "next_game";
  side?: "sideA" | "sideB";
  delta?: 1 | -1;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string; matchId: string }> }
) {
  const { leagueId, matchId } = await context.params;
  const actor = await verifyLeagueActor(request, leagueId);
  if (!actor) return apiError("Sesi tidak valid atau akses ditolak.", 401);

  let body: ScorePayload;
  try {
    body = await request.json();
  } catch {
    return apiError("Payload tidak valid.", 400);
  }

  const db = getAdminDb();
  const leagueRef = db.collection("leagues").doc(leagueId);
  const matchRef = leagueRef.collection("matches").doc(matchId);

  if (body.action === "next_game") {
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

        const settings = league.matchSettings as MatchSettings;
        const bestOf = getBestOf(settings);
        const winsNeeded = getWinsNeeded(settings);
        if (bestOf <= 1) {
          throw new Error("NOT_MULTI_ROUND");
        }

        const currentGame = (match.currentGame as number) ?? 1;
        const liveScore = (match.liveScore as { sideA: number; sideB: number }) ?? {
          sideA: 0,
          sideB: 0,
        };

        const winner = evaluateGameWinner(liveScore.sideA, liveScore.sideB, settings);
        if (!winner) throw new Error("GAME_NOT_FINISHED");

        const games: GameScore[] = Array.isArray(match.games) ? [...match.games] : [];
        games.push({
          gameNumber: currentGame,
          sideA: liveScore.sideA,
          sideB: liveScore.sideB,
        });

        const winsA = games.filter((g) => evaluateGameWinner(g.sideA, g.sideB, settings) === "sideA").length;
        const winsB = games.filter((g) => evaluateGameWinner(g.sideA, g.sideB, settings) === "sideB").length;
        if (winsA >= winsNeeded || winsB >= winsNeeded || currentGame >= bestOf) {
          throw new Error("MATCH_READY_TO_SUBMIT");
        }

        tx.update(matchRef, {
          games,
          currentGame: currentGame + 1,
          liveScore: { sideA: 0, sideB: 0 },
          status: "live",
          updatedAt: Timestamp.now(),
        });
      });

      return NextResponse.json({ ok: true });
    } catch (err) {
      const code = err instanceof Error ? err.message : "";
      if (code === "NOT_FOUND") return apiError("Pertandingan tidak ditemukan.", 404);
      if (code === "LEAGUE_COMPLETED") return apiError("Liga sudah berakhir.", 409);
      if (code === "MATCH_CLOSED") return apiError("Pertandingan sudah selesai.", 409);
      if (code === "NOT_MULTI_ROUND") return apiError("Pertandingan ini hanya 1 round.", 400);
      if (code === "GAME_NOT_FINISHED") {
        return apiError("Game saat ini belum mencapai syarat kemenangan.", 400);
      }
      if (code === "MATCH_READY_TO_SUBMIT") {
        return apiError("Pertandingan sudah memiliki pemenang, silakan kirim hasil.", 400);
      }
      return apiError("Gagal lanjut ke game berikutnya.", 500);
    }
  }

  const side = body.side;
  const delta = body.delta;
  if ((side !== "sideA" && side !== "sideB") || (delta !== 1 && delta !== -1)) {
    return apiError("Parameter side atau delta tidak valid.", 400);
  }

  try {
    await db.runTransaction(async (tx) => {
      const [leagueSnap, snap] = await Promise.all([
        tx.get(leagueRef),
        tx.get(matchRef),
      ]);
      if (!leagueSnap.exists || !snap.exists) throw new Error("NOT_FOUND");
      const league = leagueSnap.data()!;
      if (league.status === "completed") throw new Error("LEAGUE_COMPLETED");

      const data = snap.data()!;
      if (data.status === "completed" || data.status === "cancelled") {
        throw new Error("MATCH_CLOSED");
      }
      const hasParticipants =
        Array.isArray(data.sideA?.participantIds) &&
        data.sideA.participantIds.length > 0 &&
        Array.isArray(data.sideB?.participantIds) &&
        data.sideB.participantIds.length > 0;
      if (!hasParticipants) throw new Error("PARTICIPANTS_TBD");

      if (delta === 1) {
        const settings = league.matchSettings as MatchSettings;
        const curA = (data.liveScore?.sideA as number) ?? 0;
        const curB = (data.liveScore?.sideB as number) ?? 0;
        const isTimeLimit =
          league.tournamentFormat === "round_robin" &&
          settings.roundRobinMode === "time_limit";

        if (!isTimeLimit && evaluateGameWinner(curA, curB, settings) !== null) {
          throw new Error("GAME_ALREADY_WON");
        }
        const currentVal = side === "sideA" ? curA : curB;
        if (currentVal >= 99) {
          throw new Error("SCORE_LIMIT_REACHED");
        }

        tx.update(matchRef, {
          [`liveScore.${side}`]: FieldValue.increment(1),
          status: "live",
          updatedAt: Timestamp.now(),
        });
        return;
      }

      // delta === -1: guard floor at 0 atomically inside transaction
      const currentVal = (data.liveScore?.[side] as number) ?? 0;
      if (currentVal <= 0) return;

      tx.update(matchRef, {
        [`liveScore.${side}`]: FieldValue.increment(-1),
        updatedAt: Timestamp.now(),
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "NOT_FOUND") return apiError("Pertandingan tidak ditemukan.", 404);
    if (code === "LEAGUE_COMPLETED") return apiError("Liga sudah berakhir.", 409);
    if (code === "PARTICIPANTS_TBD") {
      return apiError("Peserta pertandingan belum lengkap.", 400);
    }
    if (code === "MATCH_CLOSED") return apiError("Pertandingan sudah selesai.", 409);
    if (code === "GAME_ALREADY_WON") {
      return apiError("Round ini sudah mencapai skor kemenangan.", 409);
    }
    if (code === "SCORE_LIMIT_REACHED") {
      return apiError("Skor sudah mencapai batas maksimal.", 400);
    }
    return apiError("Gagal memperbarui skor.", 500);
  }
}
