"use client";

import { useEffect, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
} from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "@/lib/firebase/client";
import { toIsoString, toNullableIsoString } from "@/lib/firebase/serialize";
import { useAuth } from "@/components/AuthProvider";
import type { League, Match, Participant, Standing } from "@/types/firestore";

export function useLeagueData(leagueId: string) {
  const { user, role, guestLeagueId, loading: authLoading, configured, restoreGuestSession } =
    useAuth();

  const [league, setLeague] = useState<League | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attemptedLeagueId, setAttemptedLeagueId] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  // Attempt guest session restore once per leagueId if not signed in yet
  useEffect(() => {
    if (authLoading || !configured) return;
    if (!user && !restoring && attemptedLeagueId !== leagueId) {
      setAttemptedLeagueId(leagueId);
      setRestoring(true);
      restoreGuestSession(leagueId).finally(() => setRestoring(false));
    }
  }, [authLoading, configured, user, restoring, attemptedLeagueId, leagueId, restoreGuestSession]);

  const pendingRestore =
    !authLoading && configured && !user && attemptedLeagueId !== leagueId;

  useEffect(() => {
    if (authLoading || restoring || pendingRestore) return;
    if (!configured) {
      setError("Firebase belum dikonfigurasi.");
      setLoading(false);
      return;
    }
    if (!user) {
      setError("Akses liga memerlukan login Host atau kode undangan Guest.");
      setLoading(false);
      return;
    }
    if (role === "guest" && guestLeagueId && guestLeagueId !== leagueId) {
      setError("Sesi guest Anda tidak berlaku untuk liga ini.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    const db = getFirebaseDb();
    const leagueRef = doc(db, "leagues", leagueId);

    const unsubLeague = onSnapshot(
      leagueRef,
      (snap) => {
        if (!snap.exists()) {
          setError("Liga tidak ditemukan.");
          setLeague(null);
        } else {
          const d = snap.data();
          setLeague({
            id: snap.id,
            hostId: d.hostId,
            name: d.name,
            location: d.location,
            competitionType: d.competitionType,
            doublesFormat: d.doublesFormat ?? null,
            tournamentFormat: d.tournamentFormat,
            legs: typeof d.legs === "number" && d.legs >= 1 ? d.legs : 1,
            status: d.status,
            startDate: toIsoString(d.startDate),
            endDate: toIsoString(d.endDate),
            matchSettings: d.matchSettings,
            invite: d.invite,
            createdAt: toIsoString(d.createdAt),
            updatedAt: toIsoString(d.updatedAt),
          });
          setError(null);
        }
        setLoading(false);
      },
      () => {
        if (!getFirebaseAuth().currentUser) return;
        setError("Tidak memiliki akses ke liga ini.");
        setLoading(false);
      }
    );

    const unsubParticipants = onSnapshot(
      query(collection(leagueRef, "participants"), orderBy("createdAt", "asc")),
      (snap) => {
        setParticipants(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              type: d.type,
              name: d.name,
              members: Array.isArray(d.members) ? d.members : [],
              status: d.status ?? "active",
              createdAt: toIsoString(d.createdAt),
            };
          })
        );
      },
      () => {
        if (!getFirebaseAuth().currentUser) return;
        setError("Gagal memuat daftar peserta.");
      }
    );

    const unsubMatches = onSnapshot(
      query(
        collection(leagueRef, "matches"),
        orderBy("round", "asc"),
        orderBy("matchOrder", "asc")
      ),
      (snap) => {
        setMatches(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              round: d.round ?? 1,
              matchOrder: d.matchOrder ?? 1,
              status: d.status ?? "scheduled",
              sideA: d.sideA ?? { participantIds: [], displayName: "TBD" },
              sideB: d.sideB ?? { participantIds: [], displayName: "TBD" },
              knockoutMeta: d.knockoutMeta ?? null,
              currentGame: d.currentGame ?? 1,
              liveScore: d.liveScore ?? { sideA: 0, sideB: 0 },
              games: Array.isArray(d.games) ? d.games : [],
              timer: d.timer
                ? {
                    state: d.timer.state,
                    startedAt: toNullableIsoString(d.timer.startedAt),
                    elapsedSeconds: d.timer.elapsedSeconds ?? 0,
                  }
                : null,
              winner: d.winner ?? null,
              completedAt: toNullableIsoString(d.completedAt),
              completedBy: d.completedBy ?? null,
              updatedAt: toIsoString(d.updatedAt),
            };
          })
        );
      },
      () => {
        if (!getFirebaseAuth().currentUser) return;
        setError("Gagal memuat jadwal pertandingan.");
      }
    );

    const unsubStandings = onSnapshot(
      collection(leagueRef, "standings"),
      (snap) => {
        setStandings(
          snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: docSnap.id,
              participantId: d.participantId ?? docSnap.id,
              name: d.name ?? "",
              played: d.played ?? 0,
              won: d.won ?? 0,
              lost: d.lost ?? 0,
              drawn: d.drawn ?? 0,
              leaguePoints: d.leaguePoints ?? 0,
              pointsFor: d.pointsFor ?? 0,
              pointsAgainst: d.pointsAgainst ?? 0,
              pointDiff: d.pointDiff ?? 0,
              winRate: d.winRate ?? 0,
              updatedAt: toIsoString(d.updatedAt),
            };
          })
        );
      },
      () => {
        // Non-fatal: UI computes standings from matches
      }
    );

    return () => {
      unsubLeague();
      unsubParticipants();
      unsubMatches();
      unsubStandings();
    };
  }, [authLoading, restoring, pendingRestore, configured, user, role, guestLeagueId, leagueId]);

  const isHost = Boolean(
    role === "host" && user && league && league.hostId === user.uid
  );

  return {
    league,
    participants,
    matches,
    standings,
    isHost,
    loading: authLoading || restoring || pendingRestore || loading,
    error,
  };
}
