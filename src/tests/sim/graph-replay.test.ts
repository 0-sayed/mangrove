import { describe, expect, it } from "vitest";

import {
  systemGraphContractComponents,
  systemGraphContractGraph,
  systemGraphContractRequests,
  systemGraphContractWaves
} from "@content/system-graph-contract-fixture";
import type { GraphCommand } from "@content/schemas";
import { runGraphReplay, type GraphReplayCommand } from "@sim/graph-replay";

const replayInput = {
  graph: systemGraphContractGraph,
  components: systemGraphContractComponents,
  requests: systemGraphContractRequests,
  waves: systemGraphContractWaves,
  seed: 123,
  startingBuildBudget: 0
};

describe("graph replay", () => {
  it("replays the same graph command log to the same hash", () => {
    const commandLog: readonly GraphReplayCommand[] = [
      { tick: 0, command: { type: "StartGraphWave", waveId: "wave-route-check" } }
    ];

    const first = runGraphReplay({ ...replayInput, ticks: 10, commandLog });
    const second = runGraphReplay({ ...replayInput, ticks: 10, commandLog });

    expect(first.hash).toBe(second.hash);
    expect(first.state).toEqual(second.state);
    expect(first.state.meters.resolvedRequests).toBeGreaterThan(0);
  });

  it("keeps same-tick graph command order as deterministic input", () => {
    const select: GraphCommand = {
      type: "SelectGraphItem",
      item: { kind: "node", id: "api-gateway-1" }
    };
    const clear: GraphCommand = { type: "ClearGraphSelection" };

    const first = runGraphReplay({
      ...replayInput,
      ticks: 1,
      commandLog: [
        { tick: 0, command: select },
        { tick: 0, command: clear }
      ]
    });
    const second = runGraphReplay({
      ...replayInput,
      ticks: 1,
      commandLog: [
        { tick: 0, command: clear },
        { tick: 0, command: select }
      ]
    });

    expect(first.hash).not.toBe(second.hash);
  });
});
