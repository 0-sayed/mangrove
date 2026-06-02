import { describe, expect, it } from "vitest";

import {
  systemGraphCompatibilityExamples,
  systemGraphContractComponents,
  systemGraphContractGraph,
  systemGraphContractValidationCases,
  systemGraphContractWaves
} from "@content/system-graph-contract-fixture";
import { validateGraphPreview } from "@content/schemas";
import {
  isGraphPortCompatible,
  validateComponentCatalog,
  validateGraphForWaveStart
} from "@sim/graph-validation";
import type {
  ComponentDef,
  GraphDef,
  GraphEdgeDef,
  GraphNodeDef,
  GraphWaveDef
} from "@content/schemas";

function requireValue<T>(value: T | undefined, label: string): T {
  expect(value, label).toBeDefined();

  if (value === undefined) {
    throw new Error(label);
  }

  return value;
}

function graphNode(nodeId: string): GraphNodeDef {
  return requireValue(
    systemGraphContractGraph.nodes.find((node) => node.id === nodeId),
    `node ${nodeId} exists`
  );
}

function graphEdge(edgeId: string): GraphEdgeDef {
  return requireValue(
    systemGraphContractGraph.edges.find((edge) => edge.id === edgeId),
    `edge ${edgeId} exists`
  );
}

const firstGraphWave: GraphWaveDef = requireValue(systemGraphContractWaves[0], "first wave exists");

describe("graph validation", () => {
  it("matches the documented port compatibility examples", () => {
    for (const example of systemGraphCompatibilityExamples) {
      expect(isGraphPortCompatible(example.fromType, example.toType)).toBe(example.compatible);
    }
  });

  it("warns when component dependencies reference unknown component types", () => {
    const apiGateway = systemGraphContractComponents.find(
      (component) => component.id === "api-gateway"
    );

    const dependency = apiGateway?.dependencies[0];

    if (apiGateway === undefined || dependency === undefined) {
      throw new Error("api-gateway dependency fixture is required");
    }

    const invalidCatalog: readonly ComponentDef[] = [
      {
        ...apiGateway,
        dependencies: [
          {
            ...dependency,
            requiredComponentTypes: ["request-processor"]
          }
        ]
      }
    ];

    expect(validateComponentCatalog(systemGraphContractComponents).preview.warnings).toEqual([]);

    const result = validateComponentCatalog(invalidCatalog);
    const unknownDependencyWarning = result.preview.warnings.find(
      (warning) => warning.code === "unknown-component-dependency"
    );

    expect(result.canStartWave).toBe(false);
    expect(unknownDependencyWarning).toBeDefined();
    expect(unknownDependencyWarning?.blocksWaveStart).toBe(true);
  });

  it("allows the valid SG001 route to start", () => {
    const result = validateGraphForWaveStart({
      graph: systemGraphContractGraph,
      components: systemGraphContractComponents,
      wave: firstGraphWave
    });

    expect(result.canStartWave).toBe(true);
    expect(result.preview.routes[0]?.nodeIds).toEqual([
      "incident-portal-1",
      "api-gateway-1",
      "request-processor-1",
      "service-core"
    ]);
    expect(result.preview.warnings.filter((warning) => warning.blocksWaveStart)).toEqual([]);
  });

  it("blocks when the selected wave required graph shape is missing", () => {
    const queueRequiredWave: GraphWaveDef = {
      ...firstGraphWave,
      id: "wave-queue-required",
      preview: {
        ...firstGraphWave.preview,
        requiredGraphShape: ["incident-portal", "api-gateway", "request-queue", "service-core"]
      }
    };

    const result = validateGraphForWaveStart({
      graph: systemGraphContractGraph,
      components: systemGraphContractComponents,
      wave: queueRequiredWave
    });

    expect(result.canStartWave).toBe(false);
    expect(result.preview.routes[0]?.nodeIds).toEqual(["incident-portal-1"]);
    expect(result.preview.warnings.map((warning) => warning.code)).toContain(
      "missing-entry-to-core-route"
    );
  });

  it("finds a later valid route shape after an earlier branch reaches the same node", () => {
    const reconvergingGraph: GraphDef = {
      ...systemGraphContractGraph,
      nodes: [
        graphNode("incident-portal-1"),
        graphNode("api-gateway-1"),
        {
          id: "load-balancer-1",
          componentType: "load-balancer-gate",
          position: { x: 6, y: 4 },
          size: { width: 2, height: 2 }
        },
        {
          id: "cache-kiosk-1",
          componentType: "cache-kiosk",
          position: { x: 8, y: 1 },
          size: { width: 2, height: 2 }
        },
        graphNode("request-processor-1"),
        graphNode("service-core")
      ],
      ports: [
        ...systemGraphContractGraph.ports,
        {
          id: "request.in",
          nodeId: "load-balancer-1",
          type: "request.in",
          direction: "input",
          side: "left",
          label: "Request In"
        },
        {
          id: "out-a",
          nodeId: "load-balancer-1",
          type: "request.out",
          direction: "output",
          side: "right",
          label: "Branch A"
        },
        {
          id: "out-b",
          nodeId: "load-balancer-1",
          type: "request.out",
          direction: "output",
          side: "bottom",
          label: "Branch B"
        },
        {
          id: "request.in",
          nodeId: "cache-kiosk-1",
          type: "request.in",
          direction: "input",
          side: "left",
          label: "Request In"
        },
        {
          id: "hit.out",
          nodeId: "cache-kiosk-1",
          type: "hit.out",
          direction: "output",
          side: "right",
          label: "Hit"
        }
      ],
      edges: [
        graphEdge("edge-portal-gateway"),
        {
          id: "edge-gateway-load-balancer",
          fromNodeId: "api-gateway-1",
          fromPortId: "request.out",
          toNodeId: "load-balancer-1",
          toPortId: "request.in",
          edgeType: "request-flow"
        },
        {
          id: "edge-lb-a-cache",
          fromNodeId: "load-balancer-1",
          fromPortId: "out-a",
          toNodeId: "cache-kiosk-1",
          toPortId: "request.in",
          edgeType: "request-flow"
        },
        {
          id: "edge-cache-core",
          fromNodeId: "cache-kiosk-1",
          fromPortId: "hit.out",
          toNodeId: "service-core",
          toPortId: "request.in",
          edgeType: "request-flow"
        },
        {
          id: "edge-lb-b-processor",
          fromNodeId: "load-balancer-1",
          fromPortId: "out-b",
          toNodeId: "request-processor-1",
          toPortId: "request.in",
          edgeType: "request-flow"
        },
        graphEdge("edge-processor-core")
      ]
    };

    const result = validateGraphForWaveStart({
      graph: reconvergingGraph,
      components: systemGraphContractComponents,
      wave: firstGraphWave
    });

    expect(result.canStartWave).toBe(true);
    expect(result.preview.routes[0]?.nodeIds).toEqual([
      "incident-portal-1",
      "api-gateway-1",
      "load-balancer-1",
      "request-processor-1",
      "service-core"
    ]);
  });

  it("returns a schema-valid blocked route preview when the required route is missing", () => {
    const missingRouteCase = requireValue(
      systemGraphContractValidationCases.find(
        (testCase) => testCase.id === "missing-entry-to-core-route"
      ),
      "missing route validation case exists"
    );
    const result = validateGraphForWaveStart({
      graph: missingRouteCase.graph,
      components: systemGraphContractComponents,
      wave: firstGraphWave
    });

    expect(result.canStartWave).toBe(false);
    expect(result.preview.routes[0]?.nodeIds.length).toBeGreaterThanOrEqual(1);
    expect(validateGraphPreview(result.preview).ok).toBe(true);
  });

  it("blocks wave start when a graph node dependency has no matching component in the graph", () => {
    const graphMissingEntryDependency: GraphDef = {
      ...systemGraphContractGraph,
      nodes: systemGraphContractGraph.nodes.filter(
        (node) => node.componentType !== "incident-portal"
      ),
      ports: systemGraphContractGraph.ports.filter((port) => port.nodeId !== "incident-portal-1"),
      edges: []
    };
    const result = validateGraphForWaveStart({
      graph: graphMissingEntryDependency,
      components: systemGraphContractComponents,
      wave: firstGraphWave
    });
    const dependencyWarning = result.preview.warnings.find(
      (warning) => warning.code === "missing-component-dependency"
    );

    expect(result.canStartWave).toBe(false);
    expect(dependencyWarning).toBeDefined();
    expect(dependencyWarning?.target).toEqual({ kind: "node", id: "api-gateway-1" });
    expect(dependencyWarning?.blocksWaveStart).toBe(true);
  });

  it("keeps risky missing component dependencies non-blocking", () => {
    const componentsWithRiskyDependency: readonly ComponentDef[] =
      systemGraphContractComponents.map((component) =>
        component.id === "request-processor"
          ? {
              ...component,
              dependencies: [
                ...component.dependencies,
                {
                  id: "optional-vault",
                  label: "Optional durable vault",
                  requiredComponentTypes: ["durable-vault"],
                  severity: "risky",
                  invalidState: "Writes have no durable backing."
                }
              ]
            }
          : component
      );

    const result = validateGraphForWaveStart({
      graph: systemGraphContractGraph,
      components: componentsWithRiskyDependency,
      wave: firstGraphWave
    });
    const dependencyWarning = result.preview.warnings.find(
      (warning) =>
        warning.id === "warning-request-processor-1-optional-vault-missing-component-dependency"
    );

    expect(result.canStartWave).toBe(true);
    expect(dependencyWarning).toBeDefined();
    expect(dependencyWarning?.severity).toBe("risky");
    expect(dependencyWarning?.blocksWaveStart).toBe(false);
  });

  it("does not apply downstream component validation to non-request edges", () => {
    const graphWithTelemetryEdge: GraphDef = {
      ...systemGraphContractGraph,
      nodes: [
        ...systemGraphContractGraph.nodes,
        {
          id: "observability-beacon-1",
          componentType: "observability-beacon",
          position: { x: 10, y: 1 },
          size: { width: 1, height: 1 }
        }
      ],
      ports: [
        ...systemGraphContractGraph.ports,
        {
          id: "telemetry.out",
          nodeId: "request-processor-1",
          type: "telemetry.out",
          direction: "output",
          side: "top",
          label: "Telemetry"
        },
        {
          id: "telemetry.in",
          nodeId: "observability-beacon-1",
          type: "telemetry.in",
          direction: "input",
          side: "left",
          label: "Telemetry In"
        }
      ],
      edges: [
        ...systemGraphContractGraph.edges,
        {
          id: "edge-processor-observability",
          fromNodeId: "request-processor-1",
          fromPortId: "telemetry.out",
          toNodeId: "observability-beacon-1",
          toPortId: "telemetry.in",
          edgeType: "telemetry"
        }
      ]
    };

    const result = validateGraphForWaveStart({
      graph: graphWithTelemetryEdge,
      components: systemGraphContractComponents,
      wave: firstGraphWave
    });

    expect(result.canStartWave).toBe(true);
    expect(result.preview.warnings.map((warning) => warning.code)).not.toContain(
      "disallowed-downstream-component"
    );
  });

  it("blocks documented invalid validation cases", () => {
    const expectedCodesByCase = new Map([
      ["missing-entry-to-core-route", "missing-entry-to-core-route"],
      ["incompatible-port-edge", "incompatible-port-edge"],
      ["cycle-request-flow", "cycle-request-flow"],
      ["unsupported-fanout", "unsupported-fanout"]
    ]);

    for (const testCase of systemGraphContractValidationCases) {
      const result = validateGraphForWaveStart({
        graph: testCase.graph,
        components: systemGraphContractComponents,
        wave: firstGraphWave
      });

      expect(result.canStartWave).toBe(false);
      expect(result.preview.warnings.map((warning) => warning.code)).toContain(
        expectedCodesByCase.get(testCase.id)
      );
    }
  });
});
