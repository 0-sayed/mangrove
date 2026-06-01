import { describe, expect, it } from "vitest";

import {
  advanceRun,
  applyRunCommand,
  createInitialRun,
  createStartNextWaveCommand,
  getRunControls,
  queueRunCommand,
  restartRun,
  toRunSnapshot
} from "@app/run-controller";
import type { GameRun } from "@app/run-controller";
import type { Command } from "@content/schemas";

const buildProcessorCommand: Command = {
  type: "BuildTower",
  towerId: "request-processor",
  padId: "pad-processor-a"
};

function advanceUntil(run: GameRun, phase: GameRun["game"]["phase"]): GameRun {
  let current = run;

  for (let tick = 0; tick < 1000 && current.game.phase !== phase; tick += 1) {
    current = advanceRun(current, 1);
  }

  return current;
}

describe("run controller", () => {
  it("bootstraps the authored TD level and exposes setup controls", () => {
    const initial = createInitialRun(12345);
    const snapshot = toRunSnapshot(initial);
    const controls = getRunControls(initial.game);

    expect(snapshot).toMatchObject({
      tick: 0,
      phase: "setup",
      meters: { townHealth: 20, buildBudget: 60, pressure: 0 },
      towers: [],
      enemies: []
    });
    expect(controls).toMatchObject({
      phaseLabel: "Build",
      activeWaveLabel: "Awaiting traffic",
      nextWaveId: "wave-normal-flow",
      nextWaveLabel: "Normal Flow",
      canStartNextWave: true,
      isAutoAdvancing: false
    });
  });

  it("reports defeat controls when the service core reaches zero health", () => {
    const initial = createInitialRun(12345);
    const {
      activeWaveId: _activeWaveId,
      activeWaveStartedTick: _activeWaveStartedTick,
      ...game
    } = initial.game;
    void _activeWaveId;
    void _activeWaveStartedTick;
    const controls = getRunControls({
      ...game,
      phase: "defeat" as const,
      meters: { townHealth: 0, buildBudget: 60, pressure: 0 }
    });

    expect(controls).toMatchObject({
      phaseLabel: "Defeat",
      activeWaveLabel: "Core failed",
      canStartNextWave: false,
      isAutoAdvancing: false
    });
  });

  it("creates TD start-wave commands", () => {
    const controls = getRunControls(createInitialRun(12345).game);

    expect(createStartNextWaveCommand(controls)).toEqual({
      type: "StartWave",
      waveId: "wave-normal-flow"
    });
  });

  it("applies queued TD commands to build a tower and start the wave", () => {
    const initial = createInitialRun(12345);
    const started = advanceRun(
      queueRunCommand(
        queueRunCommand(initial, buildProcessorCommand),
        createStartNextWaveCommand(getRunControls(initial.game))
      )
    );
    const snapshot = toRunSnapshot(started);

    expect(snapshot.phase).toBe("wave");
    expect(snapshot.activeWaveId).toBe("wave-normal-flow");
    expect(snapshot.towers).toEqual([
      {
        id: "request-processor@pad-processor-a#0",
        towerId: "request-processor",
        padId: "pad-processor-a",
        cooldownRemainingTicks: 0
      }
    ]);
    expect(snapshot.meters.buildBudget).toBe(30);
  });

  it("restarts the level from the initial authored state", () => {
    const started = applyRunCommand(
      applyRunCommand(createInitialRun(12345), buildProcessorCommand),
      { type: "StartWave", waveId: "wave-normal-flow" }
    );
    const advanced = advanceRun(started, 5);
    const restarted = restartRun(advanced);

    expect(toRunSnapshot(restarted)).toMatchObject({
      tick: 0,
      phase: "setup",
      meters: { townHealth: 20, buildBudget: 60, pressure: 0 },
      towers: [],
      enemies: []
    });
    expect(restarted.pendingCommands).toEqual([]);
    expect(restarted.game.seed).toBe(12345);
  });

  it("reports auto-advance only while an authored wave is running", () => {
    const started = applyRunCommand(createInitialRun(12345), {
      type: "StartWave",
      waveId: "wave-normal-flow"
    });
    const completed = advanceUntil(started, "recap");

    expect(getRunControls(started.game).isAutoAdvancing).toBe(true);
    expect(toRunSnapshot(completed).phase).toBe("recap");
    expect(getRunControls(completed.game)).toMatchObject({
      nextWaveId: "wave-burst-surge",
      nextWaveLabel: "Burst Surge",
      isAutoAdvancing: false
    });
  });
});
