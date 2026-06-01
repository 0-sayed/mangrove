import { describe, expect, it } from "vitest";

import { wavePreviewForSnapshot } from "@app/wave-preview";
import { trafficSurgeEnemyDefs } from "@content/traffic-surge-level";
import type { SimSnapshot } from "@content/schemas";

const snapshot: SimSnapshot = {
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

describe("wavePreviewForSnapshot", () => {
  it("formats the next wave preview from the simulator snapshot", () => {
    expect(wavePreviewForSnapshot(snapshot, trafficSurgeEnemyDefs)).toEqual({
      label: "Normal Flow",
      pressureLabel: "Low pressure",
      enemiesLabel: "Request Runner",
      hint: "Basic traffic follows the main road."
    });
  });

  it("returns undefined when the snapshot has no next wave preview", () => {
    expect(
      wavePreviewForSnapshot(
        {
          ...snapshot,
          previews: { ranges: [], connections: [] }
        },
        trafficSurgeEnemyDefs
      )
    ).toBeUndefined();
  });

  it("returns undefined while a wave is already running", () => {
    expect(
      wavePreviewForSnapshot(
        {
          ...snapshot,
          phase: "wave",
          activeWaveId: "wave-normal-flow"
        },
        trafficSurgeEnemyDefs
      )
    ).toBeUndefined();
  });
});
