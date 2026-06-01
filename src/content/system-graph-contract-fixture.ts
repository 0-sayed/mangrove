import type {
  ComponentDef,
  GraphDef,
  GraphEditorState,
  GraphEdgeDef,
  GraphNodeDef,
  GraphPreview,
  GraphRequestDef,
  GraphWarning,
  GraphWaveDef,
  PortDef,
  ThreatTraitDef
} from "@content/schemas";

interface PortCompatibilityExample {
  readonly fromType: ComponentDef["ports"][number]["type"];
  readonly toType: ComponentDef["ports"][number]["type"];
  readonly compatible: boolean;
}

interface GraphValidationCase {
  readonly id: string;
  readonly description: string;
  readonly expectedWarningId: string;
  readonly graph: GraphDef;
}

interface TraversalFixture {
  readonly requestId: string;
  readonly tickOrder: readonly string[];
  readonly expectedNodeVisitOrder: readonly string[];
  readonly expectedEdgeOrder: readonly string[];
}

export const systemGraphContractComponents: readonly ComponentDef[] = [
  {
    id: "incident-portal",
    displayName: "Incident Portal",
    family: "entry",
    cost: 0,
    footprint: { width: 1, height: 1 },
    ports: [
      {
        id: "request.out",
        type: "request.out",
        direction: "output",
        side: "right",
        label: "Requests"
      }
    ],
    allowedUpstream: [],
    allowedDownstream: ["api-gateway"],
    dependencies: [],
    stats: {},
    softwareShadow: "Incident source"
  },
  {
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
      },
      {
        id: "telemetry.out",
        type: "telemetry.out",
        direction: "output",
        side: "bottom",
        label: "Telemetry"
      }
    ],
    allowedUpstream: ["incident-portal"],
    allowedDownstream: [
      "validation-gate",
      "load-balancer-gate",
      "request-queue",
      "request-processor",
      "cache-kiosk"
    ],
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
  },
  {
    id: "request-processor",
    displayName: "Request Processor",
    family: "worker",
    cost: 30,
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
      },
      { id: "ack.out", type: "ack.out", direction: "output", side: "bottom", label: "Ack" },
      {
        id: "write.out",
        type: "write.out",
        direction: "output",
        side: "bottom",
        label: "State Write"
      },
      {
        id: "read.out",
        type: "read.out",
        direction: "output",
        side: "bottom",
        label: "State Read"
      },
      {
        id: "telemetry.out",
        type: "telemetry.out",
        direction: "output",
        side: "top",
        label: "Telemetry"
      }
    ],
    allowedUpstream: [
      "api-gateway",
      "request-queue",
      "validation-gate",
      "load-balancer-gate",
      "cache-kiosk"
    ],
    allowedDownstream: ["service-core", "durable-vault"],
    dependencies: [
      {
        id: "reachable-from-entry",
        label: "Reachable from entry",
        requiredComponentTypes: ["api-gateway"],
        severity: "hard-block",
        invalidState: "Traffic reaches objective unresolved."
      }
    ],
    stats: { workPerRequest: 1, cooldownTicks: 12 },
    softwareShadow: "Processor pool / request processing capacity"
  },
  {
    id: "service-core",
    displayName: "Service Core",
    family: "objective",
    cost: 0,
    footprint: { width: 2, height: 2 },
    ports: [
      {
        id: "request.in",
        type: "request.in",
        direction: "input",
        side: "left",
        label: "Safe Requests"
      },
      { id: "ack.in", type: "ack.in", direction: "input", side: "bottom", label: "Ack" }
    ],
    allowedUpstream: ["request-processor", "cache-kiosk", "durable-vault"],
    allowedDownstream: [],
    dependencies: [
      {
        id: "entry-to-core-route",
        label: "Valid route from entry",
        requiredComponentTypes: ["incident-portal", "api-gateway", "request-processor"],
        severity: "hard-block",
        invalidState: "Wave start blocked."
      }
    ],
    stats: { health: 20 },
    softwareShadow: "Protected service objective"
  },
  {
    id: "request-queue",
    displayName: "Request Queue",
    family: "buffer",
    cost: 25,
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
      },
      { id: "reject.out", type: "reject.out", direction: "output", side: "bottom", label: "Reject" }
    ],
    allowedUpstream: ["api-gateway", "validation-gate", "load-balancer-gate"],
    allowedDownstream: ["request-processor", "dead-letter-trap"],
    dependencies: [
      {
        id: "downstream-consumer",
        label: "Reachable Request Processor consumer",
        requiredComponentTypes: ["request-processor"],
        severity: "invalid",
        invalidState: "Backlog, overflow, or no consumer."
      }
    ],
    stats: { capacity: 3 },
    softwareShadow: "Finite job queue / buffer"
  },
  {
    id: "load-balancer-gate",
    displayName: "Load Balancer Gate",
    family: "router",
    cost: 35,
    footprint: { width: 2, height: 2 },
    ports: [
      {
        id: "request.in",
        type: "request.in",
        direction: "input",
        side: "left",
        label: "Request In"
      },
      { id: "out-a", type: "request.out", direction: "output", side: "right", label: "Branch A" },
      { id: "out-b", type: "request.out", direction: "output", side: "bottom", label: "Branch B" }
    ],
    allowedUpstream: ["api-gateway", "validation-gate"],
    allowedDownstream: ["validation-gate", "cache-kiosk", "request-queue", "request-processor"],
    dependencies: [
      {
        id: "two-healthy-branches",
        label: "Two or more healthy downstream routes",
        requiredComponentTypes: ["request-processor"],
        severity: "invalid",
        invalidState: "Routes into weak branch or becomes a no-op."
      }
    ],
    stats: {},
    softwareShadow: "Load balancer / routing policy"
  },
  {
    id: "validation-gate",
    displayName: "Validation Gate",
    family: "boundary",
    cost: 25,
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
        label: "Validated"
      },
      {
        id: "reject.out",
        type: "reject.out",
        direction: "output",
        side: "bottom",
        label: "Rejected"
      },
      {
        id: "telemetry.out",
        type: "telemetry.out",
        direction: "output",
        side: "top",
        label: "Telemetry"
      }
    ],
    allowedUpstream: ["api-gateway", "load-balancer-gate"],
    allowedDownstream: [
      "cache-kiosk",
      "request-queue",
      "request-processor",
      "load-balancer-gate",
      "dead-letter-trap"
    ],
    dependencies: [
      {
        id: "boundary-before-costly-work",
        label: "Boundary before costly work",
        requiredComponentTypes: ["api-gateway"],
        severity: "risky",
        invalidState: "Bad traffic wastes processor/cache/database capacity."
      }
    ],
    stats: { rejectConfidence: 0.8 },
    softwareShadow: "Input validation / policy enforcement"
  },
  {
    id: "cache-kiosk",
    displayName: "Cache Kiosk",
    family: "cache",
    cost: 25,
    footprint: { width: 2, height: 2 },
    ports: [
      {
        id: "request.in",
        type: "request.in",
        direction: "input",
        side: "left",
        label: "Request In"
      },
      { id: "hit.out", type: "hit.out", direction: "output", side: "right", label: "Hit" },
      { id: "miss.out", type: "miss.out", direction: "output", side: "bottom", label: "Miss" }
    ],
    allowedUpstream: ["api-gateway", "validation-gate", "load-balancer-gate"],
    allowedDownstream: ["request-processor", "durable-vault", "service-core"],
    dependencies: [
      {
        id: "miss-path",
        label: "Repeated traffic plus miss path",
        requiredComponentTypes: ["request-processor", "durable-vault"],
        severity: "risky",
        invalidState: "Decorative cache, stale cache, or blocked misses."
      }
    ],
    stats: { hitRate: 0.35 },
    softwareShadow: "Read-through cache / cache-aside layer"
  },
  {
    id: "observability-beacon",
    displayName: "Observability Beacon",
    family: "support",
    cost: 15,
    footprint: { width: 1, height: 1 },
    ports: [
      {
        id: "telemetry.in",
        type: "telemetry.in",
        direction: "input",
        side: "left",
        label: "Telemetry In"
      },
      {
        id: "insight.out",
        type: "insight.out",
        direction: "output",
        side: "right",
        label: "Insight"
      }
    ],
    allowedUpstream: ["api-gateway", "validation-gate", "request-processor"],
    allowedDownstream: [],
    dependencies: [
      {
        id: "hidden-threat",
        label: "Hidden or ambiguous threat exists",
        requiredComponentTypes: ["api-gateway"],
        severity: "info",
        invalidState: "Decorative visibility."
      }
    ],
    stats: { revealStrength: 1 },
    softwareShadow: "Tracing / metrics / observability signal"
  },
  {
    id: "durable-vault",
    displayName: "Durable Vault",
    family: "state",
    cost: 40,
    footprint: { width: 2, height: 2 },
    ports: [
      { id: "read.in", type: "read.in", direction: "input", side: "left", label: "Read In" },
      { id: "write.in", type: "write.in", direction: "input", side: "bottom", label: "Write In" },
      {
        id: "ack.out",
        type: "ack.out",
        direction: "output",
        side: "right",
        label: "Ack"
      }
    ],
    allowedUpstream: ["cache-kiosk", "request-processor"],
    allowedDownstream: ["service-core"],
    dependencies: [
      {
        id: "validated-write-path",
        label: "Validated/protected write path",
        requiredComponentTypes: ["validation-gate"],
        severity: "invalid",
        invalidState: "Duplicate or corrupt write failure."
      }
    ],
    stats: { integrity: 1 },
    softwareShadow: "Durable database / protected state"
  },
  {
    id: "dead-letter-trap",
    displayName: "Dead Letter Trap",
    family: "isolation",
    cost: 20,
    footprint: { width: 2, height: 2 },
    ports: [
      {
        id: "reject.in",
        type: "reject.in",
        direction: "input",
        side: "left",
        label: "Rejected In"
      }
    ],
    allowedUpstream: ["validation-gate", "request-queue"],
    allowedDownstream: [],
    dependencies: [
      {
        id: "reject-producer",
        label: "Validation, Queue, or other reject producer",
        requiredComponentTypes: ["validation-gate", "request-queue"],
        severity: "info",
        invalidState: "Unused quarantine."
      }
    ],
    stats: { quarantineCapacity: 5 },
    softwareShadow: "Dead-letter queue / quarantine sink"
  }
] as const;

export const systemGraphContractGraph: GraphDef = {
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

export const systemGraphContractThreatTraits: readonly ThreatTraitDef[] = [
  {
    id: "normal-request",
    displayName: "Normal Request",
    pressure: "Basic request flow",
    expectedCounterComponentType: "request-processor",
    failureMode: "Traffic reaches the objective unresolved."
  }
] as const;

export const systemGraphContractRequests: readonly GraphRequestDef[] = [
  {
    id: "request-runner",
    kind: "request-runner",
    workCost: 1,
    traversalSpeed: 1,
    reward: 2,
    leakDamage: 1,
    threatTraits: ["normal-request"],
    softwareShadow: "Basic service request"
  }
] as const;

export const systemGraphContractWaves: readonly GraphWaveDef[] = [
  {
    id: "wave-route-check",
    displayName: "Route Check",
    preview: {
      pressure: "low",
      hint: "Connect the request path before starting.",
      requiredGraphShape: ["incident-portal", "api-gateway", "request-processor", "service-core"]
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
  }
] as const;

export const systemGraphContractWarnings: readonly GraphWarning[] = [
  {
    id: "warning-missing-route",
    severity: "hard-block",
    code: "missing-entry-to-core-route",
    message: "Connect Incident Portal to Service Core through API Gateway and Request Processor.",
    target: { kind: "route", id: "required-route:first-request-path" },
    blocksWaveStart: true
  },
  {
    id: "warning-invalid-edge",
    severity: "invalid",
    code: "incompatible-port-edge",
    message: "This edge connects incompatible ports.",
    target: { kind: "edge", id: "edge-invalid-example" },
    blocksWaveStart: true
  },
  {
    id: "warning-weak-branch",
    severity: "risky",
    code: "weak-branch",
    message: "One branch has weaker downstream capacity.",
    target: { kind: "node", id: "api-gateway-1" },
    blocksWaveStart: false
  },
  {
    id: "warning-request-flow-cycle",
    severity: "invalid",
    code: "cycle-request-flow",
    message: "Request-flow edges must not loop before retry-loop mechanics exist.",
    target: { kind: "edge", id: "edge-cycle-example" },
    blocksWaveStart: true
  },
  {
    id: "warning-unsupported-fanout",
    severity: "invalid",
    code: "unsupported-fanout",
    message: "Only router components may split request-flow outputs.",
    target: { kind: "node", id: "api-gateway-1" },
    blocksWaveStart: true
  },
  {
    id: "warning-route-hint",
    severity: "info",
    code: "route-preview-hint",
    message: "Preview highlights the first valid request path.",
    target: { kind: "route", id: "route-first-request-path" },
    blocksWaveStart: false
  }
] as const;

export const systemGraphContractPreview: GraphPreview = {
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
  warnings: [],
  focusedRouteId: "route-first-request-path"
};

export const systemGraphContractEditorState: GraphEditorState = {
  mode: "inspect",
  selection: { kind: "node", id: "api-gateway-1" },
  hover: { kind: "empty", id: "empty" },
  camera: { pan: { x: 0, y: 0 }, zoom: 1 },
  routePreviewEnabled: true
};

export const systemGraphCompatibilityExamples: readonly PortCompatibilityExample[] = [
  { fromType: "request.out", toType: "request.in", compatible: true },
  { fromType: "hit.out", toType: "request.in", compatible: true },
  { fromType: "miss.out", toType: "request.in", compatible: true },
  { fromType: "reject.out", toType: "reject.in", compatible: true },
  { fromType: "miss.out", toType: "read.in", compatible: true },
  { fromType: "write.out", toType: "write.in", compatible: true },
  { fromType: "read.out", toType: "read.in", compatible: true },
  { fromType: "ack.out", toType: "ack.in", compatible: true },
  { fromType: "telemetry.out", toType: "telemetry.in", compatible: true },
  { fromType: "request.out", toType: "request.out", compatible: false },
  { fromType: "insight.out", toType: "telemetry.in", compatible: false }
] as const;

const incompatiblePortNodes: readonly GraphNodeDef[] = [
  {
    id: "api-gateway-invalid-source",
    componentType: "api-gateway",
    position: { x: 4, y: 1 },
    size: { width: 2, height: 2 }
  },
  {
    id: "request-processor-invalid-target",
    componentType: "request-processor",
    position: { x: 8, y: 1 },
    size: { width: 2, height: 2 }
  }
] as const;

const incompatiblePortPorts: readonly PortDef[] = [
  {
    id: "request.out",
    nodeId: "api-gateway-invalid-source",
    type: "request.out",
    direction: "output",
    side: "right",
    label: "Request Out"
  },
  {
    id: "request.out",
    nodeId: "request-processor-invalid-target",
    type: "request.out",
    direction: "output",
    side: "right",
    label: "Request Out"
  }
] as const;

const incompatiblePortEdge: GraphEdgeDef = {
  id: "edge-invalid-example",
  fromNodeId: "api-gateway-invalid-source",
  fromPortId: "request.out",
  toNodeId: "request-processor-invalid-target",
  toPortId: "request.out",
  edgeType: "request-flow"
};

const requestFlowCycleNodes: readonly GraphNodeDef[] = [
  {
    id: "load-balancer-cycle",
    componentType: "load-balancer-gate",
    position: { x: 4, y: 7 },
    size: { width: 2, height: 2 }
  },
  {
    id: "validation-gate-cycle",
    componentType: "validation-gate",
    position: { x: 8, y: 7 },
    size: { width: 2, height: 2 }
  }
] as const;

const requestFlowCyclePorts: readonly PortDef[] = [
  {
    id: "request.in",
    nodeId: "load-balancer-cycle",
    type: "request.in",
    direction: "input",
    side: "left",
    label: "Request In"
  },
  {
    id: "out-a",
    nodeId: "load-balancer-cycle",
    type: "request.out",
    direction: "output",
    side: "right",
    label: "Branch A"
  },
  {
    id: "request.in",
    nodeId: "validation-gate-cycle",
    type: "request.in",
    direction: "input",
    side: "left",
    label: "Request In"
  },
  {
    id: "request.out",
    nodeId: "validation-gate-cycle",
    type: "request.out",
    direction: "output",
    side: "right",
    label: "Validated"
  }
] as const;

const requestFlowCycleSetupEdge: GraphEdgeDef = {
  id: "edge-cycle-setup",
  fromNodeId: "load-balancer-cycle",
  fromPortId: "out-a",
  toNodeId: "validation-gate-cycle",
  toPortId: "request.in",
  edgeType: "request-flow"
};

const requestFlowCycleEdge: GraphEdgeDef = {
  id: "edge-cycle-example",
  fromNodeId: "validation-gate-cycle",
  fromPortId: "request.out",
  toNodeId: "load-balancer-cycle",
  toPortId: "request.in",
  edgeType: "request-flow"
};

const unsupportedFanoutNode: GraphNodeDef = {
  id: "request-queue-fanout-target",
  componentType: "request-queue",
  position: { x: 8, y: 1 },
  size: { width: 2, height: 2 }
};

const unsupportedFanoutPort: PortDef = {
  id: "request.in",
  nodeId: "request-queue-fanout-target",
  type: "request.in",
  direction: "input",
  side: "left",
  label: "Request In"
};

const unsupportedFanoutEdge: GraphEdgeDef = {
  id: "edge-fanout-example",
  fromNodeId: "api-gateway-1",
  fromPortId: "request.out",
  toNodeId: "request-queue-fanout-target",
  toPortId: "request.in",
  edgeType: "request-flow"
};

export const systemGraphContractValidationCases: readonly GraphValidationCase[] = [
  {
    id: "missing-entry-to-core-route",
    description:
      "The authored graph lacks a directed request-flow route from Incident Portal to Service Core.",
    expectedWarningId: "warning-missing-route",
    graph: {
      ...systemGraphContractGraph,
      id: "graph-missing-entry-to-core-route",
      edges: []
    }
  },
  {
    id: "incompatible-port-edge",
    description: "A request-flow edge connects incompatible or wrong-direction ports.",
    expectedWarningId: "warning-invalid-edge",
    graph: {
      ...systemGraphContractGraph,
      id: "graph-incompatible-port-edge",
      nodes: [...systemGraphContractGraph.nodes, ...incompatiblePortNodes],
      ports: [...systemGraphContractGraph.ports, ...incompatiblePortPorts],
      edges: [...systemGraphContractGraph.edges, incompatiblePortEdge]
    }
  },
  {
    id: "cycle-request-flow",
    description: "A request-flow edge set loops back before retry-loop mechanics exist.",
    expectedWarningId: "warning-request-flow-cycle",
    graph: {
      ...systemGraphContractGraph,
      id: "graph-cycle-request-flow",
      nodes: [...systemGraphContractGraph.nodes, ...requestFlowCycleNodes],
      ports: [...systemGraphContractGraph.ports, ...requestFlowCyclePorts],
      edges: [...systemGraphContractGraph.edges, requestFlowCycleSetupEdge, requestFlowCycleEdge]
    }
  },
  {
    id: "unsupported-fanout",
    description: "A non-router component has multiple request-flow outputs.",
    expectedWarningId: "warning-unsupported-fanout",
    graph: {
      ...systemGraphContractGraph,
      id: "graph-unsupported-fanout",
      nodes: [...systemGraphContractGraph.nodes, unsupportedFanoutNode],
      ports: [...systemGraphContractGraph.ports, unsupportedFanoutPort],
      edges: [...systemGraphContractGraph.edges, unsupportedFanoutEdge]
    }
  }
] as const;

export const systemGraphTraversalFixture: TraversalFixture = {
  requestId: "request-runner",
  tickOrder: [
    "spawn",
    "enter-node",
    "choose-edge",
    "move-edge",
    "enter-node",
    "process",
    "resolve"
  ],
  expectedNodeVisitOrder: [
    "incident-portal-1",
    "api-gateway-1",
    "request-processor-1",
    "service-core"
  ],
  expectedEdgeOrder: ["edge-portal-gateway", "edge-gateway-processor", "edge-processor-core"]
};
