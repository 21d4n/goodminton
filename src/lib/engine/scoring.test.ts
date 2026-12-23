import { describe, it, expect } from "vitest";
import {
  evaluateGameWinner,
  evaluateMatchOutcome,
  isDeuce,
  isGamePoint,
  validateMatchSettings,
} from "./scoring";
import type { MatchSettings } from "@/types/firestore";

const defaultSettings: MatchSettings = {
  gameFormat: "single_game",
  targetScore: 21,
  deuceEnabled: true,
  maxDeuceScore: 30,
  roundRobinMode: "normal",
  timeLimitSeconds: null,
};

describe("validateMatchSettings", () => {
  it("normalizes knockout to normal mode with null timeLimitSeconds", () => {
    const res = validateMatchSettings(
      { ...defaultSettings, roundRobinMode: "time_limit", timeLimitSeconds: 900 },
      "knockout"
    );
    expect(res.roundRobinMode).toBe("normal");
    expect(res.timeLimitSeconds).toBeNull();
  });

  it("locks time_limit round robin to single_game and validates positive timeLimitSeconds", () => {
    const res = validateMatchSettings(
      {
        ...defaultSettings,
        gameFormat: "best_of_3",
        roundRobinMode: "time_limit",
        timeLimitSeconds: 900,
      },
      "round_robin"
    );
    expect(res.gameFormat).toBe("single_game");
    expect(res.timeLimitSeconds).toBe(900);

    expect(() =>
      validateMatchSettings(
        { ...defaultSettings, roundRobinMode: "time_limit", timeLimitSeconds: 0 },
        "round_robin"
      )
    ).toThrow();
  });

  it("rejects maxDeuceScore <= targetScore when deuce is enabled", () => {
    expect(() =>
      validateMatchSettings(
        { ...defaultSettings, targetScore: 21, deuceEnabled: true, maxDeuceScore: 21 },
        "round_robin"
      )
    ).toThrow();
  });
});

describe("evaluateGameWinner & deuce/gamePoint", () => {
  it("declares winner at 21-19 with deuce enabled", () => {
    expect(evaluateGameWinner(21, 19, defaultSettings)).toBe("sideA");
    expect(evaluateGameWinner(18, 21, defaultSettings)).toBe("sideB");
  });

  it("does not declare winner at 21-20 with deuce enabled and detects deuce at 20-20", () => {
    expect(isDeuce(20, 20, defaultSettings)).toBe(true);
    expect(evaluateGameWinner(21, 20, defaultSettings)).toBeNull();
    expect(isGamePoint(21, 20, defaultSettings)).toBe("sideA");
  });

  it("declares winner at 22-20 or cap 30-29 with deuce enabled", () => {
    expect(evaluateGameWinner(22, 20, defaultSettings)).toBe("sideA");
    expect(evaluateGameWinner(29, 29, defaultSettings)).toBeNull();
    expect(evaluateGameWinner(30, 29, defaultSettings)).toBe("sideA");
    expect(evaluateGameWinner(29, 30, defaultSettings)).toBe("sideB");
  });

  it("declares winner immediately at targetScore when deuce is disabled", () => {
    const noDeuce: MatchSettings = { ...defaultSettings, deuceEnabled: false };
    expect(isDeuce(20, 20, noDeuce)).toBe(false);
    expect(evaluateGameWinner(21, 20, noDeuce)).toBe("sideA");
  });
});

describe("evaluateMatchOutcome", () => {
  it("supports draw in round_robin time_limit mode", () => {
    const timeLimit: MatchSettings = {
      ...defaultSettings,
      roundRobinMode: "time_limit",
      timeLimitSeconds: 900,
    };
    expect(
      evaluateMatchOutcome([{ gameNumber: 1, sideA: 15, sideB: 15 }], timeLimit, "round_robin")
    ).toBe("draw");
    expect(
      evaluateMatchOutcome([{ gameNumber: 1, sideA: 16, sideB: 15 }], timeLimit, "round_robin")
    ).toBe("sideA");
  });

  it("determines best_of_3 winner when a side wins 2 games", () => {
    const bo3: MatchSettings = { ...defaultSettings, gameFormat: "best_of_3" };
    expect(
      evaluateMatchOutcome(
        [
          { gameNumber: 1, sideA: 21, sideB: 18 },
          { gameNumber: 2, sideA: 19, sideB: 21 },
        ],
        bo3,
        "round_robin"
      )
    ).toBeNull();
    expect(
      evaluateMatchOutcome(
        [
          { gameNumber: 1, sideA: 21, sideB: 18 },
          { gameNumber: 2, sideA: 19, sideB: 21 },
          { gameNumber: 3, sideA: 21, sideB: 15 },
        ],
        bo3,
        "knockout"
      )
    ).toBe("sideA");
  });
});
