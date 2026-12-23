import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, verifyLeagueActor } from "@/lib/auth/server";
import { evaluateMatchOutcome } from "@/lib/engine/scoring";
import {
  docToMatch,
  docToParticipant,
  writeStandingsInTx,
} from "@/lib/server/league-ops";
import type {
  GameScore,
  MatchSettings,
  TournamentFormat,
} from "@/types/firestore";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string; matchId: string }> }
) {
  const { leagueId, matchId } = await context.params;
  const actor = await verifyLeagueActor(request, leagueId);
  if (!actor) return apiError("Sesi tidak valid atau akses ditolak.", 401);

  let earlyFinish = false;
  try {
    const body = (await request.json()) as { earlyFinish?: boolean };
    earlyFinish = Boolean(body?.earlyFinish);
  } catch {
    earlyFinish = false;
  }

  const db = getAdminDb();
  const leagueRef = db.collection("leagues").doc(leagueId);
  const matchRef = leagueRef.collection("matches").doc(matchId);

  try {
    const result = await db.runTransaction(async (tx) => {
      // 1. All reads FIRST
      const [leagueSnap, matchSnap, participantsSnap, matchesSnap, standingsSnap] =
        await Promise.all([
          tx.get(leagueRef),
          tx.get(matchRef),
          tx.get(leagueRef.collection("participants")),
          tx.get(leagueRef.collection("matches")),
          tx.get(leagueRef.collection("standings")),
        ]);

      if (!leagueSnap.exists || !matchSnap.exists) throw new Error("NOT_FOUND");

      const league = leagueSnap.data()!;
      const match = docToMatch(matchSnap);

      if (league.status === "completed") throw new Error("LEAGUE_COMPLETED");
      // Anti-duplicate guard
      if (match.status === "completed") throw new Error("ALREADY_COMPLETED");
      if (match.status === "cancelled") throw new Error("MATCH_CANCELLED");

      if (
        match.sideA.participantIds.length === 0 ||
        match.sideB.participantIds.length === 0
      ) {
        throw new Error("PARTICIPANTS_TBD");
      }

      const settings = league.matchSettings as MatchSettings;
      const tournamentFormat = league.tournamentFormat as TournamentFormat;

      // Build final games array by committing liveScore as currentGame if not yet recorded
      const finalGames: GameScore[] = [...match.games];
      const alreadyHasCurrent = finalGames.some(
        (g) => g.gameNumber === match.currentGame
      );
      if (!alreadyHasCurrent) {
        finalGames.push({
          gameNumber: match.currentGame,
          sideA: match.liveScore.sideA,
          sideB: match.liveScore.sideB,
        });
      }

      const winner = evaluateMatchOutcome(finalGames, settings, tournamentFormat, {
        allowEarlyFinish: earlyFinish,
      });
      if (!winner) {
        throw new Error(
          tournamentFormat === "knockout" && earlyFinish
            ? "KNOCKOUT_NO_DRAW"
            : "SCORE_INCOMPLETE"
        );
      }
      if (tournamentFormat === "knockout" && winner === "draw") {
        throw new Error("KNOCKOUT_NO_DRAW");
      }

      const now = Timestamp.now();
      const completedBy =
        actor.role === "host" ? actor.uid : `guest:${actor.sessionId.slice(0, 12)}`;

      // 2. All writes AFTER reads
      tx.update(matchRef, {
        status: "completed",
        games: finalGames,
        winner,
        timer: null,
        completedAt: now,
        completedBy,
        updatedAt: now,
      });

      if (tournamentFormat === "round_robin") {
        const participants = participantsSnap.docs.map(docToParticipant);
        const allMatches = matchesSnap.docs.map((d) => {
          const m = docToMatch(d);
          if (m.id === matchId) {
            return {
              ...m,
              status: "completed" as const,
              games: finalGames,
              winner,
              timer: null,
            };
          }
          return m;
        });

        writeStandingsInTx(
          tx,
          leagueRef,
          participants,
          allMatches,
          standingsSnap.docs.map((d) => d.id)
        );
      } else if (tournamentFormat === "knockout" && match.knockoutMeta) {
        const winningSide = winner === "sideA" ? match.sideA : match.sideB;
        const losingSide = winner === "sideA" ? match.sideB : match.sideA;

        if (match.knockoutMeta.nextMatchId && match.knockoutMeta.nextMatchSlot) {
          const nextRef = leagueRef
            .collection("matches")
            .doc(match.knockoutMeta.nextMatchId);
          tx.update(nextRef, {
            [match.knockoutMeta.nextMatchSlot]: winningSide,
            updatedAt: now,
          });

          // If this match feeds the Final, advance the loser to the 3rd-place match if one exists
          const allDocs = matchesSnap.docs.map(docToMatch);
          const nextMatch = allDocs.find(
            (m) => m.id === match.knockoutMeta!.nextMatchId
          );
          const isSemifinal =
            nextMatch &&
            nextMatch.knockoutMeta &&
            nextMatch.knockoutMeta.nextMatchId === null &&
            !nextMatch.knockoutMeta.isThirdPlaceMatch;

          if (isSemifinal) {
            const thirdPlace = allDocs.find(
              (m) => m.knockoutMeta?.isThirdPlaceMatch
            );
            if (thirdPlace) {
              const thirdRef = leagueRef.collection("matches").doc(thirdPlace.id);
              tx.update(thirdRef, {
                [match.knockoutMeta.nextMatchSlot]: losingSide,
                updatedAt: now,
              });
            }
          }
        }
      }

      return { winner, games: finalGames };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "NOT_FOUND") return apiError("Pertandingan tidak ditemukan.", 404);
    if (code === "LEAGUE_COMPLETED") return apiError("Liga sudah berakhir.", 409);
    if (code === "ALREADY_COMPLETED") {
      return apiError("Hasil pertandingan sudah dikirim sebelumnya.", 409);
    }
    if (code === "MATCH_CANCELLED") {
      return apiError("Pertandingan ini sudah dibatalkan.", 409);
    }
    if (code === "PARTICIPANTS_TBD") {
      return apiError("Peserta pertandingan belum lengkap.", 400);
    }
    if (code === "SCORE_INCOMPLETE") {
      return apiError(
        "Skor belum memenuhi syarat kemenangan sesuai aturan liga.",
        400
      );
    }
    if (code === "KNOCKOUT_NO_DRAW") {
      return apiError(
        "Pertandingan Knockout harus memiliki satu pemenang sebelum diakhiri.",
        400
      );
    }
    return apiError("Gagal menyimpan hasil pertandingan.", 500);
  }
}
