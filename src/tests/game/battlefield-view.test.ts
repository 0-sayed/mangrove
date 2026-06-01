import { describe, expect, it } from "vitest";

import { tdContractFixtureMap } from "@content/td-contract-fixture";
import { trafficSurgeMap } from "@content/traffic-surge-level";
import type { MapDef, SimEvent, SimSnapshot } from "@content/schemas";
import {
  BATTLEFIELD_VIEW,
  battlefieldEnemies,
  battlefieldEnemyWorldPosition,
  battlefieldCombatEffects,
  battlefieldLandmarks,
  battlefieldQueueStatuses,
  battlefieldRouteMarkers,
  battlefieldTacticalOverlays,
  battlefieldTowers,
  buildPadWorldPosition,
  enemyWorldPosition,
  pathWorldPoints,
  towerBodyAnimationId,
  towerLabelText
} from "@game/battlefield-view";

const snapshot: SimSnapshot = {
  tick: 24,
  phase: "wave",
  meters: {
    townHealth: 20,
    buildBudget: 30,
    pressure: 0
  },
  towers: [
    {
      id: "request-processor@pad-processor-a#0",
      towerId: "request-processor",
      padId: "pad-processor-a",
      cooldownRemainingTicks: 0
    }
  ],
  enemies: [
    {
      id: "enemy-1",
      enemyId: "request-runner",
      pathId: "road-main",
      progress: 0.5,
      health: 3,
      status: "active"
    },
    {
      id: "enemy-2",
      enemyId: "request-runner",
      pathId: "road-main",
      progress: 1,
      health: 0,
      status: "resolved"
    }
  ],
  workSignals: [],
  alerts: [],
  buildIntent: {},
  selection: {},
  hover: {},
  previews: { ranges: [], connections: [] },
  activeWaveId: "wave-normal-flow"
};

const combatSnapshot: SimSnapshot = {
  ...snapshot,
  towers: [
    {
      id: "request-processor@pad-processor-a#0",
      towerId: "request-processor",
      padId: "pad-processor-a",
      cooldownRemainingTicks: 0
    },
    {
      id: "request-queue@pad-queue-a#1",
      towerId: "request-queue",
      padId: "pad-queue-a",
      cooldownRemainingTicks: 0
    },
    {
      id: "load-balancer-gate@pad-load-balancer-a#2",
      towerId: "load-balancer-gate",
      padId: "pad-load-balancer-a",
      cooldownRemainingTicks: 0
    }
  ],
  enemies: [
    {
      id: "enemy-1",
      enemyId: "request-runner",
      pathId: "road-main",
      progress: 0.35,
      health: 2,
      status: "active"
    },
    {
      id: "enemy-2",
      enemyId: "request-runner",
      pathId: "road-main",
      progress: 0.45,
      health: 3,
      status: "active",
      queuedByTowerInstanceId: "request-queue@pad-queue-a#1",
      queuedAtTick: 25
    },
    {
      id: "enemy-3",
      enemyId: "request-runner",
      pathId: "road-relief",
      progress: 0.2,
      health: 3,
      status: "active"
    },
    {
      id: "enemy-4",
      enemyId: "request-runner",
      pathId: "road-main",
      progress: 0.92,
      health: 1,
      status: "active"
    }
  ],
  previews: {
    ranges: [{ towerId: "request-processor", padId: "pad-processor-a", radius: 2.6 }],
    connections: [
      {
        sourceId: "request-queue@pad-queue-a#1",
        targetIds: ["request-processor@pad-processor-a#0"],
        kind: "buffer-window"
      },
      {
        sourceId: "load-balancer-gate@pad-load-balancer-a#2",
        targetIds: ["road-main", "road-relief"],
        kind: "route-influence"
      },
      { sourceId: "road-main", targetIds: ["road-main"], kind: "weak-coverage" }
    ]
  }
};

const combatEvents: readonly SimEvent[] = [
  {
    tick: 25,
    type: "request.processed",
    towerInstanceId: "request-processor@pad-processor-a#0",
    towerId: "request-processor",
    enemyInstanceId: "enemy-1",
    enemyId: "request-runner",
    pathId: "road-main",
    progress: 0.35,
    work: 1,
    workSignalId: "work-signal:25:request-processor@pad-processor-a#0:enemy-1"
  },
  {
    tick: 25,
    type: "enemy.resolved",
    enemyInstanceId: "enemy-1",
    enemyId: "request-runner",
    waveId: "wave-normal-flow",
    pathId: "road-main",
    reward: 2
  },
  {
    tick: 25,
    type: "request.queued",
    towerInstanceId: "request-queue@pad-queue-a#1",
    enemyInstanceId: "enemy-2",
    capacity: 3,
    pathId: "road-main",
    progress: 0.34
  },
  {
    tick: 25,
    type: "request.processed",
    towerInstanceId: "request-processor@pad-processor-a#0",
    towerId: "request-processor",
    enemyInstanceId: "enemy-2",
    enemyId: "request-runner",
    pathId: "road-main",
    progress: 0.45,
    work: 1,
    workSignalId: "work-signal:25:request-processor@pad-processor-a#0:enemy-2",
    sourceQueueTowerInstanceId: "request-queue@pad-queue-a#1"
  },
  {
    tick: 25,
    type: "enemy.routed",
    towerInstanceId: "load-balancer-gate@pad-load-balancer-a#2",
    enemyInstanceId: "enemy-3",
    enemyId: "request-runner",
    waveId: "wave-normal-flow",
    fromPathId: "road-main",
    toPathId: "road-relief",
    reason: "healthier-coverage"
  },
  {
    tick: 25,
    type: "enemy.leaked",
    enemyInstanceId: "enemy-4",
    enemyId: "request-runner",
    waveId: "wave-normal-flow",
    pathId: "road-main",
    leakDamage: 1
  }
];

const shortPathMap: MapDef = {
  id: "short-map",
  size: { width: 4, height: 3 },
  paths: [
    {
      id: "road-short",
      portalId: "portal-1",
      coreId: "core-1",
      points: [
        { x: 1, y: 2 },
        { x: 3, y: 2 }
      ],
      length: 2
    }
  ],
  buildPads: [],
  portals: [{ id: "portal-1", x: 1, y: 2 }],
  cores: [{ id: "core-1", x: 3, y: 2 }]
};

describe("battlefield view model", () => {
  it("maps authored path points to world points", () => {
    expect(pathWorldPoints(tdContractFixtureMap, "road-main")).toEqual([
      { x: 150, y: 298 },
      { x: 438, y: 298 },
      { x: 726, y: 442 }
    ]);
  });

  it("accepts schema-valid paths with two visible points", () => {
    expect(pathWorldPoints(shortPathMap, "road-short")).toEqual([
      { x: 222, y: 154 },
      { x: 366, y: 154 }
    ]);
  });

  it("maps enemy progress to a world position along the authored path", () => {
    expect(enemyWorldPosition(tdContractFixtureMap, "road-main", 0)).toEqual({ x: 150, y: 298 });
    expect(enemyWorldPosition(tdContractFixtureMap, "road-main", 0.5)).toEqual({ x: 453, y: 306 });
    expect(enemyWorldPosition(tdContractFixtureMap, "road-main", 1)).toEqual({ x: 726, y: 442 });
  });

  it("maps build pads to world positions", () => {
    expect(buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a")).toEqual({
      x: BATTLEFIELD_VIEW.originX + 4 * BATTLEFIELD_VIEW.tileSize,
      y: BATTLEFIELD_VIEW.originY + 3 * BATTLEFIELD_VIEW.tileSize
    });
  });

  it("uses snapshot towers as the battlefield render source", () => {
    expect(battlefieldTowers(snapshot).map((tower) => tower.towerId)).toEqual([
      "request-processor"
    ]);
  });

  it("derives queue status chips from queued requests and connection previews", () => {
    expect(battlefieldQueueStatuses(trafficSurgeMap, combatSnapshot)).toEqual([
      {
        id: "queue-status:request-queue@pad-queue-a#1",
        towerInstanceId: "request-queue@pad-queue-a#1",
        position: buildPadWorldPosition(trafficSurgeMap, "pad-queue-a"),
        capacity: 3,
        usedSlots: 1,
        state: "linked",
        label: "LINKED"
      }
    ]);
  });

  it("marks queues without a processor consumer before the wave starts", () => {
    expect(
      battlefieldQueueStatuses(trafficSurgeMap, {
        ...combatSnapshot,
        enemies: [],
        previews: {
          ...combatSnapshot.previews,
          connections: [
            {
              sourceId: "request-queue@pad-queue-a#1",
              targetIds: ["road-main"],
              kind: "no-consumer"
            }
          ]
        }
      })
    ).toEqual([
      expect.objectContaining({
        towerInstanceId: "request-queue@pad-queue-a#1",
        capacity: 3,
        usedSlots: 0,
        state: "no-consumer",
        label: "NO CONSUMER"
      })
    ]);
  });

  it("uses active snapshot enemies as the battlefield render source", () => {
    expect(battlefieldEnemies(snapshot).map((enemy) => enemy.id)).toEqual(["enemy-1"]);
  });

  it("renders queued enemies inside the queue component", () => {
    const queuedEnemy = combatSnapshot.enemies.find((enemy) => enemy.id === "enemy-2");

    if (!queuedEnemy) {
      throw new Error("Expected queued enemy fixture");
    }

    expect(battlefieldEnemyWorldPosition(trafficSurgeMap, combatSnapshot, queuedEnemy)).toEqual(
      buildPadWorldPosition(trafficSurgeMap, "pad-queue-a")
    );
  });

  it("maps processor components to the processor body asset", () => {
    expect(towerBodyAnimationId({ kind: "processor" })).toBe("building-request-processor-working");
  });

  it("uses component short names for battlefield tower labels", () => {
    expect(
      towerLabelText(
        {
          catalog: {
            shortName: "Processor",
            role: "processing",
            iconAssetId: "building-request-processor-working",
            summary: "Claims nearby requests and completes them as work.",
            effect: "Claims and completes one basic request every 12 ticks."
          }
        },
        "request-processor"
      )
    ).toBe("PROCESSOR");
  });

  it("derives portal and core landmarks from the authored map", () => {
    expect(battlefieldLandmarks(trafficSurgeMap)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "incident-portal-1", kind: "portal" }),
        expect.objectContaining({ id: "service-core", kind: "core" })
      ])
    );
  });

  it("derives route direction markers from authored paths", () => {
    expect(battlefieldRouteMarkers(trafficSurgeMap).length).toBeGreaterThan(0);
    expect(battlefieldRouteMarkers(trafficSurgeMap)).toEqual(
      expect.arrayContaining([expect.objectContaining({ pathId: "road-main" })])
    );
  });

  it("derives combat effects from recent simulator events", () => {
    const effects = battlefieldCombatEffects(trafficSurgeMap, combatSnapshot, combatEvents);

    expect(effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "process" }),
        expect.objectContaining({ kind: "resolved" }),
        expect.objectContaining({ kind: "queue" }),
        expect.objectContaining({ kind: "queue-release" }),
        expect.objectContaining({ kind: "route-split" }),
        expect.objectContaining({ kind: "leak" })
      ])
    );
    expect(effects.map((effect) => effect.kind)).not.toContain("queue-signal");
    const queueEffect = effects.find((effect) => effect.kind === "queue");
    expect(queueEffect).toEqual(
      expect.objectContaining({
        position: enemyWorldPosition(trafficSurgeMap, "road-main", 0.34)
      })
    );
    expect(queueEffect).not.toHaveProperty("from");
    expect(queueEffect).not.toHaveProperty("to");
    expect(queueEffect).not.toHaveProperty("payload");
    expect(effects.find((effect) => effect.kind === "queue-release")).toEqual(
      expect.objectContaining({
        from: buildPadWorldPosition(trafficSurgeMap, "pad-queue-a"),
        payload: "request",
        position: enemyWorldPosition(trafficSurgeMap, "road-main", 0.45),
        to: enemyWorldPosition(trafficSurgeMap, "road-main", 0.45)
      })
    );
    expect(
      effects.find(
        (effect) =>
          effect.kind === "process" &&
          effect.id === "work-signal:25:request-processor@pad-processor-a#0:enemy-2:process"
      )
    ).toEqual(
      expect.objectContaining({
        from: buildPadWorldPosition(trafficSurgeMap, "pad-processor-a"),
        position: enemyWorldPosition(trafficSurgeMap, "road-main", 0.45),
        to: enemyWorldPosition(trafficSurgeMap, "road-main", 0.45)
      })
    );
  });

  it("anchors queued request resolution to the released lane position", () => {
    const queuedProcessEvent = combatEvents[3];

    if (queuedProcessEvent?.type !== "request.processed") {
      throw new Error("Expected queued processor event in combat fixture");
    }

    const resolvedEvent: SimEvent = {
      tick: queuedProcessEvent.tick,
      type: "enemy.resolved",
      enemyInstanceId: queuedProcessEvent.enemyInstanceId,
      enemyId: queuedProcessEvent.enemyId,
      waveId: "wave-normal-flow",
      pathId: queuedProcessEvent.pathId,
      reward: 2
    };
    const snapshotAfterQueuedResolution: SimSnapshot = {
      ...combatSnapshot,
      enemies: combatSnapshot.enemies.filter(
        (enemy) => enemy.id !== queuedProcessEvent.enemyInstanceId
      )
    };
    const effects = battlefieldCombatEffects(trafficSurgeMap, snapshotAfterQueuedResolution, [
      queuedProcessEvent,
      resolvedEvent
    ]);
    const resolvedEffect = effects.find((effect) => effect.kind === "resolved");

    expect(resolvedEffect).toEqual(
      expect.objectContaining({
        position: enemyWorldPosition(
          trafficSurgeMap,
          queuedProcessEvent.pathId,
          queuedProcessEvent.progress
        )
      })
    );
  });

  it("starts route-split combat effects from the source lane while the enemy is rerouted", () => {
    const effects = battlefieldCombatEffects(trafficSurgeMap, combatSnapshot, combatEvents);
    const routeSplit = effects.find((effect) => effect.kind === "route-split");
    const sourcePathPoints = pathWorldPoints(trafficSurgeMap, "road-main");

    expect(routeSplit).toEqual(
      expect.objectContaining({
        from: sourcePathPoints[Math.floor(sourcePathPoints.length / 2)]
      })
    );
  });

  it("keeps resolution combat effects at the target lane position after the enemy leaves the snapshot", () => {
    const snapshotAfterResolution: SimSnapshot = {
      ...combatSnapshot,
      enemies: combatSnapshot.enemies.filter((enemy) => enemy.id !== "enemy-1")
    };
    const effects = battlefieldCombatEffects(
      trafficSurgeMap,
      snapshotAfterResolution,
      combatEvents.slice(0, 2)
    );
    const effectPositions = effects.map((effect) => effect.position);

    expect(effects).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "process" }),
        expect.objectContaining({ kind: "resolved" })
      ])
    );
    expect(effectPositions).not.toContainEqual({ x: 1230, y: 442 });
    expect(effectPositions).toContainEqual(enemyWorldPosition(trafficSurgeMap, "road-main", 0.35));
  });

  it("anchors processor resolution effects to the processed request position from the event", () => {
    const processProgress = 0.62;
    const processStartEvent = combatEvents[0];
    const resolvedEvent = combatEvents[1];

    if (processStartEvent?.type !== "request.processed" || !resolvedEvent) {
      throw new Error("Expected processor and resolved events in combat fixture");
    }

    const processEvents: readonly SimEvent[] = [
      {
        ...processStartEvent,
        pathId: "road-main",
        progress: processProgress
      },
      resolvedEvent
    ];
    const snapshotAfterResolution: SimSnapshot = {
      ...combatSnapshot,
      enemies: combatSnapshot.enemies.filter((enemy) => enemy.id !== "enemy-1")
    };
    const effects = battlefieldCombatEffects(
      trafficSurgeMap,
      snapshotAfterResolution,
      processEvents
    );
    const processEffect = effects.find((effect) => effect.kind === "process");

    expect(processEffect).toEqual(
      expect.objectContaining({
        position: enemyWorldPosition(trafficSurgeMap, "road-main", processProgress),
        to: enemyWorldPosition(trafficSurgeMap, "road-main", processProgress)
      })
    );
  });

  it("renders processor work as a claim/process effect with an explicit target", () => {
    const effects = battlefieldCombatEffects(
      trafficSurgeMap,
      combatSnapshot,
      combatEvents.slice(0, 1)
    );

    expect(effects.map((effect) => effect.kind)).toEqual(["process"]);
    expect(effects[0]).toEqual(
      expect.objectContaining({
        kind: "process",
        from: expect.any(Object),
        to: expect.any(Object)
      })
    );
  });

  it("derives tactical overlays from snapshot previews", () => {
    expect(
      battlefieldTacticalOverlays(trafficSurgeMap, {
        ...combatSnapshot,
        selection: { entityId: "load-balancer-gate@pad-load-balancer-a#2" }
      })
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "range" }),
        expect.objectContaining({ kind: "route-arrow" })
      ])
    );
  });

  it("keeps tactical connection overlays out of normal play", () => {
    expect(
      battlefieldTacticalOverlays(trafficSurgeMap, combatSnapshot).map((overlay) => overlay.kind)
    ).toEqual(["range"]);
  });

  it("does not render debug-style coverage links even while inspecting", () => {
    expect(
      battlefieldTacticalOverlays(trafficSurgeMap, {
        ...combatSnapshot,
        selection: { entityId: "request-queue@pad-queue-a#1" }
      }).map((overlay) => overlay.kind)
    ).not.toEqual(expect.arrayContaining(["coverage-link", "weak-coverage", "support-aura"]));
  });

  it("renders load-balancer route influence with lane-anchored arrows", () => {
    const overlays = battlefieldTacticalOverlays(trafficSurgeMap, {
      ...combatSnapshot,
      selection: { entityId: "load-balancer-gate@pad-load-balancer-a#2" }
    }).filter((overlay) => overlay.kind === "route-arrow");
    const loadBalancerPosition = buildPadWorldPosition(trafficSurgeMap, "pad-load-balancer-a");

    expect(overlays.length).toBeGreaterThan(0);
    expect(overlays.every((overlay) => overlay.points?.[0] !== loadBalancerPosition)).toBe(true);
  });
});
