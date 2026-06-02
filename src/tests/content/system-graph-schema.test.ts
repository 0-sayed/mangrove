import { describe, expect, it } from "vitest";

import {
  validateComponentDef,
  validateGraphCommand,
  validateGraphDef,
  validateGraphEditorState,
  validateGraphPreview,
  validateGraphRequestDef,
  validateGraphSimEvent,
  validateGraphSimSnapshot,
  validateGraphWarning,
  validateGraphWaveDef,
  validateThreatTraitDef
} from "@content/schemas";

const apiGatewayComponent = {
  id: "api-gateway",
  displayName: "API Gateway",
  family: "ingress",
  cost: 20,
  footprint: { width: 2, height: 2 },
  ports: [
    {
      id: "request.in",
      type: "request.in",
      direction: "input",
      side: "left",
      label: "Request In"
    },
    {
      id: "request.out",
      type: "request.out",
      direction: "output",
      side: "right",
      label: "Request Out"
    }
  ],
  allowedUpstream: ["incident-portal"],
  allowedDownstream: ["request-processor"],
  dependencies: [
    {
      id: "entry-route",
      label: "Entry route exists",
      requiredComponentTypes: ["incident-portal"],
      severity: "hard-block",
      invalidState: "No playable ingress."
    }
  ],
  stats: {},
  softwareShadow: "Ingress/API boundary"
};

const validGraph = {
  id: "graph-first-request-path-contract",
  grid: { width: 16, height: 9, cellSize: 64 },
  nodes: [
    {
      id: "incident-portal-1",
      componentType: "incident-portal",
      position: { x: 1, y: 4 },
      size: { width: 1, height: 1 }
    },
    {
      id: "api-gateway-1",
      componentType: "api-gateway",
      position: { x: 4, y: 4 },
      size: { width: 2, height: 2 }
    },
    {
      id: "request-processor-1",
      componentType: "request-processor",
      position: { x: 8, y: 4 },
      size: { width: 2, height: 2 }
    },
    {
      id: "service-core",
      componentType: "service-core",
      position: { x: 12, y: 4 },
      size: { width: 2, height: 2 }
    }
  ],
  ports: [
    {
      id: "request.out",
      nodeId: "incident-portal-1",
      type: "request.out",
      direction: "output",
      side: "right",
      label: "Requests"
    },
    {
      id: "request.in",
      nodeId: "api-gateway-1",
      type: "request.in",
      direction: "input",
      side: "left",
      label: "Request In"
    },
    {
      id: "request.out",
      nodeId: "api-gateway-1",
      type: "request.out",
      direction: "output",
      side: "right",
      label: "Request Out"
    },
    {
      id: "request.in",
      nodeId: "request-processor-1",
      type: "request.in",
      direction: "input",
      side: "left",
      label: "Request In"
    },
    {
      id: "request.out",
      nodeId: "request-processor-1",
      type: "request.out",
      direction: "output",
      side: "right",
      label: "Request Out"
    },
    {
      id: "request.in",
      nodeId: "service-core",
      type: "request.in",
      direction: "input",
      side: "left",
      label: "Safe Requests"
    }
  ],
  edges: [
    {
      id: "edge-portal-gateway",
      fromNodeId: "incident-portal-1",
      fromPortId: "request.out",
      toNodeId: "api-gateway-1",
      toPortId: "request.in",
      edgeType: "request-flow"
    },
    {
      id: "edge-gateway-processor",
      fromNodeId: "api-gateway-1",
      fromPortId: "request.out",
      toNodeId: "request-processor-1",
      toPortId: "request.in",
      edgeType: "request-flow"
    },
    {
      id: "edge-processor-core",
      fromNodeId: "request-processor-1",
      fromPortId: "request.out",
      toNodeId: "service-core",
      toPortId: "request.in",
      edgeType: "request-flow"
    }
  ],
  incidentPortals: ["incident-portal-1"],
  serviceCore: "service-core",
  objectives: [
    {
      id: "objective-entry",
      nodeId: "incident-portal-1",
      kind: "incident-portal",
      requiredForWaveStart: true
    },
    {
      id: "objective-core",
      nodeId: "service-core",
      kind: "service-core",
      requiredForWaveStart: true
    }
  ],
  terrain: []
};

describe("system graph schemas", () => {
  it("accepts valid graph contract objects", () => {
    expect(validateComponentDef(apiGatewayComponent).ok).toBe(true);
    expect(
      validateThreatTraitDef({
        id: "normal-request",
        displayName: "Normal Request",
        pressure: "Basic request flow",
        expectedCounterComponentType: "request-processor",
        failureMode: "Traffic reaches the objective unresolved."
      }).ok
    ).toBe(true);
    expect(
      validateGraphRequestDef({
        id: "request-runner",
        kind: "request-runner",
        workCost: 1,
        traversalSpeed: 1,
        reward: 2,
        leakDamage: 1,
        threatTraits: ["normal-request"],
        softwareShadow: "Basic service request"
      }).ok
    ).toBe(true);
    expect(validateGraphDef(validGraph).ok).toBe(true);
    expect(
      validateGraphWaveDef({
        id: "wave-route-check",
        displayName: "Route Check",
        preview: {
          pressure: "low",
          hint: "Connect the request path before starting.",
          requiredGraphShape: [
            "incident-portal",
            "api-gateway",
            "request-processor",
            "service-core"
          ]
        },
        spawnSchedule: [
          {
            tick: 0,
            requestId: "request-runner",
            portalNodeId: "incident-portal-1",
            count: 2,
            intervalTicks: 24
          }
        ],
        buildCountdownTicks: 0,
        recapId: "law-explicit-request-paths"
      }).ok
    ).toBe(true);
    expect(
      validateGraphWarning({
        id: "warning-missing-route",
        severity: "hard-block",
        code: "missing-entry-to-core-route",
        message:
          "Connect Incident Portal to Service Core through API Gateway and Request Processor.",
        target: { kind: "route", id: "required-route:first-request-path" },
        blocksWaveStart: true
      }).ok
    ).toBe(true);
    expect(
      validateGraphPreview({
        routes: [
          {
            id: "route-first-request-path",
            portalNodeId: "incident-portal-1",
            objectiveNodeId: "service-core",
            nodeIds: ["incident-portal-1", "api-gateway-1", "request-processor-1", "service-core"],
            edgeIds: ["edge-portal-gateway", "edge-gateway-processor", "edge-processor-core"],
            status: "valid"
          }
        ],
        warnings: []
      }).ok
    ).toBe(true);
    expect(
      validateGraphEditorState({
        mode: "inspect",
        selection: { kind: "node", id: "api-gateway-1" },
        hover: { kind: "empty", id: "empty" },
        camera: { pan: { x: 0, y: 0 }, zoom: 1 },
        routePreviewEnabled: true
      }).ok
    ).toBe(true);
  });

  it("rejects structurally invalid graph contract objects", () => {
    expect(
      validateGraphDef({ ...validGraph, grid: { width: 0, height: 9, cellSize: 64 } }).ok
    ).toBe(false);
    expect(
      validateGraphDef({
        ...validGraph,
        nodes: [
          {
            ...validGraph.nodes[0],
            position: { x: 1.5, y: 4 }
          },
          ...validGraph.nodes.slice(1)
        ]
      }).ok
    ).toBe(false);
    expect(
      validateGraphDef({
        ...validGraph,
        edges: [{ ...validGraph.edges[0], edgeType: "spaghetti" }]
      }).ok
    ).toBe(false);
    expect(
      validateGraphWarning({
        id: "warning-weak-branch",
        severity: "fatal",
        code: "weak-branch",
        message: "Branch is weak.",
        blocksWaveStart: true
      }).ok
    ).toBe(false);
    expect(
      validateGraphEditorState({ mode: "build", camera: { pan: { x: 0, y: 0 }, zoom: 0 } }).ok
    ).toBe(false);
  });

  it("accepts graph simulator runtime commands, snapshots, and events", () => {
    expect(
      validateGraphCommand({
        type: "ConnectPorts",
        edgeId: "edge-new",
        fromNodeId: "incident-portal-1",
        fromPortId: "request.out",
        toNodeId: "api-gateway-1",
        toPortId: "request.in",
        edgeType: "request-flow"
      }).ok
    ).toBe(true);
    expect(
      validateGraphSimSnapshot({
        tick: 3,
        phase: "wave",
        meters: {
          serviceCoreHealth: 20,
          buildBudget: 10,
          resolvedRequests: 1,
          leakedRequests: 0
        },
        graph: validGraph,
        preview: { routes: [], warnings: [] },
        editor: {
          mode: "inspect",
          selection: { kind: "empty", id: "empty" },
          hover: { kind: "empty", id: "empty" },
          camera: { pan: { x: 0, y: 0 }, zoom: 1 },
          routePreviewEnabled: true
        },
        requests: [
          {
            id: "request:wave-route-check:0:0",
            requestId: "request-runner",
            waveId: "wave-route-check",
            status: "active",
            currentNodeId: "incident-portal-1",
            edgeId: "edge-portal-gateway",
            edgeProgress: 0.5,
            workRemaining: 1,
            createdTick: 0
          }
        ],
        componentStates: [
          {
            nodeId: "request-processor-1",
            status: "idle",
            cooldownRemainingTicks: 0,
            queueDepth: 0
          }
        ],
        activeWaveId: "wave-route-check",
        events: []
      }).ok
    ).toBe(true);
    expect(
      validateGraphSimEvent({
        tick: 0,
        type: "graph.wave-start-blocked",
        waveId: "wave-route-check",
        warningIds: ["warning-missing-route"]
      }).ok
    ).toBe(true);
  });

  it("rejects structurally invalid graph simulator runtime objects", () => {
    expect(validateGraphCommand({ type: "PlaceComponent", componentType: "api-gateway" }).ok).toBe(
      false
    );
    expect(
      validateGraphSimSnapshot({
        tick: 0,
        phase: "setup",
        meters: { serviceCoreHealth: -1, buildBudget: 0, resolvedRequests: 0, leakedRequests: 0 }
      }).ok
    ).toBe(false);
    expect(
      validateGraphSimEvent({
        tick: 0,
        type: "graph.request-resolved",
        requestInstanceId: "request-1",
        nodeId: "service-core",
        reward: -1
      }).ok
    ).toBe(false);
    expect(
      validateGraphSimEvent({
        tick: 0,
        type: "graph.request-leaked",
        requestInstanceId: "request-1",
        nodeId: "service-core",
        damage: -1
      }).ok
    ).toBe(false);
  });
});
