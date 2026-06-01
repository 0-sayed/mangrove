import { describe, expect, it } from "vitest";

import { bootstrapLevel } from "@content/bootstrap-level";
import {
  loadBalancerGateDef,
  requestProcessorDef,
  requestQueueDef,
  trafficSurgeEnemyDefs,
  trafficSurgeLevel,
  trafficSurgeMap,
  trafficSurgeTowerDefs
} from "@content/traffic-surge-level";
import {
  validateEnemyDef,
  validateLevelConfig,
  validateMapDef,
  validateTowerDef
} from "@content/schemas";
import { towerCatalogFor } from "@content/software-components";
import { createGame, step, toSnapshot, type GameState } from "@sim/game";

function createTrafficSurgeState(): GameState {
  return createGame(trafficSurgeLevel, 12345, {
    towerDefs: trafficSurgeTowerDefs,
    enemyDefs: trafficSurgeEnemyDefs,
    map: trafficSurgeMap
  });
}

function advanceUntil(state: GameState, phase: GameState["phase"]): GameState {
  let current = state;

  for (let tick = 0; tick < 1400 && current.phase !== phase; tick += 1) {
    current = step(current);
  }

  return current;
}

describe("Traffic Surge At The Gate content", () => {
  it("is the active bootstrap level and passes runtime validators", () => {
    expect(bootstrapLevel).toBe(trafficSurgeLevel);
    expect(validateLevelConfig(trafficSurgeLevel).ok).toBe(true);
    expect(validateMapDef(trafficSurgeMap).ok).toBe(true);

    for (const towerDef of trafficSurgeTowerDefs) {
      expect(validateTowerDef(towerDef).ok).toBe(true);
    }

    for (const enemyDef of trafficSurgeEnemyDefs) {
      expect(validateEnemyDef(enemyDef).ok).toBe(true);
    }
  });

  it("covers the TD004 authored content contract", () => {
    expect(trafficSurgeLevel.id).toBe("traffic-surge-at-the-gate");
    expect(trafficSurgeMap.portals).toEqual([{ id: "incident-portal-1", x: 0, y: 5 }]);
    expect(trafficSurgeMap.cores).toEqual([{ id: "service-core", x: 15, y: 6 }]);
    expect(trafficSurgeMap.paths.map((path) => path.id)).toEqual(["road-main", "road-relief"]);
    const flexibleTowerKinds = ["processor", "queue", "load-balancer"] as const;
    expect(trafficSurgeMap.buildPads).toEqual([
      { id: "pad-processor-a", x: 4, y: 2, allowedTowerKinds: flexibleTowerKinds },
      { id: "pad-queue-a", x: 5, y: 4, allowedTowerKinds: flexibleTowerKinds },
      { id: "pad-load-balancer-a", x: 8, y: 5, allowedTowerKinds: flexibleTowerKinds },
      { id: "pad-service-core-a", x: 13, y: 4, allowedTowerKinds: flexibleTowerKinds }
    ]);

    expect(trafficSurgeTowerDefs.map((tower) => tower.displayName)).toEqual([
      "Request Processor",
      "Request Queue",
      "Load Balancer Gate"
    ]);
    expect(trafficSurgeEnemyDefs.map((enemy) => enemy.displayName)).toEqual([
      "Request Runner",
      "Burst Swarm",
      "Heavy Payload"
    ]);
    expect(trafficSurgeLevel.waves.map((wave) => wave.displayName)).toEqual([
      "Normal Flow",
      "Burst Surge",
      "Hot Shard"
    ]);
    expect(trafficSurgeLevel.recapLaws.map((law) => law.afterWaveId)).toEqual([
      "wave-normal-flow",
      "wave-burst-surge",
      "wave-hot-shard"
    ]);
  });

  it("keeps authored references aligned", () => {
    const pathIds = new Set(trafficSurgeMap.paths.map((path) => path.id));
    const towerIds = new Set(trafficSurgeTowerDefs.map((tower) => tower.id));
    const enemyIds = new Set(trafficSurgeEnemyDefs.map((enemy) => enemy.id));
    const waveIds = new Set(trafficSurgeLevel.waves.map((wave) => wave.id));

    expect(trafficSurgeLevel.mapId).toBe(trafficSurgeMap.id);
    expect(trafficSurgeLevel.availableTowerIds).toEqual(
      trafficSurgeTowerDefs.map((tower) => tower.id)
    );

    for (const towerId of trafficSurgeLevel.availableTowerIds) {
      expect(towerIds.has(towerId)).toBe(true);
    }

    for (const wave of trafficSurgeLevel.waves) {
      for (const spawn of wave.spawns) {
        expect(enemyIds.has(spawn.enemyId)).toBe(true);
        expect(pathIds.has(spawn.pathId)).toBe(true);
      }
    }

    for (const recapLaw of trafficSurgeLevel.recapLaws) {
      expect(waveIds.has(recapLaw.afterWaveId)).toBe(true);
    }
  });

  it("keeps path lengths aligned with authored geometry", () => {
    for (const path of trafficSurgeMap.paths) {
      const geometricLength = path.points.slice(1).reduce((total, point, index) => {
        const previous = path.points[index];

        if (!previous) {
          return total;
        }

        return total + Math.hypot(point.x - previous.x, point.y - previous.y);
      }, 0);

      expect(path.length).toBeCloseTo(geometricLength, 2);
    }
  });

  it("paces enemies slowly enough to read on the battlefield", () => {
    const shortestPathLength = Math.min(...trafficSurgeMap.paths.map((path) => path.length));

    for (const enemyDef of trafficSurgeEnemyDefs) {
      expect(shortestPathLength / enemyDef.speed).toBeGreaterThanOrEqual(50);
    }
  });

  it("lets the starter processor visibly resolve a basic request in one work cycle", () => {
    const requestRunner = trafficSurgeEnemyDefs.find(
      (enemyDef) => enemyDef.id === "request-runner"
    );

    expect(requestRunner).toBeDefined();
    expect(requestProcessorDef.combat.work).toBeGreaterThanOrEqual(requestRunner?.maxHealth ?? 0);
  });

  it("supports the intended first-playable build path across all three waves", () => {
    let game = createTrafficSurgeState();

    game = step(game, [
      { type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" },
      { type: "StartWave", waveId: "wave-normal-flow" }
    ]);
    game = advanceUntil(game, "recap");
    expect(game.phase).toBe("recap");
    expect(game.meters.townHealth).toBeGreaterThanOrEqual(18);
    expect(toSnapshot(game).recap).toMatchObject({
      waveId: "wave-normal-flow",
      leaks: 0
    });

    game = step(game, [
      { type: "BuildTower", towerId: "request-queue", padId: "pad-queue-a" },
      { type: "StartWave", waveId: "wave-burst-surge" }
    ]);
    game = advanceUntil(game, "recap");
    expect(game.phase).toBe("recap");
    expect(game.meters.townHealth).toBeGreaterThanOrEqual(10);
    expect(toSnapshot(game).recap).toMatchObject({
      waveId: "wave-burst-surge",
      lawText: "Queues absorb bursts only when connected processors can consume the buffered work."
    });

    game = step(game, [
      { type: "BuildTower", towerId: "load-balancer-gate", padId: "pad-load-balancer-a" },
      { type: "StartWave", waveId: "wave-hot-shard" }
    ]);
    game = advanceUntil(game, "complete");
    expect(game.phase).toBe("complete");
    expect(game.meters.townHealth).toBeGreaterThanOrEqual(1);
    expect(toSnapshot(game).recap).toMatchObject({
      waveId: "wave-hot-shard",
      lawText: "Load balancing helps only when the destination has enough healthy capacity."
    });
  });

  it("places flexible pads for first-level tower-defense decisions", () => {
    const processorPad = trafficSurgeMap.buildPads.find((pad) => pad.id === "pad-processor-a");
    const queuePad = trafficSurgeMap.buildPads.find((pad) => pad.id === "pad-queue-a");
    const loadBalancerPad = trafficSurgeMap.buildPads.find(
      (pad) => pad.id === "pad-load-balancer-a"
    );
    const serviceCorePad = trafficSurgeMap.buildPads.find((pad) => pad.id === "pad-service-core-a");

    expect(processorPad?.allowedTowerKinds).toEqual(["processor", "queue", "load-balancer"]);
    expect(queuePad?.allowedTowerKinds).toEqual(["processor", "queue", "load-balancer"]);
    expect(loadBalancerPad?.allowedTowerKinds).toEqual(["processor", "queue", "load-balancer"]);
    expect(serviceCorePad).toEqual({
      id: "pad-service-core-a",
      x: 13,
      y: 4,
      allowedTowerKinds: ["processor", "queue", "load-balancer"]
    });
    expect(
      Math.hypot((serviceCorePad?.x ?? 0) - 15, (serviceCorePad?.y ?? 0) - 6)
    ).toBeLessThanOrEqual(3);
    expect(requestProcessorDef.range + requestQueueDef.range).toBeGreaterThanOrEqual(4);
    expect(loadBalancerGateDef.range).toBeGreaterThanOrEqual(2.5);
  });

  it("describes tower catalog entries for build UI and component info", () => {
    expect(requestQueueDef.catalog).toBe(towerCatalogFor("request-queue"));
    expect(loadBalancerGateDef.catalog).toBe(towerCatalogFor("load-balancer-gate"));
    expect(
      trafficSurgeTowerDefs.map((towerDef) => ({
        id: towerDef.id,
        catalog: towerDef.catalog
      }))
    ).toEqual([
      {
        id: "request-processor",
        catalog: {
          shortName: "Processor",
          role: "processing",
          iconAssetId: "building-request-processor-working",
          summary: "Claims nearby requests and completes them as work.",
          effect: "Claims and completes one basic request every 12 ticks."
        }
      },
      {
        id: "request-queue",
        catalog: {
          shortName: "Queue",
          role: "control",
          iconAssetId: "building-queue-tower-filling",
          summary: "Buffers burst traffic so processors get more time.",
          effect: "Buffers up to 3 connected requests so processors can consume them."
        }
      },
      {
        id: "load-balancer-gate",
        catalog: {
          shortName: "Balancer",
          role: "routing",
          iconAssetId: "building-ingress-tower-flowing",
          summary: "Moves pressure toward healthier lanes.",
          effect: "Routes new traffic at covered forks toward healthier downstream capacity."
        }
      }
    ]);
  });
});
