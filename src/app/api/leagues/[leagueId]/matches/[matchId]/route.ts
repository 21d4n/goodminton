import { NextRequest, NextResponse } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { apiError, verifyLeagueHost } from "@/lib/auth/server";
import { evaluateMatchOutcome, getBestOf } from "@/lib/engine/scoring";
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

interface EditMatchPayload {
  action?: "edit" | "cancel";
  games?: GameScore[];
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ leagueId: string; matchId: string }> }
) {
  const { leagueId, matchId } = await context.params;
  const verified = await verifyLeagueHost(request, leagueId);
  if (!verified) return apiError("Hanya Host yang dapat mengubah hasil pertandingan.", 403);

  let body: EditMatchPayload;
  try {
    body = await request.json();
  } catch {
    return apiError("Payload tidak valid.", 400);
  }

  if (body.action !== "edit" && body.action !== "cancel") {
    return apiError("Aksi harus 'edit' atau 'cancel'.", 400);
  }

  const db = getAdminDb();
  const leagueRef = db.collection("leagues").doc(leagueId);
  const matchRef = leagueRef.collection("matches").doc(matchId);

  try {
    await db.runTransaction(async (tx) => {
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
      const tournamentFormat = league.tournamentFormat as TournamentFormat;
      const settings = league.matchSettings as MatchSettings;
      const allDocs = matchesSnap.docs.map(docToMatch);

      // Only completed matches can be edited or reverted
      if (match.status !== "completed") {
        throw new Error("NOT_COMPLETED");
      }

      // Guard Knockout: disallow edit/cancel if downstream Final or 3rd-place match already started/completed
      let nextMatch: ReturnType<typeof docToMatch> | undefined;
      let thirdPlaceMatch: ReturnType<typeof docToMatch> | undefined;
      if (tournamentFormat === "knockout" && match.knockoutMeta?.nextMatchId) {
        nextMatch = allDocs.find(
          (m) => m.id === match.knockoutMeta!.nextMatchId
        );
        if (
          nextMatch &&
          (nextMatch.status === "completed" || nextMatch.status === "live")
        ) {
          throw new Error("DOWNSTREAM_ACTIVE");
        }

        const isSemifinal =
          nextMatch &&
          nextMatch.knockoutMeta &&
          nextMatch.knockoutMeta.nextMatchId === null &&
          !nextMatch.knockoutMeta.isThirdPlaceMatch;
        if (isSemifinal) {
          thirdPlaceMatch = allDocs.find(
            (m) => m.knockoutMeta?.isThirdPlaceMatch
          );
          if (
            thirdPlaceMatch &&
            (thirdPlaceMatch.status === "completed" ||
              thirdPlaceMatch.status === "live")
          ) {
            throw new Error("DOWNSTREAM_ACTIVE");
          }
        }
      }

      const now = Timestamp.now();

      if (body.action === "cancel") {
        const isTimeLimit =
          tournamentFormat === "round_robin" &&
          settings.roundRobinMode === "time_limit";

        tx.update(matchRef, {
          status: "scheduled",
          currentGame: 1,
          liveScore: { sideA: 0, sideB: 0 },
          games: [],
          winner: null,
          completedAt: null,
          completedBy: null,
          timer: isTimeLimit
            ? { state: "idle", startedAt: null, elapsedSeconds: 0 }
            : null,
          updatedAt: now,
        });

        if (tournamentFormat === "round_robin") {
          const participants = participantsSnap.docs.map(docToParticipant);
          const updatedMatches = allDocs.map((m) =>
            m.id === matchId
              ? { ...m, status: "scheduled" as const, games: [], winner: null }
              : m
          );
          writeStandingsInTx(
            tx,
            leagueRef,
            participants,
            updatedMatches,
            standingsSnap.docs.map((d) => d.id)
          );
        } else if (
          tournamentFormat === "knockout" &&
          match.knockoutMeta?.nextMatchId &&
          match.knockoutMeta.nextMatchSlot
        ) {
          const tbd = { participantIds: [], displayName: "TBD" };
          tx.update(
            leagueRef.collection("matches").doc(match.knockoutMeta.nextMatchId),
            {
              [match.knockoutMeta.nextMatchSlot]: tbd,
              updatedAt: now,
            }
          );
          if (thirdPlaceMatch) {
            tx.update(leagueRef.collection("matches").doc(thirdPlaceMatch.id), {
              [match.knockoutMeta.nextMatchSlot]: tbd,
              updatedAt: now,
            });
          }
        }
        return;
      }

      // action === "edit"
      if (!Array.isArray(body.games) || body.games.length === 0) {
        throw new Error("INVALID_GAMES");
      }

      const isTimeLimit =
        tournamentFormat === "round_robin" &&
        settings.roundRobinMode === "time_limit";
      const maxGames = isTimeLimit ? 1 : getBestOf(settings);
      if (body.games.length < 1 || body.games.length > maxGames) {
        throw new Error("INVALID_GAMES");
      }

      const sanitizedGames: GameScore[] = body.games.map((g, idx) => {
        const rawA = Number(g.sideA);
        const rawB = Number(g.sideB);
        if (
          !Number.isFinite(rawA) ||
          !Number.isFinite(rawB) ||
          rawA < 0 ||
          rawB < 0 ||
          rawA > 99 ||
          rawB > 99
        ) {
          throw new Error("INVALID_GAMES");
        }
        return {
          gameNumber: idx + 1,
          sideA: Math.floor(rawA),
          sideB: Math.floor(rawB),
        };
      });

      const winner = evaluateMatchOutcome(
        sanitizedGames,
        settings,
        tournamentFormat,
        { allowEarlyFinish: true }
      );
      if (!winner) {
        throw new Error(
          tournamentFormat === "knockout" ? "KNOCKOUT_NO_DRAW" : "SCORE_INCOMPLETE"
        );
      }
      if (tournamentFormat === "knockout" && winner === "draw") {
        throw new Error("KNOCKOUT_NO_DRAW");
      }

      const lastGame = sanitizedGames[sanitizedGames.length - 1];

      tx.update(matchRef, {
        status: "completed",
        games: sanitizedGames,
        currentGame: sanitizedGames.length,
        liveScore: { sideA: lastGame.sideA, sideB: lastGame.sideB },
        winner,
        timer: null,
        updatedAt: now,
      });

      if (tournamentFormat === "round_robin") {
        const participants = participantsSnap.docs.map(docToParticipant);
        const updatedMatches = allDocs.map((m) =>
          m.id === matchId
            ? {
                ...m,
                status: "completed" as const,
                games: sanitizedGames,
                winner,
              }
            : m
        );
        writeStandingsInTx(
          tx,
          leagueRef,
          participants,
          updatedMatches,
          standingsSnap.docs.map((d) => d.id)
        );
      } else if (
        tournamentFormat === "knockout" &&
        match.knockoutMeta?.nextMatchId &&
        match.knockoutMeta.nextMatchSlot
      ) {
        const winningSide = winner === "sideA" ? match.sideA : match.sideB;
        const losingSide = winner === "sideA" ? match.sideB : match.sideA;
        tx.update(
          leagueRef.collection("matches").doc(match.knockoutMeta.nextMatchId),
          {
            [match.knockoutMeta.nextMatchSlot]: winningSide,
            updatedAt: now,
          }
        );
        if (thirdPlaceMatch) {
          tx.update(leagueRef.collection("matches").doc(thirdPlaceMatch.id), {
            [match.knockoutMeta.nextMatchSlot]: losingSide,
            updatedAt: now,
          });
        }
      }
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const code = err instanceof Error ? err.message : "";
    if (code === "NOT_FOUND") return apiError("Pertandingan tidak ditemukan.", 404);
    if (code === "NOT_COMPLETED") {
      return apiError("Hanya pertandingan yang sudah selesai yang dapat diubah.", 409);
    }
    if (code === "DOWNSTREAM_ACTIVE") {
      return apiError(
        "Tidak dapat mengubah hasil karena pertandingan babak berikutnya sudah dimulai atau selesai.",
        409
      );
    }
    if (code === "INVALID_GAMES" || code === "SCORE_INCOMPLETE") {
      return apiError("Skor baru tidak memenuhi syarat kemenangan liga.", 400);
    }
    if (code === "KNOCKOUT_NO_DRAW") {
      return apiError("Pertandingan Knockout tidak dapat berakhir seri.", 400);
    }
    return apiError("Gagal memperbarui hasil pertandingan.", 500);
  }
}
