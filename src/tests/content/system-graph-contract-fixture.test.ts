import { describe, expect, it } from "vitest";

import {
  systemGraphCompatibilityExamples,
  systemGraphContractComponents,
  systemGraphContractEditorState,
  systemGraphContractGraph,
  systemGraphContractPreview,
  systemGraphContractRequests,
  systemGraphContractThreatTraits,
  systemGraphContractValidationCases,
  systemGraphContractWarnings,
  systemGraphContractWaves,
  systemGraphTraversalFixture
} from "@content/system-graph-contract-fixture";
import {
  validateComponentDef,
  validateGraphDef,
  validateGraphEditorState,
  validateGraphPreview,
  validateGraphRequestDef,
  validateGraphWarning,
  validateGraphWaveDef,
  validateThreatTraitDef
} from "@content/schemas";

function expectGraphReferencesToResolve(graph: typeof systemGraphContractGraph) {
  const nodeIds = new Set(graph.nodes.map((node) => node.id));
  const portKeys = new Set(graph.ports.map((port) => `${port.nodeId}:${port.id}`));
  const requestIds = new Set(systemGraphContractRequests.map((request) => request.id));

  for (const port of graph.ports) {
    expect(nodeIds.has(port.nodeId)).toBe(true);
  }

  for (const edge of graph.edges) {
    expect(nodeIds.has(edge.fromNodeId)).toBe(true);
    expect(nodeIds.has(edge.toNodeId)).toBe(true);
    expect(portKeys.has(`${edge.fromNodeId}:${edge.fromPortId}`)).toBe(true);
    expect(portKeys.has(`${edge.toNodeId}:${edge.toPortId}`)).toBe(true);
  }

  for (const objective of graph.objectives) {
    expect(nodeIds.has(objective.nodeId)).toBe(true);
  }

  for (const wave of systemGraphContractWaves) {
    for (const spawn of wave.spawnSchedule) {
      expect(requestIds.has(spawn.requestId)).toBe(true);
      expect(graph.incidentPortals).toContain(spawn.portalNodeId);
    }
  }
}

function componentById(componentId: string) {
  return systemGraphContractComponents.find((component) => component.id === componentId);
}

describe("system graph contract fixture", () => {
  it("is valid schema-backed graph contract content", () => {
    expect(validateGraphDef(systemGraphContractGraph).ok).toBe(true);
    expect(validateGraphPreview(systemGraphContractPreview).ok).toBe(true);
    expect(validateGraphEditorState(systemGraphContractEditorState).ok).toBe(true);

    for (const component of systemGraphContractComponents) {
      expect(validateComponentDef(component).ok).toBe(true);
    }

    for (const threat of systemGraphContractThreatTraits) {
      expect(validateThreatTraitDef(threat).ok).toBe(true);
    }

    for (const request of systemGraphContractRequests) {
      expect(validateGraphRequestDef(request).ok).toBe(true);
    }

    for (const wave of systemGraphContractWaves) {
      expect(validateGraphWaveDef(wave).ok).toBe(true);
    }

    for (const warning of systemGraphContractWarnings) {
      expect(validateGraphWarning(warning).ok).toBe(true);
    }
  });

  it("defines the first graph route as Incident Portal to API Gateway to Request Processor to Service Core", () => {
    const route = systemGraphContractPreview.routes.find(
      (candidate) => candidate.id === "route-first-request-path"
    );

    expect(route?.nodeIds).toEqual([
      "incident-portal-1",
      "api-gateway-1",
      "request-processor-1",
      "service-core"
    ]);
    expect(route?.status).toBe("valid");
  });

  it("keeps authored topology owned by GraphDef and runtime state out of graph nodes", () => {
    for (const node of systemGraphContractGraph.nodes) {
      expect(Object.keys(node).sort()).toEqual(["componentType", "id", "position", "size"]);
    }

    const apiGatewayPorts = systemGraphContractGraph.ports.filter(
      (port) => port.nodeId === "api-gateway-1"
    );
    expect(apiGatewayPorts.map((port) => port.id).sort()).toEqual(["request.in", "request.out"]);
  });

  it("covers every component in the dependency matrix", () => {
    expect(systemGraphContractComponents.map((component) => component.id).sort()).toEqual([
      "api-gateway",
      "cache-kiosk",
      "dead-letter-trap",
      "durable-vault",
      "incident-portal",
      "load-balancer-gate",
      "observability-beacon",
      "request-processor",
      "request-queue",
      "service-core",
      "validation-gate"
    ]);
  });

  it("keeps component downstream contracts connectable by authored ports", () => {
    expect(componentById("api-gateway")?.allowedDownstream).toEqual([
      "validation-gate",
      "load-balancer-gate",
      "request-queue",
      "request-processor",
      "cache-kiosk"
    ]);

    const requestProcessorPorts = componentById("request-processor")?.ports ?? [];
    const durableVaultPorts = componentById("durable-vault")?.ports ?? [];

    expect(requestProcessorPorts).toContainEqual(
      expect.objectContaining({ type: "write.out", direction: "output" })
    );
    expect(durableVaultPorts).toContainEqual(
      expect.objectContaining({ type: "write.in", direction: "input" })
    );
    expect(durableVaultPorts).toContainEqual(
      expect.objectContaining({ type: "ack.out", direction: "output" })
    );

    for (const upstreamType of componentById("observability-beacon")?.allowedUpstream ?? []) {
      expect(componentById(upstreamType)?.ports).toContainEqual(
        expect.objectContaining({ type: "telemetry.out", direction: "output" })
      );
    }
  });

  it("covers SG001 validation case requirements without implementing validators", () => {
    const warningIds = new Set(systemGraphContractWarnings.map((warning) => warning.id));

    expect(systemGraphContractValidationCases.map((testCase) => testCase.id).sort()).toEqual([
      "cycle-request-flow",
      "incompatible-port-edge",
      "missing-entry-to-core-route",
      "unsupported-fanout"
    ]);
    expect(
      systemGraphContractValidationCases.every((testCase) =>
        warningIds.has(testCase.expectedWarningId)
      )
    ).toBe(true);

    for (const testCase of systemGraphContractValidationCases) {
      expect(validateGraphDef(testCase.graph).ok).toBe(true);
      expectGraphReferencesToResolve(testCase.graph);
    }
  });

  it("keeps graph references aligned across nodes, ports, edges, waves, and objectives", () => {
    expectGraphReferencesToResolve(systemGraphContractGraph);
  });

  it("keeps warning targets aligned with the graph that demonstrates each warning", () => {
    for (const warning of systemGraphContractWarnings) {
      const target = warning.target;

      if (!target || (target.kind !== "node" && target.kind !== "edge")) {
        continue;
      }

      const graphs = [
        systemGraphContractGraph,
        ...systemGraphContractValidationCases
          .filter((testCase) => testCase.expectedWarningId === warning.id)
          .map((testCase) => testCase.graph)
      ];

      expect(
        graphs.some((graph) => {
          const targets =
            target.kind === "node"
              ? graph.nodes.map((node) => node.id)
              : graph.edges.map((edge) => edge.id);

          return targets.includes(target.id);
        })
      ).toBe(true);
    }
  });

  it("points fanout warnings at the node that owns the extra outgoing edge", () => {
    const warning = systemGraphContractWarnings.find(
      (candidate) => candidate.id === "warning-unsupported-fanout"
    );
    const testCase = systemGraphContractValidationCases.find(
      (candidate) => candidate.id === "unsupported-fanout"
    );
    const fanoutEdge = testCase?.graph.edges.find((edge) => edge.id === "edge-fanout-example");

    expect(warning?.target).toEqual({ kind: "node", id: fanoutEdge?.fromNodeId });
  });

  it("keeps incompatible-edge validation focused on port compatibility", () => {
    const testCase = systemGraphContractValidationCases.find(
      (candidate) => candidate.id === "incompatible-port-edge"
    );

    expect(testCase?.graph.edges.map((edge) => edge.id)).toEqual([
      ...systemGraphContractGraph.edges.map((edge) => edge.id),
      "edge-invalid-example"
    ]);
  });

  it("documents compatible and incompatible port examples", () => {
    expect(systemGraphCompatibilityExamples).toContainEqual({
      fromType: "request.out",
      toType: "request.in",
      compatible: true
    });
    expect(systemGraphCompatibilityExamples).toContainEqual({
      fromType: "insight.out",
      toType: "telemetry.in",
      compatible: false
    });
  });

  it("documents warning severities and wave-start gating", () => {
    expect(systemGraphContractWarnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ severity: "hard-block", blocksWaveStart: true }),
        expect.objectContaining({ severity: "invalid", blocksWaveStart: true }),
        expect.objectContaining({ severity: "risky", blocksWaveStart: false }),
        expect.objectContaining({ severity: "info", blocksWaveStart: false })
      ])
    );
  });

  it("defines deterministic traversal expectations as fixture data only", () => {
    expect(systemGraphTraversalFixture.tickOrder).toEqual([
      "spawn",
      "enter-node",
      "choose-edge",
      "move-edge",
      "enter-node",
      "process",
      "resolve"
    ]);
    expect(systemGraphTraversalFixture.expectedNodeVisitOrder).toEqual([
      "incident-portal-1",
      "api-gateway-1",
      "request-processor-1",
      "service-core"
    ]);
  });
});
