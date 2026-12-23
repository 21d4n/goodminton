import type {
  GameScore,
  MatchSettings,
  MatchWinner,
  TournamentFormat,
} from "@/types/firestore";

export function getBestOf(settings: MatchSettings): number {
  if (
    typeof settings.bestOf === "number" &&
    Number.isFinite(settings.bestOf) &&
    settings.bestOf >= 1
  ) {
    return Math.floor(settings.bestOf);
  }
  return settings.gameFormat === "best_of_3" ? 3 : 1;
}

export function getWinsNeeded(settings: MatchSettings): number {
  return Math.ceil(getBestOf(settings) / 2);
}

export function validateMatchSettings(
  input: MatchSettings,
  tournamentFormat: TournamentFormat
): MatchSettings {
  const targetScore = Math.floor(input.targetScore);
  if (!Number.isFinite(targetScore) || targetScore < 1 || targetScore > 99) {
    throw new Error("Target skor harus antara 1 dan 99.");
  }

  const deuceEnabled = Boolean(input.deuceEnabled);
  let maxDeuceScore = Math.floor(input.maxDeuceScore);
  if (deuceEnabled) {
    if (!Number.isFinite(maxDeuceScore) || maxDeuceScore <= targetScore) {
      throw new Error("Batas maksimal deuce harus lebih besar dari target skor.");
    }
    if (maxDeuceScore > 99) {
      throw new Error("Batas maksimal deuce maksimal 99.");
    }
  } else {
    maxDeuceScore = targetScore;
  }

  const rawBestOf =
    input.bestOf !== undefined
      ? Math.floor(input.bestOf)
      : input.gameFormat === "best_of_3"
        ? 3
        : 1;

  if (
    !Number.isFinite(rawBestOf) ||
    rawBestOf < 1 ||
    rawBestOf > 9 ||
    rawBestOf % 2 === 0
  ) {
    throw new Error("Jumlah round harus angka ganjil antara 1 hingga 9.");
  }

  const normalizedFormat = rawBestOf > 1 ? "best_of_3" : "single_game";

  if (tournamentFormat === "knockout") {
    return {
      gameFormat: normalizedFormat,
      bestOf: rawBestOf,
      targetScore,
      deuceEnabled,
      maxDeuceScore,
      roundRobinMode: "normal",
      timeLimitSeconds: null,
    };
  }

  const roundRobinMode =
    input.roundRobinMode === "time_limit" ? "time_limit" : "normal";
  if (roundRobinMode === "time_limit") {
    const timeLimitSeconds = input.timeLimitSeconds
      ? Math.floor(input.timeLimitSeconds)
      : 0;
    if (timeLimitSeconds <= 0) {
      throw new Error("Durasi time limit harus lebih dari 0 detik.");
    }
    return {
      gameFormat: "single_game",
      bestOf: 1,
      targetScore,
      deuceEnabled,
      maxDeuceScore,
      roundRobinMode,
      timeLimitSeconds,
    };
  }

  return {
    gameFormat: normalizedFormat,
    bestOf: rawBestOf,
    targetScore,
    deuceEnabled,
    maxDeuceScore,
    roundRobinMode: "normal",
    timeLimitSeconds: null,
  };
}

export function evaluateGameWinner(
  scoreA: number,
  scoreB: number,
  settings: MatchSettings
): "sideA" | "sideB" | null {
  if (scoreA === scoreB) return null;

  if (!settings.deuceEnabled) {
    if (scoreA >= settings.targetScore && scoreA > scoreB) return "sideA";
    if (scoreB >= settings.targetScore && scoreB > scoreA) return "sideB";
    return null;
  }

  const maxCap = Math.max(settings.maxDeuceScore, settings.targetScore + 1);
  if (scoreA >= maxCap && scoreA > scoreB) return "sideA";
  if (scoreB >= maxCap && scoreB > scoreA) return "sideB";

  if (scoreA >= settings.targetScore && scoreA - scoreB >= 2) return "sideA";
  if (scoreB >= settings.targetScore && scoreB - scoreA >= 2) return "sideB";

  return null;
}

export function isDeuce(
  scoreA: number,
  scoreB: number,
  settings: MatchSettings
): boolean {
  if (!settings.deuceEnabled) return false;
  const deuceThreshold = settings.targetScore - 1;
  return (
    scoreA === scoreB &&
    scoreA >= deuceThreshold &&
    scoreA < settings.maxDeuceScore
  );
}

export function isGamePoint(
  scoreA: number,
  scoreB: number,
  settings: MatchSettings
): "sideA" | "sideB" | null {
  if (evaluateGameWinner(scoreA, scoreB, settings) !== null) return null;

  const nextA = evaluateGameWinner(scoreA + 1, scoreB, settings) === "sideA";
  const nextB = evaluateGameWinner(scoreA, scoreB + 1, settings) === "sideB";

  if (nextA && !nextB) return "sideA";
  if (nextB && !nextA) return "sideB";
  return null;
}

export function evaluateMatchOutcome(
  games: GameScore[],
  settings: MatchSettings,
  tournamentFormat: TournamentFormat,
  options?: { allowEarlyFinish?: boolean }
): MatchWinner {
  if (games.length === 0) return null;

  if (
    tournamentFormat === "round_robin" &&
    settings.roundRobinMode === "time_limit"
  ) {
    const g = games[0];
    if (g.sideA > g.sideB) return "sideA";
    if (g.sideB > g.sideA) return "sideB";
    return "draw";
  }

  const bestOf = getBestOf(settings);
  const winsNeeded = getWinsNeeded(settings);

  if (options?.allowEarlyFinish) {
    let winsA = 0;
    let winsB = 0;
    let totalA = 0;
    let totalB = 0;
    for (const g of games) {
      totalA += g.sideA;
      totalB += g.sideB;
      const w = evaluateGameWinner(g.sideA, g.sideB, settings);
      if (w === "sideA") winsA += 1;
      else if (w === "sideB") winsB += 1;
    }

    if (winsA > winsB) return "sideA";
    if (winsB > winsA) return "sideB";

    const last = games[games.length - 1];
    if (last.sideA > last.sideB) return "sideA";
    if (last.sideB > last.sideA) return "sideB";

    if (totalA > totalB) return "sideA";
    if (totalB > totalA) return "sideB";

    return tournamentFormat === "knockout" ? null : "draw";
  }

  if (bestOf === 1) {
    const g = games[0];
    return evaluateGameWinner(g.sideA, g.sideB, settings);
  }

  let winsA = 0;
  let winsB = 0;
  for (const g of games) {
    const w = evaluateGameWinner(g.sideA, g.sideB, settings);
    if (w === "sideA") winsA += 1;
    else if (w === "sideB") winsB += 1;
  }

  if (winsA >= winsNeeded) return "sideA";
  if (winsB >= winsNeeded) return "sideB";
  return null;
}
