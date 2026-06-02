import type {
  ComponentDef,
  GraphCommand,
  GraphComponentState,
  GraphDef,
  GraphEdgeDef,
  GraphEditorState,
  GraphMeters,
  GraphNodeDef,
  GraphRequestDef,
  GraphRequestSnapshot,
  GraphSimEvent,
  GraphSimSnapshot,
  GraphWaveDef,
  PortDef
} from "@content/schemas";
import { validateGraphForWaveStart } from "@sim/graph-validation";

export interface GraphGameInput {
  readonly graph: GraphDef;
  readonly components: readonly ComponentDef[];
  readonly requests: readonly GraphRequestDef[];
  readonly waves: readonly GraphWaveDef[];
  readonly seed: number;
  readonly startingBuildBudget: number;
}

export interface GraphGameState {
  readonly graph: GraphDef;
  readonly components: readonly ComponentDef[];
  readonly requests: readonly GraphRequestDef[];
  readonly waves: readonly GraphWaveDef[];
  readonly seed: number;
  readonly tick: number;
  readonly phase: "setup" | "wave" | "recap" | "complete" | "defeat";
  readonly meters: GraphMeters;
  readonly editor: GraphEditorState;
  readonly activeWaveId?: string;
  readonly activeWaveStartedTick?: number;
  readonly requestInstances: readonly GraphRequestSnapshot[];
  readonly componentStates: readonly GraphComponentState[];
  readonly events: readonly GraphSimEvent[];
}

function cloneGraph(graph: GraphDef): GraphDef {
  return {
    ...graph,
    grid: { ...graph.grid },
    nodes: graph.nodes.map((node) => ({
      ...node,
      position: { ...node.position },
      size: { ...node.size }
    })),
    ports: graph.ports.map((port) => ({ ...port })),
    edges: graph.edges.map((edge) => ({ ...edge })),
    incidentPortals: [...graph.incidentPortals],
    objectives: graph.objectives.map((objective) => ({ ...objective })),
    terrain: graph.terrain.map((terrain) => ({
      ...terrain,
      cells: terrain.cells.map((cell) => ({ ...cell }))
    }))
  };
}

function cloneComponents(components: readonly ComponentDef[]): readonly ComponentDef[] {
  return components.map((component) => ({
    ...component,
    footprint: { ...component.footprint },
    ports: component.ports.map((port) => ({ ...port })),
    allowedUpstream: [...component.allowedUpstream],
    allowedDownstream: [...component.allowedDownstream],
    dependencies: component.dependencies.map((dependency) => ({
      ...dependency,
      requiredComponentTypes: [...dependency.requiredComponentTypes]
    })),
    stats: { ...component.stats }
  }));
}

function cloneRequests(requests: readonly GraphRequestDef[]): readonly GraphRequestDef[] {
  return requests.map((request) => ({
    ...request,
    threatTraits: [...request.threatTraits]
  }));
}

function cloneWaves(waves: readonly GraphWaveDef[]): readonly GraphWaveDef[] {
  return waves.map((wave) => ({
    ...wave,
    preview: {
      ...wave.preview,
      requiredGraphShape: [...wave.preview.requiredGraphShape]
    },
    spawnSchedule: wave.spawnSchedule.map((spawn) => ({ ...spawn }))
  }));
}

function emptyGraphItem() {
  return { kind: "empty" as const, id: "empty" };
}

function initialEditor(): GraphEditorState {
  return {
    mode: "inspect",
    selection: emptyGraphItem(),
    hover: emptyGraphItem(),
    camera: { pan: { x: 0, y: 0 }, zoom: 1 },
    routePreviewEnabled: true
  };
}

function initialComponentStates(graph: GraphDef): readonly GraphComponentState[] {
  return graph.nodes.map((node) => ({
    nodeId: node.id,
    status: "idle",
    cooldownRemainingTicks: 0,
    queueDepth: 0
  }));
}

function canEditGraph(phase: GraphGameState["phase"]): boolean {
  return phase === "setup" || phase === "recap";
}

function componentById(
  components: readonly ComponentDef[],
  componentType: string
): ComponentDef | undefined {
  return components.find((component) => component.id === componentType);
}

function requestById(
  requests: readonly GraphRequestDef[],
  requestId: string
): GraphRequestDef | undefined {
  return requests.find((request) => request.id === requestId);
}

function waveById(waves: readonly GraphWaveDef[], waveId: string): GraphWaveDef | undefined {
  return waves.find((wave) => wave.id === waveId);
}

function nodeById(graph: GraphDef, nodeId: string): GraphNodeDef | undefined {
  return graph.nodes.find((node) => node.id === nodeId);
}

function outgoingRequestFlowEdges(graph: GraphDef, nodeId: string): readonly GraphEdgeDef[] {
  return graph.edges
    .filter((edge) => edge.edgeType === "request-flow" && edge.fromNodeId === nodeId)
    .sort((left, right) => left.id.localeCompare(right.id));
}

function firstOutgoingRequestFlowEdge(graph: GraphDef, nodeId: string): GraphEdgeDef | undefined {
  return outgoingRequestFlowEdges(graph, nodeId)[0];
}

function appendEvent(state: GraphGameState, event: GraphSimEvent): GraphGameState {
  return { ...state, events: [...state.events, event] };
}

function portFromTemplate(template: ComponentDef["ports"][number], nodeId: string): PortDef {
  return { ...template, nodeId };
}

function coveredCells(
  position: GraphNodeDef["position"],
  size: GraphNodeDef["size"]
): readonly string[] {
  const cells: string[] = [];

  for (let xOffset = 0; xOffset < size.width; xOffset += 1) {
    for (let yOffset = 0; yOffset < size.height; yOffset += 1) {
      cells.push(`${String(position.x + xOffset)}:${String(position.y + yOffset)}`);
    }
  }

  return cells;
}

function hasOccupiedCell(
  graph: GraphDef,
  position: GraphNodeDef["position"],
  size: GraphNodeDef["size"]
) {
  const occupiedCells = new Set(
    graph.nodes.flatMap((node) => coveredCells(node.position, node.size))
  );

  return coveredCells(position, size).some((cell) => occupiedCells.has(cell));
}

function isWithinGraphGrid(
  graph: GraphDef,
  position: GraphNodeDef["position"],
  size: GraphNodeDef["size"]
) {
  return (
    position.x >= 0 &&
    position.y >= 0 &&
    position.x + size.width <= graph.grid.width &&
    position.y + size.height <= graph.grid.height
  );
}

function removeConnectedEdges(edges: readonly GraphEdgeDef[], nodeId: string): GraphEdgeDef[] {
  return edges.filter((edge) => edge.fromNodeId !== nodeId && edge.toNodeId !== nodeId);
}

function applyPlaceComponent(
  state: GraphGameState,
  command: Extract<GraphCommand, { type: "PlaceComponent" }>
): GraphGameState {
  if (!canEditGraph(state.phase)) {
    return state;
  }

  const component = componentById(state.components, command.componentType);

  if (component === undefined) {
    throw new Error(`Component template not found: ${command.componentType}`);
  }

  if (
    state.graph.nodes.some((node) => node.id === command.nodeId) ||
    state.meters.buildBudget < component.cost ||
    !isWithinGraphGrid(state.graph, command.position, component.footprint) ||
    hasOccupiedCell(state.graph, command.position, component.footprint)
  ) {
    return state;
  }

  const node: GraphNodeDef = {
    id: command.nodeId,
    componentType: command.componentType,
    position: { ...command.position },
    size: { ...component.footprint }
  };

  return {
    ...state,
    graph: {
      ...state.graph,
      nodes: [...state.graph.nodes, node],
      ports: [
        ...state.graph.ports,
        ...component.ports.map((port) => portFromTemplate(port, command.nodeId))
      ]
    },
    meters: { ...state.meters, buildBudget: state.meters.buildBudget - component.cost },
    componentStates: [
      ...state.componentStates,
      { nodeId: command.nodeId, status: "idle", cooldownRemainingTicks: 0, queueDepth: 0 }
    ]
  };
}

function applyRemoveComponent(
  state: GraphGameState,
  command: Extract<GraphCommand, { type: "RemoveComponent" }>
) {
  if (!canEditGraph(state.phase)) {
    return state;
  }

  if (!state.graph.nodes.some((node) => node.id === command.nodeId)) {
    return state;
  }

  return {
    ...state,
    graph: {
      ...state.graph,
      nodes: state.graph.nodes.filter((node) => node.id !== command.nodeId),
      ports: state.graph.ports.filter((port) => port.nodeId !== command.nodeId),
      edges: removeConnectedEdges(state.graph.edges, command.nodeId),
      incidentPortals: state.graph.incidentPortals.filter((nodeId) => nodeId !== command.nodeId)
    },
    componentStates: state.componentStates.filter(
      (component) => component.nodeId !== command.nodeId
    )
  };
}

function applyConnectPorts(
  state: GraphGameState,
  command: Extract<GraphCommand, { type: "ConnectPorts" }>
): GraphGameState {
  if (!canEditGraph(state.phase) || state.graph.edges.some((edge) => edge.id === command.edgeId)) {
    return state;
  }

  return {
    ...state,
    graph: {
      ...state.graph,
      edges: [
        ...state.graph.edges,
        {
          id: command.edgeId,
          fromNodeId: command.fromNodeId,
          fromPortId: command.fromPortId,
          toNodeId: command.toNodeId,
          toPortId: command.toPortId,
          edgeType: command.edgeType
        }
      ]
    }
  };
}

function applyDisconnectEdge(
  state: GraphGameState,
  command: Extract<GraphCommand, { type: "DisconnectEdge" }>
) {
  if (!canEditGraph(state.phase)) {
    return state;
  }

  return {
    ...state,
    graph: { ...state.graph, edges: state.graph.edges.filter((edge) => edge.id !== command.edgeId) }
  };
}

function applyStartGraphWave(
  state: GraphGameState,
  command: Extract<GraphCommand, { type: "StartGraphWave" }>
) {
  if (!canEditGraph(state.phase)) {
    return state;
  }

  const wave = waveById(state.waves, command.waveId);

  if (wave === undefined) {
    return state;
  }

  const validation = validateGraphForWaveStart({
    graph: state.graph,
    components: state.components,
    wave
  });

  if (!validation.canStartWave) {
    const warningIds = validation.preview.warnings
      .filter((warning) => warning.blocksWaveStart)
      .map((warning) => warning.id);

    return appendEvent(state, {
      tick: state.tick,
      type: "graph.wave-start-blocked",
      waveId: command.waveId,
      warningIds
    });
  }

  return appendEvent(
    { ...state, phase: "wave", activeWaveId: command.waveId, activeWaveStartedTick: state.tick },
    { tick: state.tick, type: "graph.wave-started", waveId: command.waveId }
  );
}

function assignEdge(request: GraphRequestSnapshot, edge: GraphEdgeDef): GraphRequestSnapshot {
  return { ...request, edgeId: edge.id, edgeProgress: 0 };
}

function spawnDueGraphRequests(state: GraphGameState): GraphGameState {
  if (state.activeWaveId === undefined || state.activeWaveStartedTick === undefined) {
    return state;
  }

  const wave = waveById(state.waves, state.activeWaveId);

  if (wave === undefined) {
    return state;
  }

  let next = state;
  const elapsed = state.tick - state.activeWaveStartedTick;

  for (const [spawnIndex, spawn] of wave.spawnSchedule.entries()) {
    if (elapsed < spawn.tick) {
      continue;
    }

    const relativeTick = elapsed - spawn.tick;

    if (relativeTick % spawn.intervalTicks !== 0) {
      continue;
    }

    const countIndex = relativeTick / spawn.intervalTicks;

    if (countIndex >= spawn.count) {
      continue;
    }

    const requestDef = requestById(state.requests, spawn.requestId);

    if (requestDef === undefined) {
      continue;
    }

    const firstEdge = firstOutgoingRequestFlowEdge(state.graph, spawn.portalNodeId);

    const requestInstanceId = `request:${wave.id}:${String(spawnIndex)}:${String(countIndex)}`;
    const request: GraphRequestSnapshot = {
      id: requestInstanceId,
      requestId: spawn.requestId,
      waveId: wave.id,
      status: "active",
      currentNodeId: spawn.portalNodeId,
      ...(firstEdge === undefined ? {} : { edgeId: firstEdge.id }),
      edgeProgress: 0,
      workRemaining: requestDef.workCost,
      createdTick: state.tick
    };

    next = appendEvent(
      { ...next, requestInstances: [...next.requestInstances, request] },
      {
        tick: state.tick,
        type: "graph.request-spawned",
        requestInstanceId,
        requestId: spawn.requestId,
        waveId: wave.id,
        portalNodeId: spawn.portalNodeId
      }
    );
  }

  return next;
}

function moveGraphRequests(state: GraphGameState): GraphGameState {
  const events: GraphSimEvent[] = [];
  const requestInstances = state.requestInstances.map((request) => {
    if (
      request.status !== "active" ||
      request.edgeId === undefined ||
      request.createdTick === state.tick
    ) {
      return request;
    }

    const requestDef = requestById(state.requests, request.requestId);
    const edge = state.graph.edges.find((entry) => entry.id === request.edgeId);

    if (requestDef === undefined || edge === undefined) {
      return request;
    }

    const edgeProgress = Math.min(1, request.edgeProgress + requestDef.traversalSpeed);

    if (edgeProgress < 1) {
      return { ...request, edgeProgress };
    }

    events.push({
      tick: state.tick,
      type: "graph.request-arrived",
      requestInstanceId: request.id,
      nodeId: edge.toNodeId
    });

    const { edgeId, ...requestWithoutEdge } = request;
    void edgeId;

    return {
      ...requestWithoutEdge,
      currentNodeId: edge.toNodeId,
      edgeProgress
    };
  });

  return { ...state, requestInstances, events: [...state.events, ...events] };
}

function applyGraphNodeEffects(state: GraphGameState): GraphGameState {
  let meters = state.meters;
  const events: GraphSimEvent[] = [];
  const arrivedRequestIds = new Set(
    state.events
      .filter((event) => event.type === "graph.request-arrived")
      .map((event) => event.requestInstanceId)
  );

  const requestInstances = state.requestInstances.map((request) => {
    if (
      request.status !== "active" ||
      request.edgeId !== undefined ||
      arrivedRequestIds.has(request.id)
    ) {
      return request;
    }

    const node = nodeById(state.graph, request.currentNodeId);

    if (node === undefined) {
      return request;
    }

    if (node.componentType === "request-processor") {
      const edge = firstOutgoingRequestFlowEdge(state.graph, node.id);

      if (request.workRemaining > 0) {
        events.push({
          tick: state.tick,
          type: "graph.request-processed",
          requestInstanceId: request.id,
          nodeId: node.id
        });

        return edge === undefined
          ? { ...request, workRemaining: 0 }
          : { ...assignEdge(request, edge), workRemaining: 0 };
      }

      return edge === undefined ? request : assignEdge(request, edge);
    }

    if (node.componentType === "service-core") {
      const requestDef = requestById(state.requests, request.requestId);

      if (requestDef === undefined) {
        return request;
      }

      if (request.workRemaining === 0) {
        meters = {
          ...meters,
          resolvedRequests: meters.resolvedRequests + 1,
          buildBudget: meters.buildBudget + requestDef.reward
        };
        events.push({
          tick: state.tick,
          type: "graph.request-resolved",
          requestInstanceId: request.id,
          nodeId: node.id,
          reward: requestDef.reward
        });
        return { ...request, status: "resolved" as const };
      }

      meters = {
        ...meters,
        serviceCoreHealth: Math.max(0, meters.serviceCoreHealth - requestDef.leakDamage),
        leakedRequests: meters.leakedRequests + 1
      };
      events.push({
        tick: state.tick,
        type: "graph.request-leaked",
        requestInstanceId: request.id,
        nodeId: node.id,
        damage: requestDef.leakDamage
      });
      return { ...request, status: "leaked" as const };
    }

    const edge = firstOutgoingRequestFlowEdge(state.graph, node.id);

    if (edge !== undefined) {
      return assignEdge(request, edge);
    }

    const requestDef = requestById(state.requests, request.requestId);

    if (requestDef === undefined) {
      return request;
    }

    meters = {
      ...meters,
      serviceCoreHealth: Math.max(0, meters.serviceCoreHealth - requestDef.leakDamage),
      leakedRequests: meters.leakedRequests + 1
    };
    events.push({
      tick: state.tick,
      type: "graph.request-leaked",
      requestInstanceId: request.id,
      nodeId: node.id,
      damage: requestDef.leakDamage
    });

    return { ...request, status: "leaked" as const };
  });

  return { ...state, meters, requestInstances, events: [...state.events, ...events] };
}

function finalSpawnElapsedTick(wave: GraphWaveDef): number {
  return Math.max(
    0,
    ...wave.spawnSchedule.map((spawn) => spawn.tick + (spawn.count - 1) * spawn.intervalTicks)
  );
}

function enterDefeat(state: GraphGameState): GraphGameState {
  if (state.phase === "defeat") {
    return state;
  }

  const {
    activeWaveId: _activeWaveId,
    activeWaveStartedTick: _activeWaveStartedTick,
    ...rest
  } = state;
  void _activeWaveId;
  void _activeWaveStartedTick;

  return { ...rest, phase: "defeat" };
}

function settleCompletedGraphWave(state: GraphGameState): GraphGameState {
  if (
    state.phase !== "wave" ||
    state.activeWaveId === undefined ||
    state.activeWaveStartedTick === undefined
  ) {
    return state;
  }

  const wave = waveById(state.waves, state.activeWaveId);

  if (
    wave === undefined ||
    state.tick - state.activeWaveStartedTick <= finalSpawnElapsedTick(wave)
  ) {
    return state;
  }

  if (
    state.requestInstances.some(
      (request) => request.waveId === wave.id && request.status === "active"
    )
  ) {
    return state;
  }

  const {
    activeWaveId: _activeWaveId,
    activeWaveStartedTick: _activeWaveStartedTick,
    ...rest
  } = state;
  void _activeWaveId;
  void _activeWaveStartedTick;

  const waveIndex = state.waves.findIndex((entry) => entry.id === wave.id);
  const phase = waveIndex >= 0 && waveIndex < state.waves.length - 1 ? "recap" : "complete";

  return state.meters.serviceCoreHealth <= 0 ? enterDefeat(state) : { ...rest, phase };
}

export function createGraphGame(input: GraphGameInput): GraphGameState {
  const graph = cloneGraph(input.graph);

  return {
    graph,
    components: cloneComponents(input.components),
    requests: cloneRequests(input.requests),
    waves: cloneWaves(input.waves),
    seed: input.seed,
    tick: 0,
    phase: "setup",
    meters: {
      serviceCoreHealth: 20,
      buildBudget: input.startingBuildBudget,
      resolvedRequests: 0,
      leakedRequests: 0
    },
    editor: initialEditor(),
    requestInstances: [],
    componentStates: initialComponentStates(graph),
    events: []
  };
}

export function applyGraphCommand(state: GraphGameState, command: GraphCommand): GraphGameState {
  switch (command.type) {
    case "PlaceComponent":
      return applyPlaceComponent(state, command);
    case "RemoveComponent":
      return applyRemoveComponent(state, command);
    case "ConnectPorts":
      return applyConnectPorts(state, command);
    case "DisconnectEdge":
      return applyDisconnectEdge(state, command);
    case "SelectGraphItem":
      return { ...state, editor: { ...state.editor, selection: command.item } };
    case "ClearGraphSelection":
      return { ...state, editor: { ...state.editor, selection: emptyGraphItem() } };
    case "SetGraphHover":
      return { ...state, editor: { ...state.editor, hover: command.item } };
    case "ClearGraphHover":
      return { ...state, editor: { ...state.editor, hover: emptyGraphItem() } };
    case "StartGraphWave":
      return applyStartGraphWave(state, command);
  }
}

export function graphSnapshot(state: GraphGameState): GraphSimSnapshot {
  const wave =
    (state.activeWaveId === undefined ? undefined : waveById(state.waves, state.activeWaveId)) ??
    state.waves[0];
  const preview =
    wave === undefined
      ? { routes: [], warnings: [] }
      : validateGraphForWaveStart({
          graph: state.graph,
          components: state.components,
          wave
        }).preview;

  return {
    tick: state.tick,
    phase: state.phase,
    meters: state.meters,
    graph: state.graph,
    preview,
    editor: state.editor,
    requests: [...state.requestInstances],
    componentStates: [...state.componentStates],
    ...(state.activeWaveId === undefined ? {} : { activeWaveId: state.activeWaveId }),
    events: [...state.events]
  };
}

export function stepGraphGame(
  state: GraphGameState,
  commands: readonly GraphCommand[] = []
): GraphGameState {
  let next: GraphGameState = { ...state, events: [] };

  for (const command of commands) {
    next = applyGraphCommand(next, command);
  }

  next = spawnDueGraphRequests(next);
  next = moveGraphRequests(next);
  next = applyGraphNodeEffects(next);
  next = next.meters.serviceCoreHealth <= 0 ? enterDefeat(next) : next;
  next = settleCompletedGraphWave(next);

  return { ...next, tick: next.tick + 1 };
}
