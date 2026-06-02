import { describe, expect, it } from "vitest";

import {
  systemGraphContractComponents,
  systemGraphContractGraph,
  systemGraphContractRequests,
  systemGraphContractValidationCases,
  systemGraphContractWaves
} from "@content/system-graph-contract-fixture";
import type { GraphCommand, GraphDef, GraphEdgeDef, GraphWaveDef } from "@content/schemas";
import { validateGraphSimSnapshot } from "@content/schemas";
import {
  applyGraphCommand,
  createGraphGame,
  graphSnapshot,
  stepGraphGame,
  type GraphGameInput,
  type GraphGameState
} from "@sim/graph-game";

function createInput(graph: GraphDef = systemGraphContractGraph): GraphGameInput {
  return {
    graph,
    components: systemGraphContractComponents,
    requests: systemGraphContractRequests,
    waves: systemGraphContractWaves,
    seed: 123,
    startingBuildBudget: 60
  };
}

function createState(graph: GraphDef = systemGraphContractGraph): GraphGameState {
  return createGraphGame(createInput(graph));
}

function graphValidationCase(code: string): GraphDef {
  const validationCase = systemGraphContractValidationCases.find((entry) => entry.id === code);

  if (validationCase === undefined) {
    throw new Error(`Missing validation case ${code}`);
  }

  return validationCase.graph;
}

function graphEdge(edgeId: string): GraphEdgeDef {
  const edge = systemGraphContractGraph.edges.find((entry) => entry.id === edgeId);

  if (edge === undefined) {
    throw new Error(`Missing graph edge ${edgeId}`);
  }

  return edge;
}

function firstRequest(state: GraphGameState) {
  const request = state.requestInstances.find(
    (entry) => entry.id === "request:wave-route-check:0:0"
  );

  if (request === undefined) {
    throw new Error("Expected request instance.");
  }

  return request;
}

function advance(state: GraphGameState, ticks: number): GraphGameState {
  let current = state;

  for (let index = 0; index < ticks; index += 1) {
    current = stepGraphGame(current, []);
  }

  return current;
}

describe("graph game commands", () => {
  it("places a component by appending its node and ports while charging budget", () => {
    const state = createState();

    const next = applyGraphCommand(state, {
      type: "PlaceComponent",
      nodeId: "request-processor-2",
      componentType: "request-processor",
      position: { x: 2, y: 1 }
    });

    expect(next.graph.nodes.at(-1)).toEqual({
      id: "request-processor-2",
      componentType: "request-processor",
      position: { x: 2, y: 1 },
      size: { width: 2, height: 2 }
    });
    expect(next.graph.ports.filter((port) => port.nodeId === "request-processor-2")).toHaveLength(
      6
    );
    expect(next.meters.buildBudget).toBe(30);
    expect(state.graph.nodes.find((node) => node.id === "request-processor-2")).toBeUndefined();
  });

  it("rejects placement when a 2x2 footprint overlaps an occupied footprint cell", () => {
    const state = createState();

    const next = applyGraphCommand(state, {
      type: "PlaceComponent",
      nodeId: "api-gateway-overlap",
      componentType: "api-gateway",
      position: { x: 5, y: 5 }
    });

    expect(next).toBe(state);
    expect(next.graph.nodes.map((node) => node.id)).not.toContain("api-gateway-overlap");
    expect(next.meters.buildBudget).toBe(60);
  });

  it.each([
    ["negative x", "negative-x", { x: -1, y: 1 }],
    ["negative y", "negative-y", { x: 2, y: -1 }],
    ["past grid width", "past-grid-width", { x: 15, y: 1 }],
    ["past grid height", "past-grid-height", { x: 2, y: 8 }]
  ])("rejects placement when a component footprint is %s", (_label, nodeIdSuffix, position) => {
    const state = createState();
    const nodeId = `api-gateway-${nodeIdSuffix}`;

    const next = applyGraphCommand(state, {
      type: "PlaceComponent",
      nodeId,
      componentType: "api-gateway",
      position
    });

    expect(next).toBe(state);
    expect(next.graph.nodes.map((node) => node.id)).not.toContain(nodeId);
    expect(next.meters.buildBudget).toBe(60);
  });

  it("throws when a placement command references a missing component template", () => {
    const state = createGraphGame({
      ...createInput(),
      components: systemGraphContractComponents.filter(
        (component) => component.id !== "api-gateway"
      )
    });

    expect(() =>
      applyGraphCommand(state, {
        type: "PlaceComponent",
        nodeId: "missing-component-template",
        componentType: "api-gateway",
        position: { x: 2, y: 1 }
      })
    ).toThrow("Component template not found: api-gateway");
  });

  it("removes a component with owned ports and connected edges but keeps authored objectives", () => {
    const state = applyGraphCommand(createState(), {
      type: "ConnectPorts",
      edgeId: "edge-extra",
      fromNodeId: "api-gateway-1",
      fromPortId: "request.out",
      toNodeId: "request-processor-1",
      toPortId: "request.in",
      edgeType: "request-flow"
    });

    const next = applyGraphCommand(state, {
      type: "RemoveComponent",
      nodeId: "api-gateway-1"
    });

    expect(next.graph.nodes.map((node) => node.id)).not.toContain("api-gateway-1");
    expect(next.graph.ports.map((port) => port.nodeId)).not.toContain("api-gateway-1");
    expect(next.graph.edges.map((edge) => edge.id)).toEqual(["edge-processor-core"]);
    expect(next.graph.objectives).toEqual(systemGraphContractGraph.objectives);
  });

  it("connects, disconnects, selects, and hovers deterministically", () => {
    const selection: Extract<GraphCommand, { type: "SelectGraphItem" }>["item"] = {
      kind: "node",
      id: "api-gateway-1"
    };
    const hover: Extract<GraphCommand, { type: "SetGraphHover" }>["item"] = {
      kind: "edge",
      id: "edge-extra"
    };
    const commands: readonly GraphCommand[] = [
      {
        type: "ConnectPorts",
        edgeId: "edge-extra",
        fromNodeId: "api-gateway-1",
        fromPortId: "telemetry.out",
        toNodeId: "service-core",
        toPortId: "request.in",
        edgeType: "telemetry"
      },
      { type: "SelectGraphItem", item: selection },
      { type: "SetGraphHover", item: hover },
      { type: "DisconnectEdge", edgeId: "edge-portal-gateway" },
      { type: "ClearGraphSelection" },
      { type: "ClearGraphHover" }
    ];

    const once = commands.reduce(
      (current, command) => applyGraphCommand(current, command),
      createState()
    );
    const twice = commands.reduce(
      (current, command) => applyGraphCommand(current, command),
      createState()
    );

    expect(once.graph.edges.map((edge) => edge.id)).toEqual([
      "edge-gateway-processor",
      "edge-processor-core",
      "edge-extra"
    ]);
    expect(once.editor.selection).toEqual({ kind: "empty", id: "empty" });
    expect(once.editor.hover).toEqual({ kind: "empty", id: "empty" });
    expect(once).toEqual(twice);
  });
});

describe("graph game traversal", () => {
  it("spawns, moves, processes, and resolves a request along the route", () => {
    const started = applyGraphCommand(createState(), {
      type: "StartGraphWave",
      waveId: "wave-route-check"
    });

    const spawned = stepGraphGame(started, []);
    expect(firstRequest(spawned)).toEqual({
      id: "request:wave-route-check:0:0",
      requestId: "request-runner",
      waveId: "wave-route-check",
      status: "active",
      currentNodeId: "incident-portal-1",
      edgeId: "edge-portal-gateway",
      edgeProgress: 0,
      workRemaining: 1,
      createdTick: 0
    });
    expect(spawned.events.map((event) => event.type)).toContain("graph.request-spawned");
    expect(spawned.tick).toBe(1);

    const moved = stepGraphGame(spawned, []);
    expect(firstRequest(moved).edgeProgress).toBe(1);

    let resolved = moved;
    const eventTypes: string[] = [];

    for (let index = 0; index < 10; index += 1) {
      resolved = stepGraphGame(resolved, []);
      eventTypes.push(...resolved.events.map((event) => event.type));
    }

    expect(firstRequest(resolved)).toMatchObject({
      status: "resolved",
      currentNodeId: "service-core",
      workRemaining: 0
    });
    expect(resolved.meters.resolvedRequests).toBe(1);
    expect(eventTypes).toContain("graph.request-processed");
    expect(eventTypes).toContain("graph.request-resolved");
  });

  it("routes active requests through pass-through graph components", () => {
    const validationGateGraph: GraphDef = {
      ...systemGraphContractGraph,
      nodes: [
        ...systemGraphContractGraph.nodes.slice(0, 2),
        {
          id: "validation-gate-1",
          componentType: "validation-gate",
          position: { x: 6, y: 4 },
          size: { width: 2, height: 2 }
        },
        ...systemGraphContractGraph.nodes.slice(2)
      ],
      ports: [
        ...systemGraphContractGraph.ports,
        {
          id: "request.in",
          nodeId: "validation-gate-1",
          type: "request.in",
          direction: "input",
          side: "left",
          label: "Request In"
        },
        {
          id: "request.out",
          nodeId: "validation-gate-1",
          type: "request.out",
          direction: "output",
          side: "right",
          label: "Validated"
        }
      ],
      edges: [
        graphEdge("edge-portal-gateway"),
        {
          id: "edge-gateway-validation",
          fromNodeId: "api-gateway-1",
          fromPortId: "request.out",
          toNodeId: "validation-gate-1",
          toPortId: "request.in",
          edgeType: "request-flow"
        },
        {
          id: "edge-validation-processor",
          fromNodeId: "validation-gate-1",
          fromPortId: "request.out",
          toNodeId: "request-processor-1",
          toPortId: "request.in",
          edgeType: "request-flow"
        },
        graphEdge("edge-processor-core")
      ]
    };
    const started = applyGraphCommand(createState(validationGateGraph), {
      type: "StartGraphWave",
      waveId: "wave-route-check"
    });
    const completed = advance(started, 40);

    expect(completed.phase).toBe("complete");
    expect(completed.requestInstances.map((request) => request.status)).toEqual([
      "resolved",
      "resolved"
    ]);
  });

  it("leaks active requests that reach a graph component with no request-flow output", () => {
    const baseWave = systemGraphContractWaves[0];

    if (baseWave === undefined) {
      throw new Error("Expected graph wave fixture.");
    }

    const state: GraphGameState = {
      ...createGraphGame(createInput()),
      phase: "wave",
      activeWaveId: baseWave.id,
      activeWaveStartedTick: 0,
      tick: 1,
      requestInstances: [
        {
          id: "request:stalled-support",
          requestId: "request-runner",
          waveId: baseWave.id,
          status: "active",
          currentNodeId: "observability-beacon-1",
          edgeProgress: 1,
          workRemaining: 1,
          createdTick: 0
        }
      ],
      graph: {
        ...systemGraphContractGraph,
        nodes: [
          ...systemGraphContractGraph.nodes,
          {
            id: "observability-beacon-1",
            componentType: "observability-beacon",
            position: { x: 10, y: 1 },
            size: { width: 1, height: 1 }
          }
        ]
      }
    };
    const next = stepGraphGame(state, []);

    expect(next.requestInstances[0]?.status).toBe("leaked");
    expect(next.meters.leakedRequests).toBe(1);
    expect(next.events.map((event) => event.type)).toContain("graph.request-leaked");
  });

  it("uses wave-relative spawn ticks and interval spacing", () => {
    const baseWave = systemGraphContractWaves[0];

    if (baseWave === undefined) {
      throw new Error("Expected graph wave fixture.");
    }

    const delayedWave: GraphWaveDef = {
      ...baseWave,
      spawnSchedule: [
        {
          tick: 0,
          requestId: "request-runner",
          portalNodeId: "incident-portal-1",
          count: 2,
          intervalTicks: 2
        }
      ]
    };
    const state = createGraphGame({
      ...createInput(),
      waves: [delayedWave]
    });
    const delayedSetup = advance(state, 3);

    const started = applyGraphCommand(delayedSetup, {
      type: "StartGraphWave",
      waveId: "wave-route-check"
    });
    const firstSpawn = stepGraphGame(started, []);
    const betweenSpawns = stepGraphGame(firstSpawn, []);
    const secondSpawn = stepGraphGame(betweenSpawns, []);

    expect(firstSpawn.requestInstances.map((request) => request.id)).toEqual([
      "request:wave-route-check:0:0"
    ]);
    expect(firstSpawn.requestInstances[0]?.createdTick).toBe(3);
    expect(betweenSpawns.requestInstances.map((request) => request.id)).toEqual([
      "request:wave-route-check:0:0"
    ]);
    expect(secondSpawn.requestInstances.map((request) => request.id)).toEqual([
      "request:wave-route-check:0:0",
      "request:wave-route-check:0:1"
    ]);
    expect(secondSpawn.requestInstances[1]?.createdTick).toBe(5);
  });

  it("ends the final wave after every spawned request settles", () => {
    const started = applyGraphCommand(createState(), {
      type: "StartGraphWave",
      waveId: "wave-route-check"
    });
    const completed = advance(started, 40);

    expect(completed.phase).toBe("complete");
    expect(completed.activeWaveId).toBeUndefined();
    expect(completed.requestInstances.map((request) => request.status)).toEqual([
      "resolved",
      "resolved"
    ]);
  });

  it("enters defeat immediately when a leaked request drops service core health to zero", () => {
    const baseWave = systemGraphContractWaves[0];

    if (baseWave === undefined) {
      throw new Error("Expected graph wave fixture.");
    }

    const delayedWave: GraphWaveDef = {
      ...baseWave,
      spawnSchedule: [
        {
          tick: 100,
          requestId: "request-runner",
          portalNodeId: "incident-portal-1",
          count: 1,
          intervalTicks: 1
        }
      ]
    };
    const state: GraphGameState = {
      ...createGraphGame({ ...createInput(), waves: [delayedWave] }),
      phase: "wave",
      activeWaveId: delayedWave.id,
      activeWaveStartedTick: 0,
      tick: 1,
      meters: {
        serviceCoreHealth: 1,
        buildBudget: 60,
        resolvedRequests: 0,
        leakedRequests: 0
      },
      requestInstances: [
        {
          id: "request:leak-now",
          requestId: "request-runner",
          waveId: delayedWave.id,
          status: "active",
          currentNodeId: "service-core",
          edgeProgress: 1,
          workRemaining: 1,
          createdTick: 0
        }
      ]
    };

    const defeated = stepGraphGame(state, []);

    expect(defeated.phase).toBe("defeat");
    expect(defeated.activeWaveId).toBeUndefined();
    expect(defeated.activeWaveStartedTick).toBeUndefined();
    expect(defeated.meters.serviceCoreHealth).toBe(0);
    expect(defeated.meters.leakedRequests).toBe(1);
    expect(graphSnapshot(defeated).phase).toBe("defeat");
    expect(validateGraphSimSnapshot(graphSnapshot(defeated)).ok).toBe(true);
  });
});

describe("graph game wave gating", () => {
  it.each([
    "missing-entry-to-core-route",
    "incompatible-port-edge",
    "cycle-request-flow",
    "unsupported-fanout"
  ])("blocks StartGraphWave for %s", (code) => {
    const blocked = applyGraphCommand(createState(graphValidationCase(code)), {
      type: "StartGraphWave",
      waveId: "wave-route-check"
    });
    const snapshot = graphSnapshot(blocked);
    const blockingWarning = snapshot.preview.warnings.find((warning) => warning.code === code);

    expect(blocked.phase).toBe("setup");
    expect(blocked.activeWaveId).toBeUndefined();
    expect(blockingWarning?.blocksWaveStart).toBe(true);
    expect(blocked.events).toEqual([
      {
        tick: 0,
        type: "graph.wave-start-blocked",
        waveId: "wave-route-check",
        warningIds: expect.arrayContaining([blockingWarning?.id])
      }
    ]);
    expect(validateGraphSimSnapshot(snapshot).ok).toBe(true);
  });
});
