import { describe, expect, it } from "vitest";

import {
  tdContractFixtureLevel,
  tdContractFixtureMap,
  tdContractFixtureTowerDefs
} from "@content/td-contract-fixture";
import type { LevelConfig, MapDef, SimSnapshot, TowerDef } from "@content/schemas";
import {
  buildPadCommandForWorldPoint,
  buildIntentDismissalCommandForWorldPoint,
  buildPadSelectionCommandForWorldPoint,
  startNextWaveCommand
} from "@game/battlefield-input";
import { buildPadWorldPosition } from "@game/battlefield-view";

const baseSnapshot: SimSnapshot = {
  tick: 0,
  phase: "setup",
  meters: { townHealth: 20, buildBudget: 60, pressure: 0 },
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
};

const customMap: MapDef = {
  id: "map-custom-input",
  size: { width: 6, height: 4 },
  paths: [
    {
      id: "road-custom",
      portalId: "portal-custom",
      coreId: "core-custom",
      points: [
        { x: 0, y: 2 },
        { x: 5, y: 2 }
      ],
      length: 5
    }
  ],
  buildPads: [{ id: "pad-custom-processor", x: 2, y: 2, allowedTowerKinds: ["processor"] }],
  portals: [{ id: "portal-custom", x: 0, y: 2 }],
  cores: [{ id: "core-custom", x: 5, y: 2 }]
};

const customLevel: LevelConfig = {
  ...tdContractFixtureLevel,
  id: "custom-input-level",
  mapId: customMap.id,
  availableTowerIds: ["custom-request-processor"]
};

const customProcessorTower: TowerDef = {
  ...tdContractFixtureTowerDefs[0],
  id: "custom-request-processor",
  cost: 0
};

function snapshotWith(overrides: Partial<SimSnapshot>): SimSnapshot {
  return {
    ...baseSnapshot,
    meters: overrides.meters ?? baseSnapshot.meters,
    towers: overrides.towers ?? baseSnapshot.towers,
    enemies: overrides.enemies ?? baseSnapshot.enemies,
    workSignals: overrides.workSignals ?? baseSnapshot.workSignals,
    alerts: overrides.alerts ?? baseSnapshot.alerts,
    previews: overrides.previews ?? baseSnapshot.previews,
    ...overrides
  };
}

describe("battlefield input commands", () => {
  it("starts the first authored wave from setup", () => {
    expect(startNextWaveCommand(baseSnapshot)).toEqual({
      type: "StartWave",
      waveId: "wave-normal-flow"
    });
  });

  it("uses the snapshot next-wave preview instead of inferring from activeWaveId", () => {
    expect(
      startNextWaveCommand(
        snapshotWith({
          phase: "recap",
          activeWaveId: "wave-one",
          previews: {
            ...baseSnapshot.previews,
            nextWave: {
              waveId: "wave-three",
              enemyKinds: ["request-runner"],
              pressure: "medium",
              hint: "Third authored wave is next after an already completed middle wave."
            }
          }
        })
      )
    ).toEqual({ type: "StartWave", waveId: "wave-three" });
  });

  it("does not start a wave when setup or recap has no next-wave preview", () => {
    expect(
      startNextWaveCommand(
        snapshotWith({
          previews: { ranges: [], connections: [] }
        })
      )
    ).toBe(undefined);
  });

  it("does not start a wave while active or complete", () => {
    expect(startNextWaveCommand(snapshotWith({ phase: "wave" }))).toBe(undefined);
    expect(startNextWaveCommand(snapshotWith({ phase: "complete" }))).toBe(undefined);
    expect(startNextWaveCommand(snapshotWith({ phase: "defeat" as const }))).toBe(undefined);
  });

  it("maps a setup click on an empty build pad to pad selection", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadSelectionCommandForWorldPoint(tdContractFixtureMap, baseSnapshot, point)
    ).toEqual({ type: "SelectEntity", entityId: "pad-processor-a" });
  });

  it("maps a wave click on an empty build pad to pad selection", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadSelectionCommandForWorldPoint(
        tdContractFixtureMap,
        snapshotWith({ phase: "wave" }),
        point
      )
    ).toEqual({ type: "SelectEntity", entityId: "pad-processor-a" });
  });

  it("maps a setup click on an occupied build pad to tower selection", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadSelectionCommandForWorldPoint(
        tdContractFixtureMap,
        snapshotWith({
          towers: [
            {
              id: "request-processor@pad-processor-a#0",
              towerId: "request-processor",
              padId: "pad-processor-a",
              cooldownRemainingTicks: 0
            }
          ]
        }),
        point
      )
    ).toEqual({ type: "SelectEntity", entityId: "request-processor@pad-processor-a#0" });
  });

  it("does not build from a pad click until a catalog tower is selected", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadCommandForWorldPoint(
        tdContractFixtureLevel,
        tdContractFixtureMap,
        tdContractFixtureTowerDefs,
        baseSnapshot,
        point
      )
    ).toBe(undefined);
  });

  it("maps a setup click on an empty processor pad to the selected catalog tower", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadCommandForWorldPoint(
        tdContractFixtureLevel,
        tdContractFixtureMap,
        tdContractFixtureTowerDefs,
        snapshotWith({ buildIntent: { towerId: "request-processor" } }),
        point
      )
    ).toEqual({ type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" });
  });

  it("maps a recap click on an empty processor pad to BuildTower", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadCommandForWorldPoint(
        tdContractFixtureLevel,
        tdContractFixtureMap,
        tdContractFixtureTowerDefs,
        snapshotWith({ phase: "recap", buildIntent: { towerId: "request-processor" } }),
        point
      )
    ).toEqual({ type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" });
  });

  it("maps a wave click on an empty processor pad to BuildTower", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadCommandForWorldPoint(
        tdContractFixtureLevel,
        tdContractFixtureMap,
        tdContractFixtureTowerDefs,
        snapshotWith({ phase: "wave", buildIntent: { towerId: "request-processor" } }),
        point
      )
    ).toEqual({ type: "BuildTower", towerId: "request-processor", padId: "pad-processor-a" });
  });

  it("does not map build pad clicks on occupied pads or below cost", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadCommandForWorldPoint(
        tdContractFixtureLevel,
        tdContractFixtureMap,
        tdContractFixtureTowerDefs,
        snapshotWith({
          buildIntent: { towerId: "request-processor" },
          towers: [
            {
              id: "request-processor@pad-processor-a#0",
              towerId: "request-processor",
              padId: "pad-processor-a",
              cooldownRemainingTicks: 0
            }
          ]
        }),
        point
      )
    ).toBe(undefined);
    expect(
      buildPadCommandForWorldPoint(
        tdContractFixtureLevel,
        tdContractFixtureMap,
        tdContractFixtureTowerDefs,
        snapshotWith({
          buildIntent: { towerId: "request-processor" },
          meters: { ...baseSnapshot.meters, buildBudget: 29 }
        }),
        point
      )
    ).toBe(undefined);
  });

  it("filters build commands by tower kind and level availability", () => {
    const point = buildPadWorldPosition(customMap, "pad-custom-processor");

    expect(
      buildPadCommandForWorldPoint(
        customLevel,
        customMap,
        [{ ...customProcessorTower, kind: "queue" }],
        snapshotWith({ buildIntent: { towerId: "custom-request-processor" } }),
        point
      )
    ).toBe(undefined);
    expect(
      buildPadCommandForWorldPoint(
        { ...customLevel, availableTowerIds: [] },
        customMap,
        [customProcessorTower],
        snapshotWith({ buildIntent: { towerId: "custom-request-processor" } }),
        point
      )
    ).toBe(undefined);
  });

  it("does not map clicks just outside the pad hitbox", () => {
    const point = buildPadWorldPosition(tdContractFixtureMap, "pad-processor-a");

    expect(
      buildPadCommandForWorldPoint(
        tdContractFixtureLevel,
        tdContractFixtureMap,
        tdContractFixtureTowerDefs,
        snapshotWith({ buildIntent: { towerId: "request-processor" } }),
        { x: point.x + 44, y: point.y }
      )
    ).toBe(undefined);
  });

  it("maps clicks away from build pads to build intent dismissal", () => {
    expect(
      buildIntentDismissalCommandForWorldPoint(
        tdContractFixtureMap,
        snapshotWith({ buildIntent: { towerId: "load-balancer-gate" } }),
        { x: 96, y: 96 }
      )
    ).toEqual({ type: "ClearBuildIntent" });

    expect(
      buildIntentDismissalCommandForWorldPoint(tdContractFixtureMap, baseSnapshot, { x: 96, y: 96 })
    ).toBe(undefined);
  });
});
