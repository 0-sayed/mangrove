import type {
  ComponentDef,
  GraphDef,
  GraphEdgeDef,
  GraphPreview,
  GraphWarning,
  GraphWaveDef,
  PortDef
} from "@content/schemas";

const COMPATIBLE_INPUTS_BY_OUTPUT: Readonly<Record<string, readonly string[]>> = {
  "request.out": ["request.in"],
  "hit.out": ["request.in"],
  "miss.out": ["request.in", "read.in"],
  "reject.out": ["reject.in"],
  "write.out": ["write.in"],
  "read.out": ["read.in"],
  "ack.out": ["ack.in"],
  "telemetry.out": ["telemetry.in"],
  "insight.out": []
};

export interface GraphValidationInput {
  readonly graph: GraphDef;
  readonly components: readonly ComponentDef[];
  readonly wave: GraphWaveDef;
}

export interface GraphValidationResult {
  readonly canStartWave: boolean;
  readonly preview: GraphPreview;
}

interface RouteCandidate {
  readonly nodeIds: readonly string[];
  readonly edgeIds: readonly string[];
  readonly routeShapeIndex: number;
}

function warning(
  id: string,
  severity: GraphWarning["severity"],
  code: string,
  message: string,
  target: GraphWarning["target"],
  blocksWaveStart: boolean
): GraphWarning {
  return {
    id,
    severity,
    code,
    message,
    ...(target === undefined ? {} : { target }),
    blocksWaveStart
  };
}

function componentById(components: readonly ComponentDef[]): ReadonlyMap<string, ComponentDef> {
  return new Map(components.map((component) => [component.id, component]));
}

function portKey(nodeId: string, portId: string): string {
  return `${nodeId}:${portId}`;
}

function portsByKey(graph: GraphDef): ReadonlyMap<string, PortDef> {
  return new Map(graph.ports.map((port) => [portKey(port.nodeId, port.id), port]));
}

function nodesById(graph: GraphDef): ReadonlySet<string> {
  return new Set(graph.nodes.map((node) => node.id));
}

function nodeComponentType(graph: GraphDef, nodeId: string): string | undefined {
  return graph.nodes.find((node) => node.id === nodeId)?.componentType;
}

function sortedRequestFlowEdges(graph: GraphDef): readonly GraphEdgeDef[] {
  return graph.edges
    .filter((edge) => edge.edgeType === "request-flow")
    .sort((left, right) => left.id.localeCompare(right.id));
}

function outgoingRequestFlowEdgesByNode(
  graph: GraphDef
): ReadonlyMap<string, readonly GraphEdgeDef[]> {
  const outgoing = new Map<string, GraphEdgeDef[]>();

  for (const edge of sortedRequestFlowEdges(graph)) {
    const edges = outgoing.get(edge.fromNodeId) ?? [];
    edges.push(edge);
    outgoing.set(edge.fromNodeId, edges);
  }

  return outgoing;
}

function advanceRouteShapeIndex(
  graph: GraphDef,
  requiredGraphShape: readonly string[],
  nodeId: string,
  routeShapeIndex: number
): number {
  const componentType = nodeComponentType(graph, nodeId);
  const requiredComponentType = requiredGraphShape[routeShapeIndex];

  return componentType === requiredComponentType ? routeShapeIndex + 1 : routeShapeIndex;
}

function routeStateKey(nodeId: string, routeShapeIndex: number): string {
  return `${nodeId}:${String(routeShapeIndex)}`;
}

function deriveEndpointWarnings(
  graph: GraphDef,
  portMap: ReadonlyMap<string, PortDef>
): readonly GraphWarning[] {
  const warnings: GraphWarning[] = [];
  const nodeIds = nodesById(graph);

  for (const edge of graph.edges) {
    const fromPort = portMap.get(portKey(edge.fromNodeId, edge.fromPortId));
    const toPort = portMap.get(portKey(edge.toNodeId, edge.toPortId));

    if (!nodeIds.has(edge.fromNodeId)) {
      warnings.push(
        warning(
          `warning-${edge.id}-missing-from-node`,
          "invalid",
          "missing-edge-endpoint",
          "Edge source node does not exist.",
          { kind: "edge", id: edge.id },
          true
        )
      );
    }

    if (!nodeIds.has(edge.toNodeId)) {
      warnings.push(
        warning(
          `warning-${edge.id}-missing-to-node`,
          "invalid",
          "missing-edge-endpoint",
          "Edge target node does not exist.",
          { kind: "edge", id: edge.id },
          true
        )
      );
    }

    if (fromPort === undefined) {
      warnings.push(
        warning(
          `warning-${edge.id}-missing-from-port`,
          "invalid",
          "missing-edge-port",
          "Edge source port does not exist.",
          { kind: "edge", id: edge.id },
          true
        )
      );
    } else if (fromPort.direction !== "output") {
      warnings.push(
        warning(
          `warning-${edge.id}-wrong-from-port-direction`,
          "invalid",
          "wrong-port-direction",
          "Edge source port must be an output.",
          { kind: "edge", id: edge.id },
          true
        )
      );
    }

    if (toPort === undefined) {
      warnings.push(
        warning(
          `warning-${edge.id}-missing-to-port`,
          "invalid",
          "missing-edge-port",
          "Edge target port does not exist.",
          { kind: "edge", id: edge.id },
          true
        )
      );
    } else if (toPort.direction !== "input") {
      warnings.push(
        warning(
          `warning-${edge.id}-wrong-to-port-direction`,
          "invalid",
          "wrong-port-direction",
          "Edge target port must be an input.",
          { kind: "edge", id: edge.id },
          true
        )
      );
    }
  }

  return warnings;
}

function deriveCompatibilityWarnings(
  graph: GraphDef,
  components: ReadonlyMap<string, ComponentDef>,
  portMap: ReadonlyMap<string, PortDef>
): readonly GraphWarning[] {
  const warnings: GraphWarning[] = [];

  for (const edge of graph.edges) {
    const fromPort = portMap.get(portKey(edge.fromNodeId, edge.fromPortId));
    const toPort = portMap.get(portKey(edge.toNodeId, edge.toPortId));
    const fromComponentType = nodeComponentType(graph, edge.fromNodeId);
    const toComponentType = nodeComponentType(graph, edge.toNodeId);
    const fromComponent =
      fromComponentType === undefined ? undefined : components.get(fromComponentType);

    if (
      fromPort !== undefined &&
      toPort !== undefined &&
      !isGraphPortCompatible(fromPort.type, toPort.type)
    ) {
      warnings.push(
        warning(
          edge.id === "edge-invalid-example"
            ? "warning-invalid-edge"
            : `warning-${edge.id}-incompatible-port`,
          "invalid",
          "incompatible-port-edge",
          "This edge connects incompatible ports.",
          { kind: "edge", id: edge.id },
          true
        )
      );
    }

    if (
      edge.edgeType === "request-flow" &&
      fromComponent !== undefined &&
      toComponentType !== undefined &&
      !(fromComponent.allowedDownstream as readonly string[]).includes(toComponentType)
    ) {
      warnings.push(
        warning(
          `warning-${edge.id}-disallowed-downstream`,
          "invalid",
          "disallowed-downstream-component",
          "This edge connects a component to a disallowed downstream component.",
          { kind: "edge", id: edge.id },
          true
        )
      );
    }
  }

  return warnings;
}

function deriveFanoutWarnings(
  graph: GraphDef,
  components: ReadonlyMap<string, ComponentDef>
): readonly GraphWarning[] {
  const warnings: GraphWarning[] = [];
  const outgoing = outgoingRequestFlowEdgesByNode(graph);

  for (const [nodeId, edges] of outgoing) {
    const componentType = nodeComponentType(graph, nodeId);
    const component = componentType === undefined ? undefined : components.get(componentType);

    if (edges.length > 1 && component?.id !== "load-balancer-gate") {
      warnings.push(
        warning(
          "warning-unsupported-fanout",
          "invalid",
          "unsupported-fanout",
          "Only router components may split request-flow outputs.",
          { kind: "node", id: nodeId },
          true
        )
      );
    }
  }

  return warnings;
}

function deriveGraphDependencyWarnings(
  graph: GraphDef,
  components: ReadonlyMap<string, ComponentDef>
): readonly GraphWarning[] {
  const warnings: GraphWarning[] = [];
  const graphComponentTypes = new Set(graph.nodes.map((node) => node.componentType));

  for (const node of graph.nodes) {
    const component = components.get(node.componentType);

    if (component === undefined) {
      continue;
    }

    for (const dependency of component.dependencies) {
      if (
        dependency.requiredComponentTypes.some((componentType) =>
          graphComponentTypes.has(componentType)
        )
      ) {
        continue;
      }

      warnings.push(
        warning(
          `warning-${node.id}-${dependency.id}-missing-component-dependency`,
          dependency.severity,
          "missing-component-dependency",
          dependency.invalidState,
          { kind: "node", id: node.id },
          dependency.severity === "hard-block" || dependency.severity === "invalid"
        )
      );
    }
  }

  return warnings;
}

function deriveCycleWarnings(graph: GraphDef): readonly GraphWarning[] {
  const outgoing = outgoingRequestFlowEdgesByNode(graph);
  const visited = new Set<string>();
  const active = new Set<string>();
  const warnings: GraphWarning[] = [];

  function visit(nodeId: string): boolean {
    if (active.has(nodeId)) {
      return true;
    }

    if (visited.has(nodeId)) {
      return false;
    }

    visited.add(nodeId);
    active.add(nodeId);

    for (const edge of outgoing.get(nodeId) ?? []) {
      if (visit(edge.toNodeId)) {
        warnings.push(
          warning(
            edge.id === "edge-cycle-example"
              ? "warning-request-flow-cycle"
              : `warning-${edge.id}-request-flow-cycle`,
            "invalid",
            "cycle-request-flow",
            "Request-flow edges must not loop before retry-loop mechanics exist.",
            { kind: "edge", id: edge.id },
            true
          )
        );
        return true;
      }
    }

    active.delete(nodeId);
    return false;
  }

  for (const node of graph.nodes) {
    if (visit(node.id)) {
      break;
    }
  }

  return warnings;
}

function findFirstRequiredRoute(
  graph: GraphDef,
  requiredGraphShape: readonly string[]
): RouteCandidate | undefined {
  const portalNodeId = graph.incidentPortals[0];

  if (portalNodeId === undefined) {
    return undefined;
  }

  const outgoing = outgoingRequestFlowEdgesByNode(graph);
  const startingRouteShapeIndex = advanceRouteShapeIndex(
    graph,
    requiredGraphShape,
    portalNodeId,
    0
  );
  const queue: RouteCandidate[] = [
    { nodeIds: [portalNodeId], edgeIds: [], routeShapeIndex: startingRouteShapeIndex }
  ];
  const visited = new Set<string>([routeStateKey(portalNodeId, startingRouteShapeIndex)]);

  let index = 0;

  while (index < queue.length) {
    const route = queue[index];
    const nodeId = route?.nodeIds.at(-1);
    index += 1;

    if (route === undefined || nodeId === undefined) {
      continue;
    }

    if (nodeId === graph.serviceCore && route.routeShapeIndex === requiredGraphShape.length) {
      return route;
    }

    for (const edge of outgoing.get(nodeId) ?? []) {
      if (route.nodeIds.includes(edge.toNodeId)) {
        continue;
      }

      const routeShapeIndex = advanceRouteShapeIndex(
        graph,
        requiredGraphShape,
        edge.toNodeId,
        route.routeShapeIndex
      );
      const stateKey = routeStateKey(edge.toNodeId, routeShapeIndex);

      if (visited.has(stateKey)) {
        continue;
      }

      visited.add(stateKey);
      queue.push({
        nodeIds: [...route.nodeIds, edge.toNodeId],
        edgeIds: [...route.edgeIds, edge.id],
        routeShapeIndex
      });
    }
  }

  return undefined;
}

export function isGraphPortCompatible(fromType: string, toType: string): boolean {
  return (COMPATIBLE_INPUTS_BY_OUTPUT[fromType] ?? []).includes(toType);
}

export function validateComponentCatalog(
  components: readonly ComponentDef[]
): GraphValidationResult {
  const componentIds = new Set(components.map((component) => component.id));
  const warnings: GraphWarning[] = [];

  for (const component of components) {
    for (const dependency of component.dependencies) {
      for (const requiredType of dependency.requiredComponentTypes) {
        if (!componentIds.has(requiredType)) {
          warnings.push(
            warning(
              `warning-component-${component.id}-${dependency.id}-unknown`,
              "invalid",
              "unknown-component-dependency",
              `${component.displayName} references unknown dependency component ${requiredType}.`,
              { kind: "node", id: component.id },
              true
            )
          );
        }
      }
    }
  }

  return {
    canStartWave: warnings.every((entry) => !entry.blocksWaveStart),
    preview: { routes: [], warnings }
  };
}

export function validateGraphForWaveStart(input: GraphValidationInput): GraphValidationResult {
  const components = componentById(input.components);
  const portMap = portsByKey(input.graph);
  const warnings: GraphWarning[] = [];

  warnings.push(...deriveEndpointWarnings(input.graph, portMap));
  warnings.push(...deriveCompatibilityWarnings(input.graph, components, portMap));
  warnings.push(...deriveGraphDependencyWarnings(input.graph, components));
  warnings.push(...deriveFanoutWarnings(input.graph, components));
  warnings.push(...deriveCycleWarnings(input.graph));

  const route = findFirstRequiredRoute(input.graph, input.wave.preview.requiredGraphShape);

  if (route === undefined) {
    warnings.push(
      warning(
        "warning-missing-route",
        "hard-block",
        "missing-entry-to-core-route",
        "Connect Incident Portal to Service Core through API Gateway and Request Processor.",
        { kind: "route", id: "required-route:first-request-path" },
        true
      )
    );
  }

  return {
    canStartWave: warnings.every((entry) => !entry.blocksWaveStart),
    preview: {
      routes: [
        route === undefined
          ? {
              id: "route-first-request-path",
              portalNodeId: input.graph.incidentPortals[0] ?? "missing-portal",
              objectiveNodeId: input.graph.serviceCore,
              nodeIds: [input.graph.incidentPortals[0] ?? "missing-portal"],
              edgeIds: [],
              status: "blocked",
              blockingWarningId: "warning-missing-route"
            }
          : {
              id: "route-first-request-path",
              portalNodeId: input.graph.incidentPortals[0] ?? route.nodeIds[0] ?? "missing-portal",
              objectiveNodeId: input.graph.serviceCore,
              nodeIds: [...route.nodeIds],
              edgeIds: [...route.edgeIds],
              status: "valid"
            }
      ],
      warnings,
      focusedRouteId: "route-first-request-path"
    }
  };
}
