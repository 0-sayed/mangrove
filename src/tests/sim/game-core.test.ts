import { describe, expect, it } from "vitest";

import {
  tdContractFixtureEnemyDefs,
  tdContractFixtureLevel,
  tdContractFixtureMap,
  tdContractFixtureTowerDefs,
  requestProcessorDef
} from "@content/td-contract-fixture";
import {
  trafficSurgeEnemyDefs,
  trafficSurgeLevel,
  trafficSurgeMap,
  trafficSurgeTowerDefs
} from "@content/traffic-surge-level";
import type { Command, EnemyDef, LevelConfig, MapDef, TowerDef, WaveDef } from "@content/schemas";
import { validateSimSnapshot } from "@content/schemas";
import { createGame, step, toSnapshot, type GameState } from "@sim/game";
import { pointAtPathProgress } from "@sim/path-geometry";

function createFixtureGame(config: LevelConfig = tdContractFixtureLevel) {
  return createGame(config, 123, {
    towerDefs: tdContractFixtureTowerDefs,
    enemyDefs: tdContractFixtureEnemyDefs,
    map: tdContractFixtureMap
  });
}

function createTrafficSurgeGame() {
  return createGame(trafficSurgeLevel, 12345, {
    towerDefs: trafficSurgeTowerDefs,
    enemyDefs: trafficSurgeEnemyDefs,
    map: trafficSurgeMap
  });
}

function advance(state: GameState, ticks: number): GameState {
  let current = state;

  for (let index = 0; index < ticks; index += 1) {
    current = step(current);
  }

  return current;
}

function advanceUntilPhase(state: GameState, phase: GameState["phase"]): GameState {
  let current = state;
  for (let tick = 0; tick < 1200 && current.phase !== phase; tick += 1) {
    current = step(current);
  }
  return current;
}

function eventTypes(state: GameState): Set<string> {
  return new Set(state.eventLog.events.map((event) => event.type));
}

function createTwoWaveConfig(): LevelConfig {
  const firstWave = tdContractFixtureLevel.waves[0];

  if (!firstWave) {
    throw new Error("Expected TD fixture to include a wave.");
  }

  const followUpWave: WaveDef = {
    ...firstWave,
    id: "wave-follow-up",
    displayName: "Follow Up"
  };

  return {
    ...tdContractFixtureLevel,
    waves: [firstWave, followUpWave]
  };
}

function createDecimalMovementGame() {
  const map: MapDef = {
    ...tdContractFixtureMap,
    paths: tdContractFixtureMap.paths.map((path) => ({ ...path, length: 1 }))
  };
  const enemyDefs: readonly EnemyDef[] = tdContractFixtureEnemyDefs.map((enemy) => ({
    ...enemy,
    speed: 0.1
  }));

  return createGame(tdContractFixtureLevel, 123, {
    towerDefs: tdContractFixtureTowerDefs,
    enemyDefs,
    map
  });
}

describe("TD simulator core", () => {
  it("creates setup state from TD level starting state", () => {
    const state = createFixtureGame();
    const snapshot = toSnapshot(state);

    expect(snapshot).toEqual({
      tick: 0,
      phase: "setup",
      meters: {
        townHealth: 20,
        buildBudget: 60,
        pressure: 0
      },
      towers: [],
      enemies: [],
      workSignals: [],
      alerts: [],
      buildIntent: {},
      selection: {},
      hover: {},
      previews: {
        ranges: [],
        connections: [],
        nextWave: {
          waveId: "wave-normal-flow",
          enemyKinds: ["request-runner"],
          pressure: "low",
          hint: "Basic traffic follows the main road."
        }
      }
    });
    expect(validateSimSnapshot(snapshot).ok).toBe(true);
  });

  it("clones config, map, tower defs, and enemy defs when creating a game", () => {
    const config = {
      ...tdContractFixtureLevel,
      startingState: { ...tdContractFixtureLevel.startingState },
      availableTowerIds: [...tdContractFixtureLevel.availableTowerIds],
      waves: tdContractFixtureLevel.waves.map((wave) => ({
        ...wave,
        preview: { ...wave.preview, enemyKinds: [...wave.preview.enemyKinds] },
        spawns: wave.spawns.map((spawn) => ({ ...spawn }))
      })),
      recapLaws: tdContractFixtureLevel.recapLaws.map((law) => ({ ...law }))
    };
    const map = {
      ...tdContractFixtureMap,
      buildPads: tdContractFixtureMap.buildPads.map((pad) => ({
        ...pad,
        allowedTowerKinds: [...pad.allowedTowerKinds]
      })),
      paths: tdContractFixtureMap.paths.map((path) => ({
        ...path,
        points: path.points.map((point) => ({ ...point }))
      })),
      portals: tdContractFixtureMap.portals.map((portal) => ({ ...portal })),
      cores: tdContractFixtureMap.cores.map((core) => ({ ...core }))
    };
    const towerDefs = tdContractFixtureTowerDefs.map((tower) => ({
      ...tower,
      targets: [...tower.targets],
      combat: { ...tower.combat }
    }));
    const enemyDefs = tdContractFixtureEnemyDefs.map((enemy) => ({
      ...enemy,
      traits: [...enemy.traits]
    }));

    const state = createGame(config, 123, { towerDefs, enemyDefs, map });
    const firstPad = map.buildPads[0];
    const firstTowerDef = towerDefs[0];
    const firstEnemyDef = enemyDefs[0];

    if (!firstPad || !firstTowerDef || !firstEnemyDef) {
      throw new Error("Expected TD fixture clones.");
    }

    config.startingState.buildBudget = 999;
    firstPad.allowedTowerKinds.length = 0;
    firstTowerDef.combat.work = 999;
    firstEnemyDef.traits.push("mutated");

    expect(state.meters.buildBudget).toBe(60);
    expect(state.map?.buildPads[0]?.allowedTowerKinds).toEqual(["processor"]);
    expect(state.towerDefsById["request-processor"]?.combat.work).toBe(1);
    expect(state.enemyDefsById["request-runner"]?.traits).toEqual(["normal-request"]);
  });

  it("returns snapshot objects that cannot mutate simulator state", () => {
    const built = step(createFixtureGame(), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
    ]);
    const snapshot = toSnapshot(built);
    const snapshotTower = snapshot.towers[0];

    if (!snapshotTower) {
      throw new Error("Expected a snapshot tower.");
    }

    snapshotTower.cooldownRemainingTicks = 99;

    expect(built.towers[0]?.cooldownRemainingTicks).toBe(0);
    expect(toSnapshot(built).towers[0]?.cooldownRemainingTicks).toBe(0);
    expect(toSnapshot(built)).not.toBe(built);
  });

  it("advances one fixed tick, records command.received, and clones command history", () => {
    const command: Command = { type: "SetBuildIntent", towerId: "request-processor" };
    const initial = createFixtureGame();
    const next = step(initial, [command]);

    command.towerId = "mutated-after-step";

    expect(next.tick).toBe(1);
    expect(initial.commandHistory).toEqual([]);
    expect(next.commandHistory).toEqual([
      { tick: 0, command: { type: "SetBuildIntent", towerId: "request-processor" } }
    ]);
    expect(next.commandHistory[0]?.command).not.toBe(command);
    expect(next.eventLog.events).toContainEqual({
      tick: 0,
      type: "command.received",
      commandType: "SetBuildIntent"
    });
  });

  it("applies TD build, intent, selection, hover, and clear commands", () => {
    const next = step(createFixtureGame(), [
      { type: "SetBuildIntent", towerId: "request-processor" },
      { type: "SelectEntity", entityId: "pad-processor-a" },
      { type: "SetHover", entityId: "pad-processor-a" },
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "ClearSelection" },
      { type: "ClearHover" },
      { type: "ClearBuildIntent" }
    ]);

    expect(next.meters.buildBudget).toBe(60 - requestProcessorDef.cost);
    expect(next.towers).toEqual([
      {
        id: "request-processor@pad-processor-a#0",
        towerId: "request-processor",
        padId: "pad-processor-a",
        cooldownRemainingTicks: 0
      }
    ]);
    expect(next.buildIntent).toEqual({});
    expect(next.selection).toEqual({});
    expect(next.hover).toEqual({});
    expect(next.eventLog.events).toContainEqual({
      tick: 0,
      type: "tower.built",
      towerId: "request-processor",
      padId: "pad-processor-a"
    });
  });

  it("clears build intent after a successful tower build", () => {
    const next = step(createFixtureGame(), [
      { type: "SetBuildIntent", towerId: "request-processor" },
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
    ]);

    expect(next.buildIntent).toEqual({});
  });

  it("sells selected setup components for a rounded-down 75 percent refund", () => {
    const built = step(createFixtureGame(), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "SelectEntity", entityId: "request-processor@pad-processor-a#0" }
    ]);
    const sold = step(built, [
      { type: "SellTower", towerInstanceId: "request-processor@pad-processor-a#0" }
    ]);

    expect(sold.towers).toEqual([]);
    expect(sold.selection).toEqual({});
    expect(sold.meters.buildBudget).toBe(60 - requestProcessorDef.cost + 22);
    expect(sold.eventLog.events).toContainEqual({
      tick: 1,
      type: "tower.sold",
      towerInstanceId: "request-processor@pad-processor-a#0",
      towerId: "request-processor",
      padId: "pad-processor-a",
      refund: 22
    });
  });

  it("allows selling components during an active wave", () => {
    const started = step(createFixtureGame(), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const afterSellAttempt = step(started, [
      { type: "SellTower", towerInstanceId: "request-processor@pad-processor-a#0" }
    ]);

    expect(started.phase).toBe("wave");
    expect(afterSellAttempt.towers).toEqual([]);
    expect(afterSellAttempt.meters.buildBudget).toBe(started.meters.buildBudget + 22);
    expect(eventTypes(afterSellAttempt).has("tower.sold")).toBe(true);
  });

  it("rejects invalid BuildTower commands without spending budget", () => {
    const unavailableTower = {
      ...requestProcessorDef,
      id: "queue-tower",
      kind: "queue"
    } satisfies TowerDef;
    const withUnavailableTowerDef = createGame(tdContractFixtureLevel, 123, {
      towerDefs: [...tdContractFixtureTowerDefs, unavailableTower],
      enemyDefs: tdContractFixtureEnemyDefs,
      map: tdContractFixtureMap
    });
    const unavailable = step(withUnavailableTowerDef, [
      { type: "BuildTower", towerId: unavailableTower.id, padId: "pad-queue-a" }
    ]);
    const invalidPadKind = step(createFixtureGame(), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-queue-a" }
    ]);
    const occupiedPad = step(createFixtureGame(), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
    ]);
    const lowBudgetConfig: LevelConfig = {
      ...tdContractFixtureLevel,
      startingState: {
        ...tdContractFixtureLevel.startingState,
        buildBudget: requestProcessorDef.cost - 1
      }
    };
    const insufficientBudget = step(createFixtureGame(lowBudgetConfig), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
    ]);

    expect(unavailable.towers).toEqual([]);
    expect(unavailable.meters.buildBudget).toBe(60);
    expect(invalidPadKind.towers).toEqual([]);
    expect(invalidPadKind.meters.buildBudget).toBe(60);
    expect(occupiedPad.towers).toHaveLength(1);
    expect(occupiedPad.meters.buildBudget).toBe(60 - requestProcessorDef.cost);
    expect(insufficientBudget.towers).toEqual([]);
    expect(insufficientBudget.meters.buildBudget).toBe(requestProcessorDef.cost - 1);
    expect([
      ...unavailable.eventLog.events,
      ...invalidPadKind.eventLog.events,
      ...insufficientBudget.eventLog.events
    ]).not.toContainEqual(expect.objectContaining({ type: "tower.built" }));
  });

  it("allows building towers during recap between waves", () => {
    const twoWaveConfig = createTwoWaveConfig();
    const started = step(createFixtureGame(twoWaveConfig), [
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const recap = advance(started, 52);
    const built = step(recap, [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
    ]);

    expect(recap.phase).toBe("recap");
    expect(built.towers).toHaveLength(1);
    expect(built.meters.buildBudget).toBe(recap.meters.buildBudget - requestProcessorDef.cost);
    expect(built.eventLog.events).toContainEqual({
      tick: recap.tick,
      type: "tower.built",
      towerId: "request-processor",
      padId: "pad-processor-a"
    });
  });

  it("emits post-wave recap metrics for the completed wave", () => {
    const initial = createTrafficSurgeGame();
    const built = step(initial, [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
    ]);
    const started = step(built, [{ type: "StartWave", waveId: "wave-normal-flow" }]);
    const recap = advance(started, 140);
    const snapshot = toSnapshot(recap);

    expect(snapshot.phase).toBe("recap");
    expect(snapshot.recap).toEqual({
      waveId: "wave-normal-flow",
      enemiesResolved: 6,
      leaks: 0,
      healthDelta: 0,
      budgetDelta: 27,
      lawText: "Throughput is capacity placed close to demand, not a label on a diagram."
    });
  });

  it("keeps schema-valid waves playable when a completed wave has no recap law", () => {
    const config = {
      ...createTwoWaveConfig(),
      recapLaws: []
    };
    const started = step(createFixtureGame(config), [
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const recap = advance(started, 52);

    expect(recap.phase).toBe("recap");
    expect(toSnapshot(recap).recap).toEqual(
      expect.objectContaining({
        waveId: "wave-normal-flow",
        lawText: "Wave recap unavailable."
      })
    );
  });

  it("keeps post-wave recap counts after the bounded event log evicts wave events", () => {
    const started = step(createTrafficSurgeGame(), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const noisyNearEndState = {
      ...started,
      tick: 1000,
      enemies: [],
      meters: { townHealth: 18, buildBudget: 42, pressure: 0 },
      eventLog: {
        limit: 200,
        events: Array.from({ length: 200 }, (_, index) => ({
          tick: index,
          type: "selection.changed",
          entityId: `pad-noise-${String(index)}`
        }))
      },
      activeWaveResolvedCount: 6,
      activeWaveLeakCount: 2
    } as GameState & {
      readonly activeWaveResolvedCount: number;
      readonly activeWaveLeakCount: number;
    };

    const recap = step(noisyNearEndState);

    expect(toSnapshot(recap).recap).toEqual(
      expect.objectContaining({
        waveId: "wave-normal-flow",
        enemiesResolved: 6,
        leaks: 2,
        healthDelta: -2,
        budgetDelta: 27
      })
    );
  });

  it("allows building towers during active waves", () => {
    const started = step(createFixtureGame(), [{ type: "StartWave", waveId: "wave-normal-flow" }]);
    const built = step(started, [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
    ]);

    expect(started.phase).toBe("wave");
    expect(built.towers).toHaveLength(1);
    expect(built.meters.buildBudget).toBe(started.meters.buildBudget - requestProcessorDef.cost);
    expect(built.eventLog.events).toContainEqual({
      tick: started.tick,
      type: "tower.built",
      towerId: "request-processor",
      padId: "pad-processor-a"
    });
  });

  it("credits wave budget rewards when waves complete", () => {
    const twoWaveConfig = createTwoWaveConfig();
    const rewardedWave = twoWaveConfig.waves[0];

    if (!rewardedWave) {
      throw new Error("Expected two-wave fixture to include a rewarded wave.");
    }

    const started = step(createFixtureGame(twoWaveConfig), [
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const recap = advance(started, 52);

    expect(recap.phase).toBe("recap");
    expect(recap.meters.buildBudget).toBe(
      tdContractFixtureLevel.startingState.buildBudget + rewardedWave.budgetReward
    );
  });

  it("spawns enemies from the active wave schedule with deterministic ids", () => {
    const started = step(createFixtureGame(), [{ type: "StartWave", waveId: "wave-normal-flow" }]);
    const beforeSecondSpawn = advance(started, 19);
    const afterSecondSpawn = step(beforeSecondSpawn);

    expect(started.enemies).toEqual([
      {
        id: "enemy:wave-normal-flow:0:0",
        enemyId: "request-runner",
        pathId: "road-main",
        progress: 1 / 12,
        health: 3,
        status: "active"
      }
    ]);
    expect(beforeSecondSpawn.enemies).toHaveLength(0);
    expect(afterSecondSpawn.enemies.map((enemy) => enemy.id)).toEqual([
      "enemy:wave-normal-flow:0:1"
    ]);
    expect(started.eventLog.events).toContainEqual({
      tick: 0,
      type: "enemy.spawned",
      enemyInstanceId: "enemy:wave-normal-flow:0:0",
      enemyId: "request-runner",
      waveId: "wave-normal-flow",
      pathId: "road-main"
    });
  });

  it("moves active enemies by speed over path length each tick", () => {
    const spawned = step(createFixtureGame(), [{ type: "StartWave", waveId: "wave-normal-flow" }]);
    const moved = step(spawned);

    expect(spawned.enemies[0]?.progress).toBeCloseTo(1 / 12, 6);
    expect(moved.enemies[0]?.progress).toBeCloseTo(2 / 12, 6);
  });

  it("processor components spend capacity on active requests in range", () => {
    const started = step(createFixtureGame(), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const fired = advance(started, 2);

    expect(fired.enemies[0]).toMatchObject({
      id: "enemy:wave-normal-flow:0:0",
      health: 2,
      status: "active"
    });
    expect(fired.towers[0]?.cooldownRemainingTicks).toBe(requestProcessorDef.combat.cooldownTicks);
    expect(fired.workSignals).toEqual([
      {
        id: "work-signal:2:request-processor@pad-processor-a#0:enemy:wave-normal-flow:0:0",
        towerInstanceId: "request-processor@pad-processor-a#0",
        enemyInstanceId: "enemy:wave-normal-flow:0:0",
        progress: 1
      }
    ]);
    expect(fired.eventLog.events).toContainEqual({
      tick: 2,
      type: "request.processed",
      towerInstanceId: "request-processor@pad-processor-a#0",
      towerId: "request-processor",
      enemyInstanceId: "enemy:wave-normal-flow:0:0",
      enemyId: "request-runner",
      pathId: "road-main",
      progress: expect.any(Number),
      work: 1,
      workSignalId: "work-signal:2:request-processor@pad-processor-a#0:enemy:wave-normal-flow:0:0"
    });
  });

  it("clears transient processor output on the tick after work starts", () => {
    const started = step(createFixtureGame(), [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const fired = advance(started, 2);
    const next = step(fired);

    expect(fired.workSignals).toHaveLength(1);
    expect(next.workSignals).toEqual([]);
    expect(toSnapshot(next).workSignals).toEqual([]);
  });

  it("resolves enemies, credits enemy rewards, and prevents resolved enemies from leaking", () => {
    const enemyDefs: readonly EnemyDef[] = tdContractFixtureEnemyDefs.map((enemy) => ({
      ...enemy,
      maxHealth: 1
    }));
    const started = step(
      createGame(tdContractFixtureLevel, 123, {
        towerDefs: tdContractFixtureTowerDefs,
        enemyDefs,
        map: tdContractFixtureMap
      }),
      [
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
        { type: "StartWave", waveId: "wave-normal-flow" }
      ]
    );
    const resolved = advance(started, 2);

    expect(resolved.enemies).toEqual([]);
    expect(resolved.meters.buildBudget).toBe(60 - requestProcessorDef.cost + 2);
    expect(resolved.meters.townHealth).toBe(20);
    expect(resolved.eventLog.events).toContainEqual({
      tick: 2,
      type: "enemy.resolved",
      enemyInstanceId: "enemy:wave-normal-flow:0:0",
      enemyId: "request-runner",
      waveId: "wave-normal-flow",
      pathId: "road-main",
      reward: 2
    });
  });

  it("request queues require a connected processor before buffering requests", () => {
    const started = step(
      createGame(trafficSurgeLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "StartWave", waveId: "wave-normal-flow" }
      ]
    );
    const advanced = advance(started, 40);
    const snapshot = toSnapshot(advanced);

    expect(eventTypes(advanced).has("request.queued")).toBe(false);
    expect(advanced.enemies.some((enemy) => enemy.queuedByTowerInstanceId)).toBe(false);
    expect(snapshot.previews.connections).toContainEqual({
      sourceId: "request-queue@pad-queue-a#0",
      targetIds: ["road-main", "road-relief"],
      kind: "no-consumer"
    });
    expect(snapshot.alerts).toContain("no-consumer:request-queue@pad-queue-a#0");
  });

  it("connected request queues hand buffered requests to processors", () => {
    const connectedTowerDefs: readonly TowerDef[] = trafficSurgeTowerDefs.map((towerDef) =>
      towerDef.id === "request-processor"
        ? { ...towerDef, combat: { ...towerDef.combat, work: 1 } }
        : towerDef
    );
    const started = step(
      createGame(trafficSurgeLevel, 123, {
        towerDefs: connectedTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "StartWave", waveId: "wave-normal-flow" }
      ]
    );
    let beforeQueue = started;
    let queued = step(beforeQueue);
    for (let tick = 0; tick < 80 && !eventTypes(queued).has("request.queued"); tick += 1) {
      beforeQueue = queued;
      queued = step(beforeQueue);
    }
    const queuedEvent = queued.eventLog.events.find(
      (event) =>
        event.type === "request.queued" && event.enemyInstanceId === "enemy:wave-normal-flow:0:0"
    );

    expect(eventTypes(queued).has("request.queued")).toBe(true);
    expect(queuedEvent).toMatchObject({
      tick: queued.tick - 1,
      type: "request.queued",
      towerInstanceId: "request-queue@pad-queue-a#1",
      enemyInstanceId: "enemy:wave-normal-flow:0:0",
      capacity: 3,
      progress: beforeQueue.enemies[0]?.progress
    });
    expect(queued.eventLog.events).toContainEqual(
      expect.objectContaining({
        tick: queued.tick - 1,
        type: "request.queued",
        towerInstanceId: "request-queue@pad-queue-a#1",
        enemyInstanceId: "enemy:wave-normal-flow:0:0",
        capacity: 3
      })
    );

    let consumed = queued.eventLog.events.some(
      (event) =>
        event.type === "request.processed" &&
        event.sourceQueueTowerInstanceId === "request-queue@pad-queue-a#1"
    )
      ? queued
      : step(queued);
    for (
      let tick = 0;
      tick < 40 &&
      !consumed.eventLog.events.some(
        (event) =>
          event.type === "request.processed" &&
          event.sourceQueueTowerInstanceId === "request-queue@pad-queue-a#1"
      );
      tick += 1
    ) {
      consumed = step(consumed);
    }

    expect(consumed.enemies[0]?.health).toBeLessThan(3);
    expect(consumed.enemies[0]).toMatchObject({
      id: "enemy:wave-normal-flow:0:0",
      pathId: "road-main"
    });
    expect(consumed.enemies[0]?.queuedByTowerInstanceId).toBeUndefined();
    expect(consumed.enemies[0]?.progress).toBeGreaterThan(
      typeof queuedEvent?.progress === "number" ? queuedEvent.progress : 0
    );
  });

  it("request queues ingest all eligible requests immediately up to capacity", () => {
    const instantQueueLevel: LevelConfig = {
      ...trafficSurgeLevel,
      waves: [
        {
          id: "wave-instant-queue",
          displayName: "Instant Queue",
          preview: {
            enemyKinds: ["request-runner"],
            pressure: "medium",
            hint: "Queue intake should be limited by slots, not cooldown."
          },
          spawns: [
            { tick: 0, enemyId: "request-runner", pathId: "road-main", count: 1, intervalTicks: 1 },
            { tick: 0, enemyId: "request-runner", pathId: "road-main", count: 1, intervalTicks: 1 },
            { tick: 0, enemyId: "request-runner", pathId: "road-main", count: 1, intervalTicks: 1 }
          ],
          budgetReward: 0
        }
      ]
    };
    const queueFirstTowerDefs: readonly TowerDef[] = trafficSurgeTowerDefs.map((towerDef) =>
      towerDef.id === "request-queue"
        ? { ...towerDef, range: 99, combat: { ...towerDef.combat, cooldownTicks: 30 } }
        : towerDef.id === "request-processor"
          ? { ...towerDef, range: 99 }
          : towerDef
    );
    const queued = step(
      createGame(instantQueueLevel, 123, {
        towerDefs: queueFirstTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
        { type: "StartWave", waveId: "wave-instant-queue" }
      ]
    );
    const queuedEvents = queued.eventLog.events.filter((event) => event.type === "request.queued");

    expect(queuedEvents).toHaveLength(3);
    expect(queued.enemies.filter((enemy) => enemy.queuedByTowerInstanceId)).toHaveLength(2);
    expect(
      queued.towers.find((tower) => tower.id === "request-queue@pad-queue-a#0")
        ?.cooldownRemainingTicks
    ).toBe(0);
  });

  it("request queues do not buffer requests for incompatible connected processors", () => {
    const incompatibleProcessorTowerDefs: readonly TowerDef[] = trafficSurgeTowerDefs.map(
      (towerDef) =>
        towerDef.id === "request-queue"
          ? { ...towerDef, range: 99 }
          : towerDef.id === "request-processor"
            ? { ...towerDef, range: 99, targets: ["heavy"] }
            : towerDef
    );
    const started = step(
      createGame(trafficSurgeLevel, 123, {
        towerDefs: incompatibleProcessorTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
        { type: "StartWave", waveId: "wave-normal-flow" }
      ]
    );
    const advanced = advance(started, 2);

    expect(advanced.eventLog.events).not.toContainEqual(
      expect.objectContaining({ type: "request.queued" })
    );
    expect(advanced.enemies.some((enemy) => enemy.queuedByTowerInstanceId)).toBe(false);
  });

  it("lets queues ingest before processors work when the processor was built first", () => {
    const started = step(
      createGame(trafficSurgeLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "StartWave", waveId: "wave-normal-flow" }
      ]
    );
    const advanced = advance(started, 40);
    const queuedEvent = advanced.eventLog.events.find((event) => event.type === "request.queued");
    const pulledEvent = advanced.eventLog.events.find(
      (event) =>
        event.type === "request.processed" &&
        event.sourceQueueTowerInstanceId === "request-queue@pad-queue-a#1"
    );

    expect(queuedEvent).toMatchObject({
      type: "request.queued",
      towerInstanceId: "request-queue@pad-queue-a#1",
      pathId: "road-main",
      progress: expect.any(Number)
    });
    expect(pulledEvent).toMatchObject({
      type: "request.processed",
      sourceQueueTowerInstanceId: "request-queue@pad-queue-a#1"
    });
  });

  it("queues same-tick traffic before older processors can resolve it live", () => {
    const immediateWaveLevel: LevelConfig = {
      ...trafficSurgeLevel,
      waves: [
        {
          id: "wave-immediate",
          displayName: "Immediate",
          preview: {
            enemyKinds: ["request-runner"],
            pressure: "low",
            hint: "Queue intake should precede processor work."
          },
          spawns: [
            { tick: 0, enemyId: "request-runner", pathId: "road-main", count: 1, intervalTicks: 1 }
          ],
          budgetReward: 0
        }
      ]
    };
    const fullRangeTowerDefs: readonly TowerDef[] = trafficSurgeTowerDefs.map((towerDef) =>
      towerDef.id === "request-queue" || towerDef.id === "request-processor"
        ? { ...towerDef, range: 99 }
        : towerDef
    );
    const advanced = step(
      createGame(immediateWaveLevel, 123, {
        towerDefs: fullRangeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "StartWave", waveId: "wave-immediate" }
      ]
    );
    const queueEventIndex = advanced.eventLog.events.findIndex(
      (event) => event.type === "request.queued"
    );
    const processEventIndex = advanced.eventLog.events.findIndex(
      (event) =>
        event.type === "request.processed" &&
        event.sourceQueueTowerInstanceId === "request-queue@pad-queue-a#1"
    );

    expect(queueEventIndex).toBeGreaterThanOrEqual(0);
    expect(processEventIndex).toBeGreaterThan(queueEventIndex);
  });

  it("releases queued requests inside the pulling processor coverage", () => {
    const started = step(
      createGame(trafficSurgeLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "BuildTower", towerId: "request-processor", padId: "pad-service-core-a" },
        { type: "StartWave", waveId: "wave-normal-flow" }
      ]
    );
    const advanced = advance(started, 80);
    const queuedEvent = advanced.eventLog.events.find((event) => event.type === "request.queued");
    const pulledEvent = advanced.eventLog.events.find(
      (event) =>
        event.type === "request.processed" &&
        event.sourceQueueTowerInstanceId === "request-queue@pad-queue-a#0"
    );

    if (queuedEvent?.type !== "request.queued" || pulledEvent?.type !== "request.processed") {
      throw new Error("Expected queue capture and processor pull events.");
    }

    if (typeof queuedEvent.progress !== "number" || typeof pulledEvent.progress !== "number") {
      throw new Error("Expected queue capture and processor pull progress.");
    }

    const roadMain = trafficSurgeMap.paths.find((path) => path.id === pulledEvent.pathId);
    const processorPad = trafficSurgeMap.buildPads.find((pad) => pad.id === "pad-service-core-a");
    const processorDef = trafficSurgeTowerDefs.find(
      (towerDef) => towerDef.id === "request-processor"
    );

    if (!roadMain || !processorPad || !processorDef) {
      throw new Error("Expected traffic surge processor release fixtures.");
    }

    const releasePoint = pointAtPathProgress(roadMain, pulledEvent.progress);

    expect(pulledEvent.progress).toBeGreaterThan(queuedEvent.progress + 0.2);
    expect(
      Math.hypot(releasePoint.x - processorPad.x, releasePoint.y - processorPad.y)
    ).toBeLessThanOrEqual(processorDef.range);
  });

  it("prioritizes imminent live leaks before draining queued backlog", () => {
    const priorityLevel: LevelConfig = {
      ...trafficSurgeLevel,
      waves: [
        {
          id: "wave-priority",
          displayName: "Priority",
          preview: {
            enemyKinds: ["request-runner"],
            pressure: "high",
            hint: "Critical live traffic should beat queued backlog."
          },
          spawns: [],
          budgetReward: 0
        }
      ]
    };
    const started = step(
      createGame(priorityLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "BuildTower", towerId: "request-processor", padId: "pad-service-core-a" },
        { type: "StartWave", waveId: "wave-priority" }
      ]
    );
    const contested: GameState = {
      ...started,
      enemies: [
        {
          id: "queued-request",
          enemyId: "request-runner",
          pathId: "road-main",
          progress: 0.2,
          health: 3,
          status: "active",
          queuedByTowerInstanceId: "request-queue@pad-queue-a#0",
          queuedAtTick: 0
        },
        {
          id: "critical-live-request",
          enemyId: "request-runner",
          pathId: "road-main",
          progress: 0.86,
          health: 3,
          status: "active"
        }
      ]
    };
    const processed = step(contested);
    const processEvent = processed.eventLog.events.find(
      (event) => event.type === "request.processed" && event.tick === contested.tick
    );

    expect(processEvent).toMatchObject({
      type: "request.processed",
      enemyInstanceId: "critical-live-request"
    });
    expect(processEvent).not.toHaveProperty("sourceQueueTowerInstanceId");
    expect(processed.enemies.find((enemy) => enemy.id === "critical-live-request")).toBeUndefined();
    expect(processed.enemies.find((enemy) => enemy.id === "queued-request")).toMatchObject({
      queuedByTowerInstanceId: "request-queue@pad-queue-a#0",
      health: 3
    });
  });

  it("reports queue overload when queued requests reach queue capacity", () => {
    const rapidBurstLevel: LevelConfig = {
      ...trafficSurgeLevel,
      waves: [
        {
          id: "wave-rapid-burst",
          displayName: "Rapid Burst",
          preview: {
            enemyKinds: ["burst-swarm"],
            pressure: "medium",
            hint: "Burst traffic tests queue capacity."
          },
          spawns: [
            { tick: 0, enemyId: "burst-swarm", pathId: "road-main", count: 4, intervalTicks: 1 }
          ],
          budgetReward: 0
        }
      ]
    };
    const fastQueueTowerDefs: readonly TowerDef[] = trafficSurgeTowerDefs.map((towerDef) =>
      towerDef.id === "request-queue"
        ? { ...towerDef, range: 99, combat: { ...towerDef.combat, cooldownTicks: 1 } }
        : towerDef.id === "request-processor"
          ? { ...towerDef, combat: { ...towerDef.combat, work: 0, cooldownTicks: 99 } }
          : towerDef
    );
    const started = step(
      createGame(rapidBurstLevel, 123, {
        towerDefs: fastQueueTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "StartWave", waveId: "wave-rapid-burst" }
      ]
    );
    const overloaded = advance(started, 2);
    const snapshot = toSnapshot(overloaded);

    expect(overloaded.enemies.filter((enemy) => enemy.queuedByTowerInstanceId)).toHaveLength(3);
    expect(snapshot.previews.connections).toContainEqual({
      sourceId: "request-queue@pad-queue-a#1",
      targetIds: ["road-main", "road-relief"],
      kind: "overload-warning"
    });
    expect(snapshot.alerts).toContain("overload:request-queue@pad-queue-a#1");
  });

  it("releases queued requests when their queue is sold", () => {
    const built = step(
      createGame(trafficSurgeLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
      ]
    );
    const queued: GameState = {
      ...built,
      enemies: [
        {
          id: "queued-request",
          enemyId: "request-runner",
          pathId: "road-main",
          progress: 0.25,
          health: 3,
          status: "active",
          queuedByTowerInstanceId: "request-queue@pad-queue-a#0",
          queuedAtTick: 3
        }
      ]
    };
    const sold = step(queued, [
      { type: "SellTower", towerInstanceId: "request-queue@pad-queue-a#0" }
    ]);

    expect(sold.towers.map((tower) => tower.id)).toEqual(["request-processor@pad-processor-a#1"]);
    expect(sold.enemies).toContainEqual({
      id: "queued-request",
      enemyId: "request-runner",
      pathId: "road-main",
      progress: 0.25,
      health: 3,
      status: "active"
    });
  });

  it("releases queued requests when their last compatible processor is sold", () => {
    const built = step(
      createGame(trafficSurgeLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
      ]
    );
    const queued: GameState = {
      ...built,
      enemies: [
        {
          id: "queued-request",
          enemyId: "request-runner",
          pathId: "road-main",
          progress: 0.25,
          health: 3,
          status: "active",
          queuedByTowerInstanceId: "request-queue@pad-queue-a#0",
          queuedAtTick: 3
        }
      ]
    };
    const sold = step(queued, [
      { type: "SellTower", towerInstanceId: "request-processor@pad-processor-a#1" }
    ]);

    expect(sold.towers.map((tower) => tower.id)).toEqual(["request-queue@pad-queue-a#0"]);
    expect(sold.enemies).toContainEqual({
      id: "queued-request",
      enemyId: "request-runner",
      pathId: "road-main",
      progress: 0.25,
      health: 3,
      status: "active"
    });
  });

  it("load balancer gates route new enemies toward healthier downstream coverage", () => {
    const hotShardWave = trafficSurgeLevel.waves.find((wave) => wave.id === "wave-hot-shard");

    if (!hotShardWave) {
      throw new Error("Expected traffic surge fixture to include wave-hot-shard.");
    }

    const routingMap: MapDef = {
      ...trafficSurgeMap,
      buildPads: [
        ...trafficSurgeMap.buildPads,
        { id: "pad-processor-relief", x: 9, y: 8, allowedTowerKinds: ["processor"] }
      ]
    };
    const routingLevel: LevelConfig = {
      ...trafficSurgeLevel,
      startingState: { ...trafficSurgeLevel.startingState, buildBudget: 120 },
      waves: [hotShardWave]
    };
    const routed = step(
      createGame(routingLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: routingMap
      }),
      [
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-relief" },
        { type: "BuildTower", towerId: "load-balancer-gate", padId: "pad-load-balancer-a" },
        { type: "StartWave", waveId: "wave-hot-shard" }
      ]
    );

    expect(routed.enemies[0]).toMatchObject({
      id: "enemy:wave-hot-shard:0:0",
      enemyId: "heavy-payload",
      pathId: "road-relief"
    });
    expect(routed.eventLog.events).toContainEqual({
      tick: 0,
      type: "enemy.routed",
      towerInstanceId: "load-balancer-gate@pad-load-balancer-a#1",
      enemyInstanceId: "enemy:wave-hot-shard:0:0",
      enemyId: "heavy-payload",
      waveId: "wave-hot-shard",
      fromPathId: "road-main",
      toPathId: "road-relief",
      reason: "healthier-coverage"
    });
    expect(toSnapshot(routed).previews.connections).toContainEqual({
      sourceId: "load-balancer-gate@pad-load-balancer-a#1",
      targetIds: ["road-main", "road-relief"],
      kind: "route-influence"
    });
  });

  it("load balancer routing scores later same-tick spawns against earlier same-tick enemies", () => {
    const routingMap: MapDef = {
      ...trafficSurgeMap,
      buildPads: [
        ...trafficSurgeMap.buildPads,
        { id: "pad-processor-relief", x: 9, y: 8, allowedTowerKinds: ["processor"] }
      ]
    };
    const sameTickWave: WaveDef = {
      id: "wave-same-tick-routing",
      displayName: "Same Tick Routing",
      preview: {
        enemyKinds: ["heavy-payload"],
        pressure: "high",
        hint: "A burst tests same-tick route pressure."
      },
      spawns: Array.from({ length: 10 }, () => ({
        tick: 0,
        enemyId: "heavy-payload",
        pathId: "road-main",
        count: 1,
        intervalTicks: 1
      })),
      budgetReward: 0
    };
    const routingLevel: LevelConfig = {
      ...trafficSurgeLevel,
      startingState: { ...trafficSurgeLevel.startingState, buildBudget: 120 },
      waves: [sameTickWave]
    };
    const routed = step(
      createGame(routingLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: routingMap
      }),
      [
        { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-relief" },
        { type: "BuildTower", towerId: "load-balancer-gate", padId: "pad-load-balancer-a" },
        { type: "StartWave", waveId: "wave-same-tick-routing" }
      ]
    );

    expect(routed.enemies.map((enemy) => enemy.pathId)).toEqual([
      "road-relief",
      "road-relief",
      "road-relief",
      "road-relief",
      "road-relief",
      "road-relief",
      "road-relief",
      "road-relief",
      "road-relief",
      "road-relief"
    ]);
  });

  it("load balancer routing keeps authored relief path when route coverage scores tie", () => {
    const tieWave: WaveDef = {
      id: "wave-tie-routing",
      displayName: "Tie Routing",
      preview: {
        enemyKinds: ["heavy-payload"],
        pressure: "low",
        hint: "Equal coverage should keep authored routing."
      },
      spawns: [
        { tick: 0, enemyId: "heavy-payload", pathId: "road-relief", count: 1, intervalTicks: 1 }
      ],
      budgetReward: 0
    };
    const tieLevel: LevelConfig = {
      ...trafficSurgeLevel,
      waves: [tieWave]
    };
    const tied = step(
      createGame(tieLevel, 123, {
        towerDefs: trafficSurgeTowerDefs,
        enemyDefs: trafficSurgeEnemyDefs,
        map: trafficSurgeMap
      }),
      [
        { type: "BuildTower", towerId: "load-balancer-gate", padId: "pad-load-balancer-a" },
        { type: "StartWave", waveId: "wave-tie-routing" }
      ]
    );

    expect(tied.enemies[0]).toMatchObject({
      id: "enemy:wave-tie-routing:0:0",
      enemyId: "heavy-payload",
      pathId: "road-relief"
    });
    expect(tied.eventLog.events).not.toContainEqual(
      expect.objectContaining({ type: "enemy.routed" })
    );
  });

  it("leaks enemies at path end and applies town health work", () => {
    const started = step(createFixtureGame(), [{ type: "StartWave", waveId: "wave-normal-flow" }]);
    const afterLeak = advance(started, 12);

    expect(afterLeak.enemies).not.toContainEqual(
      expect.objectContaining({ id: "enemy:wave-normal-flow:0:0" })
    );
    expect(afterLeak.meters.townHealth).toBe(19);
    expect(afterLeak.eventLog.events).toContainEqual({
      tick: 11,
      type: "enemy.leaked",
      enemyInstanceId: "enemy:wave-normal-flow:0:0",
      enemyId: "request-runner",
      waveId: "wave-normal-flow",
      pathId: "road-main",
      leakDamage: 1
    });
  });

  it("defeats the run when leaked traffic drops town health to zero", () => {
    const fragileLevel: LevelConfig = {
      ...tdContractFixtureLevel,
      startingState: {
        ...tdContractFixtureLevel.startingState,
        townHealth: 1
      }
    };
    const started = step(createFixtureGame(fragileLevel), [
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const defeated = advance(started, 12);

    expect(defeated.phase).toBe("defeat");
    expect(defeated.activeWaveId).toBeUndefined();
    expect(defeated.activeWaveStartedTick).toBeUndefined();
    expect(defeated.activeWaveStartedMeters).toBeUndefined();
    expect(defeated.activeWaveResolvedCount).toBeUndefined();
    expect(defeated.activeWaveLeakCount).toBeUndefined();
    expect(defeated.meters.townHealth).toBe(0);
    expect(defeated.meters.pressure).toBe(0);
    expect(toSnapshot(defeated).phase).toBe("defeat");
    expect(validateSimSnapshot(toSnapshot(defeated)).ok).toBe(true);
  });

  it("leaks enemies on schedule when decimal movement lands on the path end", () => {
    const started = step(createDecimalMovementGame(), [
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    const afterLeak = advance(started, 10);

    expect(afterLeak.enemies).not.toContainEqual(
      expect.objectContaining({ id: "enemy:wave-normal-flow:0:0" })
    );
    expect(afterLeak.meters.townHealth).toBe(19);
    expect(afterLeak.eventLog.events).toContainEqual(
      expect.objectContaining({
        tick: 9,
        type: "enemy.leaked",
        enemyInstanceId: "enemy:wave-normal-flow:0:0"
      })
    );
  });

  it("derives pressure from active enemies and near leaks", () => {
    const started = step(createFixtureGame(), [{ type: "StartWave", waveId: "wave-normal-flow" }]);
    const active = advance(started, 2);
    const nearLeak = advance(started, 8);

    expect(active.meters.pressure).toBe(1);
    expect(nearLeak.meters.pressure).toBe(3);
    expect(toSnapshot(nearLeak).meters.pressure).toBe(3);
  });

  it("resets pressure when the wave has no active enemies", () => {
    const started = step(createFixtureGame(), [{ type: "StartWave", waveId: "wave-normal-flow" }]);
    const completed = advance(started, 52);

    expect(completed.phase).toBe("complete");
    expect(completed.meters.pressure).toBe(0);
  });

  it("keeps the final completed wave recap visible on the complete snapshot", () => {
    let game = createTrafficSurgeGame();
    game = step(game, [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    game = advanceUntilPhase(game, "recap");
    game = step(game, [
      { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
      { type: "StartWave", waveId: "wave-burst-surge" }
    ]);
    game = advanceUntilPhase(game, "recap");
    game = step(game, [
      { type: "BuildTower", towerId: "load-balancer-gate", padId: "pad-load-balancer-a" },
      { type: "StartWave", waveId: "wave-hot-shard" }
    ]);
    game = advanceUntilPhase(game, "complete");

    const snapshot = toSnapshot(game);

    expect(snapshot.phase).toBe("complete");
    expect(snapshot.recap?.waveId).toBe("wave-hot-shard");
    expect(snapshot.recap?.lawText).toBe(
      "Load balancing helps only when the destination has enough healthy capacity."
    );
  });

  it("exposes range previews for the current build intent", () => {
    const state = step(createFixtureGame(), [
      { type: "SetBuildIntent", towerId: "request-processor" }
    ]);

    expect(toSnapshot(state).previews.ranges).toEqual([
      { towerId: "request-processor", padId: "pad-processor-a", radius: requestProcessorDef.range }
    ]);
  });

  it("keeps the placed tower range visible after building from a selected pad", () => {
    const state = step(createFixtureGame(), [
      { type: "SelectEntity", entityId: "pad-processor-a" },
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" }
    ]);

    expect(toSnapshot(state).previews.ranges).toEqual([
      { towerId: "request-processor", padId: "pad-processor-a", radius: requestProcessorDef.range }
    ]);
  });

  it("prefers selected occupied pad ranges over stale build intent", () => {
    const state = step(createFixtureGame(), [
      { type: "SetBuildIntent", towerId: "request-queue" },
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "SelectEntity", entityId: "pad-processor-a" }
    ]);

    expect(toSnapshot(state).previews.ranges).toEqual([
      { towerId: "request-processor", padId: "pad-processor-a", radius: requestProcessorDef.range }
    ]);
  });

  it("keeps build-intent range previews when a wave starts", () => {
    const selected = step(createFixtureGame(), [
      { type: "SetBuildIntent", towerId: "request-processor" }
    ]);
    const started = step(selected, [{ type: "StartWave", waveId: "wave-normal-flow" }]);

    expect(started.buildIntent).toEqual({ towerId: "request-processor" });
    expect(toSnapshot(started).previews.ranges).toEqual([
      { towerId: "request-processor", padId: "pad-processor-a", radius: requestProcessorDef.range }
    ]);
  });

  it("keeps waves active until final scheduled enemies have leaked", () => {
    const started = step(createFixtureGame(), [{ type: "StartWave", waveId: "wave-normal-flow" }]);
    const afterFinalSpawn = advance(started, 40);
    const completed = advance(afterFinalSpawn, 11);

    expect(afterFinalSpawn.phase).toBe("wave");
    expect(afterFinalSpawn.enemies.map((enemy) => enemy.id)).toContain(
      "enemy:wave-normal-flow:0:2"
    );
    expect(completed.phase).toBe("complete");
    expect(completed.completedWaveIds).toEqual(["wave-normal-flow"]);
    expect(completed.activeWaveId).toBeUndefined();
    expect(completed.meters.buildBudget).toBe(70);
    expect(completed.meters.townHealth).toBe(17);
    expect(completed.eventLog.events).toContainEqual({
      tick: completed.tick - 1,
      type: "wave.ended",
      waveId: "wave-normal-flow"
    });
  });
});
