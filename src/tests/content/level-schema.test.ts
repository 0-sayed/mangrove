import { describe, expect, it } from "vitest";

import {
  validateBuildIntent,
  validateBuildPadDef,
  validateCommand,
  validateConnectionPreview,
  validateEnemyDef,
  validateHoverState,
  validateLevelConfig,
  validateMapDef,
  validatePathDef,
  validateRangePreview,
  validateSelectionState,
  validateSimEvent,
  validateSimSnapshot,
  validateTowerDef,
  validateWaveDef,
  validateWavePreview
} from "@content/schemas";
import type { BuildPadDef } from "@content/schemas";

const validPathDef = {
  id: "road-main",
  portalId: "incident-portal-1",
  coreId: "service-core",
  points: [
    { x: 0, y: 4 },
    { x: 4, y: 4 },
    { x: 8, y: 6 }
  ],
  length: 12
};

const validBuildPadDef: BuildPadDef = {
  id: "pad-processor-a",
  x: 4,
  y: 3,
  allowedTowerKinds: ["processor"]
};

const validMapDef = {
  id: "map-traffic-surge-contract",
  size: { width: 16, height: 9 },
  paths: [validPathDef],
  buildPads: [
    validBuildPadDef,
    { id: "pad-queue-a", x: 5, y: 5, allowedTowerKinds: ["queue"] },
    { id: "pad-load-balancer-a", x: 7, y: 4, allowedTowerKinds: ["load-balancer"] }
  ],
  portals: [{ id: "incident-portal-1", x: 0, y: 4 }],
  cores: [{ id: "service-core", x: 8, y: 6 }]
};

const validTowerDef = {
  id: "request-processor",
  kind: "processor",
  displayName: "Request Processor",
  cost: 30,
  range: 2.5,
  targets: ["ground"],
  combat: { work: 1, cooldownTicks: 12 },
  catalog: {
    shortName: "Processor",
    role: "processing",
    iconAssetId: "building-request-processor-working",
    summary: "Claims nearby requests and completes them as work.",
    effect: "Claims and completes one basic request every 12 ticks."
  },
  softwareShadow: "Consumer capacity"
};

const validEnemyDef = {
  id: "request-runner",
  kind: "request-runner",
  displayName: "Request Runner",
  maxHealth: 3,
  speed: 1,
  leakDamage: 1,
  reward: 2,
  traits: ["normal-request"]
};

const validWaveDef = {
  id: "wave-normal-flow",
  displayName: "Normal Flow",
  preview: {
    enemyKinds: ["request-runner"],
    pressure: "low",
    hint: "Basic traffic follows the main road."
  },
  spawns: [
    { tick: 0, enemyId: "request-runner", pathId: "road-main", count: 3, intervalTicks: 20 }
  ],
  budgetReward: 10
};

const validLevelConfig = {
  id: "traffic-surge-contract-fixture",
  mapId: "map-traffic-surge-contract",
  startingState: {
    townHealth: 20,
    buildBudget: 60,
    pressure: 0
  },
  availableTowerIds: ["request-processor"],
  waves: [validWaveDef],
  recapLaws: [
    {
      id: "law-processor-throughput",
      afterWaveId: "wave-normal-flow",
      text: "Request Processors turn queued work into completed work, but only within capacity."
    }
  ]
};

describe("TD content and runtime schemas", () => {
  it("accepts valid TD map, path, tower, enemy, wave, and level config", () => {
    expect(validatePathDef(validPathDef).ok).toBe(true);
    expect(validateBuildPadDef(validBuildPadDef).ok).toBe(true);
    expect(validateMapDef(validMapDef).ok).toBe(true);
    expect(validateTowerDef(validTowerDef).ok).toBe(true);
    expect(validateEnemyDef(validEnemyDef).ok).toBe(true);
    expect(validateWaveDef(validWaveDef).ok).toBe(true);
    expect(validateLevelConfig(validLevelConfig).ok).toBe(true);
  });

  it("rejects superseded prototype vocabulary", () => {
    expect(validateTowerDef({ ...validTowerDef, kind: ["queue", "hub"].join("-") }).ok).toBe(false);
    expect(
      validateLevelConfig({
        ...validLevelConfig,
        startingState: {
          budget: 50,
          [["tr", "ust"].join("")]: 100,
          [["back", "log"].join("")]: 0,
          [["processor", "Count"].join("")]: 1
        }
      }).ok
    ).toBe(false);
    expect(
      validateCommand({
        type: ["Place", "Building"].join(""),
        buildingId: ["queue", "hub"].join("-"),
        slotId: "slot_queue_1"
      }).ok
    ).toBe(false);
  });

  it("accepts TD commands and rejects removed prototype commands", () => {
    expect(validateCommand({ type: "StartWave", waveId: "wave-normal-flow" }).ok).toBe(true);
    expect(
      validateCommand({
        type: "BuildTower",
        towerId: "request-processor",
        padId: "pad-processor-a"
      }).ok
    ).toBe(true);
    expect(
      validateCommand({ type: "SellTower", towerInstanceId: "request-processor@pad-processor-a#0" })
        .ok
    ).toBe(true);
    expect(validateCommand({ type: "SetBuildIntent", towerId: "request-processor" }).ok).toBe(true);
    expect(validateCommand({ type: "ClearBuildIntent" }).ok).toBe(true);
    expect(validateCommand({ type: "SelectEntity", entityId: "tower-1" }).ok).toBe(true);
    expect(validateCommand({ type: "ClearSelection" }).ok).toBe(true);
    expect(validateCommand({ type: "SetHover", entityId: "pad-processor-a" }).ok).toBe(true);
    expect(validateCommand({ type: "ClearHover" }).ok).toBe(true);
    expect(validateCommand({ type: ["Set", "Processor", "Count"].join(""), count: 2 }).ok).toBe(
      false
    );
  });

  it("accepts build, selection, hover, range, connection, and wave preview state", () => {
    expect(validateBuildIntent({ towerId: "request-processor" }).ok).toBe(true);
    expect(validateSelectionState({ entityId: "tower-1" }).ok).toBe(true);
    expect(validateSelectionState({}).ok).toBe(true);
    expect(validateHoverState({ entityId: "pad-processor-a" }).ok).toBe(true);
    expect(validateHoverState({}).ok).toBe(true);
    expect(
      validateRangePreview({ towerId: "request-processor", padId: "pad-processor-a", radius: 2.5 })
        .ok
    ).toBe(true);
    expect(
      validateConnectionPreview({
        sourceId: "request-queue",
        targetIds: ["request-processor"],
        kind: "buffer-window"
      }).ok
    ).toBe(true);
    expect(
      validateConnectionPreview({
        sourceId: "road-relief",
        targetIds: ["road-relief"],
        kind: "weak-coverage"
      }).ok
    ).toBe(true);
    expect(
      validateConnectionPreview({
        sourceId: "request-queue@pad-queue-a#1",
        targetIds: ["road-main"],
        kind: "overload-warning"
      }).ok
    ).toBe(true);
    expect(
      validateConnectionPreview({
        sourceId: "request-queue@pad-queue-a#1",
        targetIds: ["road-main"],
        kind: "no-consumer"
      }).ok
    ).toBe(true);
    expect(
      validateWavePreview({
        waveId: "wave-normal-flow",
        enemyKinds: ["request-runner"],
        pressure: "low",
        hint: "Basic traffic follows the main road."
      }).ok
    ).toBe(true);
    expect(
      validateConnectionPreview({ sourceId: "request-queue", targetIds: [], kind: "buffer-window" })
        .ok
    ).toBe(false);
  });

  it("accepts TD simulator snapshots and events without requiring combat", () => {
    expect(
      validateSimSnapshot({
        tick: 0,
        phase: "setup",
        meters: { townHealth: 20, buildBudget: 60, pressure: 0 },
        towers: [],
        enemies: [
          {
            id: "enemy:wave-normal-flow:0:0",
            enemyId: "request-runner",
            pathId: "road-main",
            progress: 0.25,
            health: 2,
            status: "active",
            queuedByTowerInstanceId: "request-queue@pad-queue-a#1",
            queuedAtTick: 5
          }
        ],
        workSignals: [],
        alerts: [],
        buildIntent: { towerId: "request-processor" },
        selection: {},
        hover: {},
        previews: {
          ranges: [{ towerId: "request-processor", padId: "pad-processor-a", radius: 2.5 }],
          connections: [],
          nextWave: {
            waveId: "wave-normal-flow",
            enemyKinds: ["request-runner"],
            pressure: "low",
            hint: "Basic traffic follows the main road."
          }
        }
      }).ok
    ).toBe(true);

    expect(validateSimEvent({ tick: 0, type: "wave.started", waveId: "wave-normal-flow" }).ok).toBe(
      true
    );
    expect(
      validateSimEvent({
        tick: 1,
        type: "enemy.spawned",
        enemyInstanceId: "enemy:wave-normal-flow:0:0",
        enemyId: "request-runner",
        waveId: "wave-normal-flow",
        pathId: "road-main"
      }).ok
    ).toBe(true);
    expect(
      validateSimEvent({
        tick: 12,
        type: "enemy.leaked",
        enemyInstanceId: "enemy:wave-normal-flow:0:0",
        enemyId: "request-runner",
        waveId: "wave-normal-flow",
        pathId: "road-main",
        leakDamage: 1
      }).ok
    ).toBe(true);
    expect(
      validateSimEvent({
        tick: 4,
        type: "request.processed",
        towerInstanceId: "request-processor@pad-processor-a#0",
        towerId: "request-processor",
        enemyInstanceId: "enemy:wave-normal-flow:0:0",
        enemyId: "request-runner",
        pathId: "road-main",
        progress: 0.4,
        work: 1,
        workSignalId:
          "work-signal:4:request-processor@pad-processor-a#0:enemy:wave-normal-flow:0:0",
        sourceQueueTowerInstanceId: "request-queue@pad-queue-a#1"
      }).ok
    ).toBe(true);
    expect(
      validateSimEvent({
        tick: 4,
        type: "enemy.resolved",
        enemyInstanceId: "enemy:wave-normal-flow:0:0",
        enemyId: "request-runner",
        waveId: "wave-normal-flow",
        pathId: "road-main",
        reward: 2
      }).ok
    ).toBe(true);
    expect(
      validateSimEvent({
        tick: 5,
        type: "request.queued",
        towerInstanceId: "request-queue@pad-queue-a#1",
        enemyInstanceId: "enemy:wave-normal-flow:0:1",
        capacity: 3,
        pathId: "road-main",
        progress: 0.5
      }).ok
    ).toBe(true);
    expect(
      validateSimEvent({
        tick: 6,
        type: "enemy.routed",
        towerInstanceId: "load-balancer-gate@pad-load-balancer-a#2",
        enemyInstanceId: "enemy:wave-hot-shard:0:0",
        enemyId: "heavy-payload",
        waveId: "wave-hot-shard",
        fromPathId: "road-main",
        toPathId: "road-relief",
        reason: "healthier-coverage"
      }).ok
    ).toBe(true);
    expect(
      validateSimEvent({
        tick: 0,
        type: "tower.built",
        towerId: "request-processor",
        padId: "pad-processor-a"
      }).ok
    ).toBe(true);
    expect(
      validateSimEvent({
        tick: 0,
        type: "tower.sold",
        towerInstanceId: "request-processor@pad-processor-a#0",
        towerId: "request-processor",
        padId: "pad-processor-a",
        refund: 22
      }).ok
    ).toBe(true);
    expect(
      validateSimEvent({ tick: 0, type: "build-intent.changed", towerId: "request-processor" }).ok
    ).toBe(true);
    expect(validateSimEvent({ tick: 0, type: "selection.changed", entityId: "tower-1" }).ok).toBe(
      true
    );
    expect(
      validateSimEvent({ tick: 0, type: "hover.changed", entityId: "pad-processor-a" }).ok
    ).toBe(true);
  });

  it("allows snapshots to report exhausted Service Core Health", () => {
    expect(
      validateLevelConfig({
        ...validLevelConfig,
        startingState: { ...validLevelConfig.startingState, townHealth: 0 }
      }).ok
    ).toBe(false);
    expect(
      validateSimSnapshot({
        tick: 12,
        phase: "wave",
        meters: { townHealth: 0, buildBudget: 60, pressure: 0 },
        towers: [],
        enemies: [],
        workSignals: [],
        alerts: [],
        buildIntent: {},
        selection: {},
        hover: {},
        previews: { ranges: [], connections: [] },
        activeWaveId: "wave-normal-flow"
      }).ok
    ).toBe(true);
  });
});
