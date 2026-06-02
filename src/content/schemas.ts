import Ajv from "ajv";
import { Type, type Static, type TSchema } from "@sinclair/typebox";

const IdSchema = Type.String({ minLength: 1 });
const NonNegativeNumberSchema = Type.Number({ minimum: 0 });
const PositiveNumberSchema = Type.Number({ exclusiveMinimum: 0 });
const PositiveIntegerSchema = Type.Integer({ minimum: 1 });
const GridPointSchema = Type.Object(
  { x: Type.Number(), y: Type.Number() },
  { additionalProperties: false }
);
const GridCellPointSchema = Type.Object(
  { x: Type.Integer(), y: Type.Integer() },
  { additionalProperties: false }
);

const TowerKindSchema = Type.Union([
  Type.Literal("processor"),
  Type.Literal("queue"),
  Type.Literal("load-balancer")
]);

const EnemyKindSchema = Type.Union([
  Type.Literal("request-runner"),
  Type.Literal("burst-swarm"),
  Type.Literal("heavy-payload")
]);

const PressureLevelSchema = Type.Union([
  Type.Literal("low"),
  Type.Literal("medium"),
  Type.Literal("high")
]);

const ComponentTypeSchema = Type.Union([
  Type.Literal("incident-portal"),
  Type.Literal("api-gateway"),
  Type.Literal("request-processor"),
  Type.Literal("service-core"),
  Type.Literal("request-queue"),
  Type.Literal("validation-gate"),
  Type.Literal("cache-kiosk"),
  Type.Literal("load-balancer-gate"),
  Type.Literal("observability-beacon"),
  Type.Literal("durable-vault"),
  Type.Literal("dead-letter-trap")
]);

const ComponentFamilySchema = Type.Union([
  Type.Literal("entry"),
  Type.Literal("ingress"),
  Type.Literal("worker"),
  Type.Literal("objective"),
  Type.Literal("buffer"),
  Type.Literal("boundary"),
  Type.Literal("cache"),
  Type.Literal("router"),
  Type.Literal("support"),
  Type.Literal("state"),
  Type.Literal("isolation")
]);

const PortTypeSchema = Type.Union([
  Type.Literal("request.in"),
  Type.Literal("request.out"),
  Type.Literal("reject.out"),
  Type.Literal("reject.in"),
  Type.Literal("hit.out"),
  Type.Literal("miss.out"),
  Type.Literal("write.out"),
  Type.Literal("write.in"),
  Type.Literal("read.out"),
  Type.Literal("read.in"),
  Type.Literal("ack.out"),
  Type.Literal("ack.in"),
  Type.Literal("telemetry.out"),
  Type.Literal("telemetry.in"),
  Type.Literal("insight.out")
]);

const PortDirectionSchema = Type.Union([Type.Literal("input"), Type.Literal("output")]);
const PortSideSchema = Type.Union([
  Type.Literal("top"),
  Type.Literal("right"),
  Type.Literal("bottom"),
  Type.Literal("left")
]);
const GraphEdgeTypeSchema = Type.Union([
  Type.Literal("request-flow"),
  Type.Literal("support"),
  Type.Literal("telemetry")
]);
const GraphWarningSeveritySchema = Type.Union([
  Type.Literal("hard-block"),
  Type.Literal("invalid"),
  Type.Literal("risky"),
  Type.Literal("info")
]);
const GraphRouteStatusSchema = Type.Union([Type.Literal("valid"), Type.Literal("blocked")]);
const GraphEditorModeSchema = Type.Union([
  Type.Literal("inspect"),
  Type.Literal("build"),
  Type.Literal("connect"),
  Type.Literal("pan"),
  Type.Literal("route-preview")
]);

const GridSizeSchema = Type.Object(
  { width: PositiveIntegerSchema, height: PositiveIntegerSchema },
  { additionalProperties: false }
);

const GraphGridSchema = Type.Object(
  {
    width: PositiveIntegerSchema,
    height: PositiveIntegerSchema,
    cellSize: PositiveIntegerSchema
  },
  { additionalProperties: false }
);

const ComponentPortTemplateSchema = Type.Object(
  {
    id: IdSchema,
    type: PortTypeSchema,
    direction: PortDirectionSchema,
    side: PortSideSchema,
    capacity: Type.Optional(PositiveIntegerSchema),
    label: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const ComponentDependencySchema = Type.Object(
  {
    id: IdSchema,
    label: Type.String({ minLength: 1 }),
    requiredComponentTypes: Type.Array(ComponentTypeSchema, { minItems: 1 }),
    severity: GraphWarningSeveritySchema,
    invalidState: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const ComponentDefSchema = Type.Object(
  {
    id: ComponentTypeSchema,
    displayName: Type.String({ minLength: 1 }),
    family: ComponentFamilySchema,
    cost: NonNegativeNumberSchema,
    footprint: GridSizeSchema,
    ports: Type.Array(ComponentPortTemplateSchema),
    allowedUpstream: Type.Array(ComponentTypeSchema),
    allowedDownstream: Type.Array(ComponentTypeSchema),
    dependencies: Type.Array(ComponentDependencySchema),
    stats: Type.Record(Type.String({ minLength: 1 }), Type.Number()),
    softwareShadow: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const GraphNodeDefSchema = Type.Object(
  {
    id: IdSchema,
    componentType: ComponentTypeSchema,
    position: GridCellPointSchema,
    size: GridSizeSchema
  },
  { additionalProperties: false }
);

const PortDefSchema = Type.Object(
  {
    id: IdSchema,
    nodeId: IdSchema,
    type: PortTypeSchema,
    direction: PortDirectionSchema,
    side: PortSideSchema,
    capacity: Type.Optional(PositiveIntegerSchema),
    label: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const GraphEdgeDefSchema = Type.Object(
  {
    id: IdSchema,
    fromNodeId: IdSchema,
    fromPortId: IdSchema,
    toNodeId: IdSchema,
    toPortId: IdSchema,
    edgeType: GraphEdgeTypeSchema
  },
  { additionalProperties: false }
);

const ObjectiveDefSchema = Type.Object(
  {
    id: IdSchema,
    nodeId: IdSchema,
    kind: Type.Union([
      Type.Literal("incident-portal"),
      Type.Literal("service-core"),
      Type.Literal("durable-vault")
    ]),
    requiredForWaveStart: Type.Boolean()
  },
  { additionalProperties: false }
);

const GraphDefSchema = Type.Object(
  {
    id: IdSchema,
    grid: GraphGridSchema,
    nodes: Type.Array(GraphNodeDefSchema, { minItems: 1 }),
    ports: Type.Array(PortDefSchema),
    edges: Type.Array(GraphEdgeDefSchema),
    incidentPortals: Type.Array(IdSchema, { minItems: 1 }),
    serviceCore: IdSchema,
    objectives: Type.Array(ObjectiveDefSchema, { minItems: 1 }),
    terrain: Type.Array(
      Type.Object(
        {
          id: IdSchema,
          cells: Type.Array(GridPointSchema, { minItems: 1 }),
          kind: Type.String({ minLength: 1 })
        },
        { additionalProperties: false }
      )
    )
  },
  { additionalProperties: false }
);

const ThreatTraitDefSchema = Type.Object(
  {
    id: IdSchema,
    displayName: Type.String({ minLength: 1 }),
    pressure: Type.String({ minLength: 1 }),
    expectedCounterComponentType: ComponentTypeSchema,
    failureMode: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const GraphRequestDefSchema = Type.Object(
  {
    id: IdSchema,
    kind: IdSchema,
    workCost: PositiveIntegerSchema,
    traversalSpeed: PositiveNumberSchema,
    reward: NonNegativeNumberSchema,
    leakDamage: PositiveIntegerSchema,
    threatTraits: Type.Array(IdSchema),
    softwareShadow: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const GraphWaveSpawnSchema = Type.Object(
  {
    tick: Type.Integer({ minimum: 0 }),
    requestId: IdSchema,
    portalNodeId: IdSchema,
    count: PositiveIntegerSchema,
    intervalTicks: PositiveIntegerSchema
  },
  { additionalProperties: false }
);

const GraphWavePreviewSchema = Type.Object(
  {
    pressure: PressureLevelSchema,
    hint: Type.String({ minLength: 1 }),
    requiredGraphShape: Type.Array(ComponentTypeSchema, { minItems: 1 })
  },
  { additionalProperties: false }
);

const GraphWaveDefSchema = Type.Object(
  {
    id: IdSchema,
    displayName: Type.String({ minLength: 1 }),
    preview: GraphWavePreviewSchema,
    spawnSchedule: Type.Array(GraphWaveSpawnSchema),
    buildCountdownTicks: Type.Integer({ minimum: 0 }),
    recapId: IdSchema
  },
  { additionalProperties: false }
);

const GraphItemRefSchema = Type.Object(
  {
    kind: Type.Union([
      Type.Literal("node"),
      Type.Literal("port"),
      Type.Literal("edge"),
      Type.Literal("request"),
      Type.Literal("warning"),
      Type.Literal("route"),
      Type.Literal("grid-cell"),
      Type.Literal("empty")
    ]),
    id: IdSchema
  },
  { additionalProperties: false }
);

const GraphWarningSchema = Type.Object(
  {
    id: IdSchema,
    severity: GraphWarningSeveritySchema,
    code: IdSchema,
    message: Type.String({ minLength: 1 }),
    target: Type.Optional(GraphItemRefSchema),
    blocksWaveStart: Type.Boolean()
  },
  { additionalProperties: false }
);

const GraphRoutePreviewSchema = Type.Object(
  {
    id: IdSchema,
    portalNodeId: IdSchema,
    objectiveNodeId: IdSchema,
    nodeIds: Type.Array(IdSchema, { minItems: 1 }),
    edgeIds: Type.Array(IdSchema),
    status: GraphRouteStatusSchema,
    blockingWarningId: Type.Optional(IdSchema)
  },
  { additionalProperties: false }
);

const GraphPreviewSchema = Type.Object(
  {
    routes: Type.Array(GraphRoutePreviewSchema),
    warnings: Type.Array(GraphWarningSchema),
    focusedRouteId: Type.Optional(IdSchema)
  },
  { additionalProperties: false }
);

const ActivePortDragSchema = Type.Object(
  {
    sourceNodeId: IdSchema,
    sourcePortId: IdSchema,
    candidateTargetNodeId: Type.Optional(IdSchema),
    candidateTargetPortId: Type.Optional(IdSchema),
    invalidReason: Type.Optional(Type.String({ minLength: 1 }))
  },
  { additionalProperties: false }
);

const GraphEditorStateSchema = Type.Object(
  {
    mode: GraphEditorModeSchema,
    selection: GraphItemRefSchema,
    hover: GraphItemRefSchema,
    activePortDrag: Type.Optional(ActivePortDragSchema),
    camera: Type.Object(
      {
        pan: GridPointSchema,
        zoom: PositiveNumberSchema
      },
      { additionalProperties: false }
    ),
    routePreviewEnabled: Type.Boolean()
  },
  { additionalProperties: false }
);

const SimPhaseSchema = Type.Union([
  Type.Literal("setup"),
  Type.Literal("wave"),
  Type.Literal("recap"),
  Type.Literal("complete"),
  Type.Literal("defeat")
]);

const GraphCommandSchema = Type.Union([
  Type.Object(
    {
      type: Type.Literal("PlaceComponent"),
      nodeId: IdSchema,
      componentType: ComponentTypeSchema,
      position: GridCellPointSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    { type: Type.Literal("RemoveComponent"), nodeId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      type: Type.Literal("ConnectPorts"),
      edgeId: IdSchema,
      fromNodeId: IdSchema,
      fromPortId: IdSchema,
      toNodeId: IdSchema,
      toPortId: IdSchema,
      edgeType: GraphEdgeTypeSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    { type: Type.Literal("DisconnectEdge"), edgeId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object(
    { type: Type.Literal("SelectGraphItem"), item: GraphItemRefSchema },
    { additionalProperties: false }
  ),
  Type.Object({ type: Type.Literal("ClearGraphSelection") }, { additionalProperties: false }),
  Type.Object(
    { type: Type.Literal("SetGraphHover"), item: GraphItemRefSchema },
    { additionalProperties: false }
  ),
  Type.Object({ type: Type.Literal("ClearGraphHover") }, { additionalProperties: false }),
  Type.Object(
    { type: Type.Literal("StartGraphWave"), waveId: IdSchema },
    { additionalProperties: false }
  )
]);

const GraphMetersSchema = Type.Object(
  {
    serviceCoreHealth: NonNegativeNumberSchema,
    buildBudget: NonNegativeNumberSchema,
    resolvedRequests: Type.Integer({ minimum: 0 }),
    leakedRequests: Type.Integer({ minimum: 0 })
  },
  { additionalProperties: false }
);

const GraphRequestStatusSchema = Type.Union([
  Type.Literal("active"),
  Type.Literal("processing"),
  Type.Literal("resolved"),
  Type.Literal("leaked"),
  Type.Literal("blocked")
]);

const GraphRequestSnapshotSchema = Type.Object(
  {
    id: IdSchema,
    requestId: IdSchema,
    waveId: IdSchema,
    status: GraphRequestStatusSchema,
    currentNodeId: IdSchema,
    edgeId: Type.Optional(IdSchema),
    edgeProgress: Type.Number({ minimum: 0, maximum: 1 }),
    workRemaining: Type.Integer({ minimum: 0 }),
    createdTick: Type.Integer({ minimum: 0 })
  },
  { additionalProperties: false }
);

const GraphComponentStatusSchema = Type.Union([
  Type.Literal("idle"),
  Type.Literal("active"),
  Type.Literal("saturated"),
  Type.Literal("blocked"),
  Type.Literal("warning")
]);

const GraphComponentStateSchema = Type.Object(
  {
    nodeId: IdSchema,
    status: GraphComponentStatusSchema,
    cooldownRemainingTicks: Type.Integer({ minimum: 0 }),
    queueDepth: Type.Integer({ minimum: 0 })
  },
  { additionalProperties: false }
);

const GraphSimEventSchema = Type.Union([
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("graph.command-received"),
      commandType: Type.String({ minLength: 1 })
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("graph.wave-started"),
      waveId: IdSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("graph.wave-start-blocked"),
      waveId: IdSchema,
      warningIds: Type.Array(IdSchema, { minItems: 1 })
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("graph.request-spawned"),
      requestInstanceId: IdSchema,
      requestId: IdSchema,
      waveId: IdSchema,
      portalNodeId: IdSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("graph.request-arrived"),
      requestInstanceId: IdSchema,
      nodeId: IdSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("graph.request-processed"),
      requestInstanceId: IdSchema,
      nodeId: IdSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("graph.request-resolved"),
      requestInstanceId: IdSchema,
      nodeId: IdSchema,
      reward: NonNegativeNumberSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("graph.request-leaked"),
      requestInstanceId: IdSchema,
      nodeId: IdSchema,
      damage: NonNegativeNumberSchema
    },
    { additionalProperties: false }
  )
]);

const GraphSimSnapshotSchema = Type.Object(
  {
    tick: Type.Integer({ minimum: 0 }),
    phase: SimPhaseSchema,
    meters: GraphMetersSchema,
    graph: GraphDefSchema,
    preview: GraphPreviewSchema,
    editor: GraphEditorStateSchema,
    requests: Type.Array(GraphRequestSnapshotSchema),
    componentStates: Type.Array(GraphComponentStateSchema),
    activeWaveId: Type.Optional(IdSchema),
    events: Type.Array(GraphSimEventSchema)
  },
  { additionalProperties: false }
);

const TargetTagSchema = Type.Union([
  Type.Literal("ground"),
  Type.Literal("swarm"),
  Type.Literal("heavy")
]);

const TowerRoleSchema = Type.Union([
  Type.Literal("processing"),
  Type.Literal("control"),
  Type.Literal("routing")
]);

const PathDefSchema = Type.Object(
  {
    id: IdSchema,
    portalId: IdSchema,
    coreId: IdSchema,
    points: Type.Array(GridPointSchema, { minItems: 2 }),
    length: PositiveNumberSchema
  },
  { additionalProperties: false }
);

const BuildPadDefSchema = Type.Object(
  {
    id: IdSchema,
    x: Type.Number(),
    y: Type.Number(),
    allowedTowerKinds: Type.Array(TowerKindSchema, { minItems: 1 })
  },
  { additionalProperties: false }
);

const MapPointSchema = Type.Object(
  { id: IdSchema, x: Type.Number(), y: Type.Number() },
  { additionalProperties: false }
);

const MapDefSchema = Type.Object(
  {
    id: IdSchema,
    size: Type.Object(
      { width: PositiveNumberSchema, height: PositiveNumberSchema },
      { additionalProperties: false }
    ),
    paths: Type.Array(PathDefSchema, { minItems: 1 }),
    buildPads: Type.Array(BuildPadDefSchema),
    portals: Type.Array(MapPointSchema, { minItems: 1 }),
    cores: Type.Array(MapPointSchema, { minItems: 1 })
  },
  { additionalProperties: false }
);

const TowerCombatSchema = Type.Object(
  {
    work: NonNegativeNumberSchema,
    cooldownTicks: PositiveIntegerSchema
  },
  { additionalProperties: false }
);

const TowerCatalogSchema = Type.Object(
  {
    shortName: Type.String({ minLength: 1 }),
    role: TowerRoleSchema,
    iconAssetId: Type.String({ minLength: 1 }),
    summary: Type.String({ minLength: 1 }),
    effect: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const TowerDefSchema = Type.Object(
  {
    id: IdSchema,
    kind: TowerKindSchema,
    displayName: Type.String({ minLength: 1 }),
    cost: NonNegativeNumberSchema,
    range: NonNegativeNumberSchema,
    targets: Type.Array(TargetTagSchema, { minItems: 1 }),
    combat: TowerCombatSchema,
    catalog: TowerCatalogSchema,
    softwareShadow: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const EnemyDefSchema = Type.Object(
  {
    id: IdSchema,
    kind: EnemyKindSchema,
    displayName: Type.String({ minLength: 1 }),
    maxHealth: PositiveNumberSchema,
    speed: PositiveNumberSchema,
    leakDamage: PositiveIntegerSchema,
    reward: NonNegativeNumberSchema,
    traits: Type.Array(Type.String({ minLength: 1 }))
  },
  { additionalProperties: false }
);

const WaveSpawnSchema = Type.Object(
  {
    tick: Type.Integer({ minimum: 0 }),
    enemyId: IdSchema,
    pathId: IdSchema,
    count: PositiveIntegerSchema,
    intervalTicks: PositiveIntegerSchema
  },
  { additionalProperties: false }
);

const WavePreviewSchema = Type.Object(
  {
    waveId: IdSchema,
    enemyKinds: Type.Array(EnemyKindSchema, { minItems: 1 }),
    pressure: PressureLevelSchema,
    hint: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const WaveDefSchema = Type.Object(
  {
    id: IdSchema,
    displayName: Type.String({ minLength: 1 }),
    preview: Type.Omit(WavePreviewSchema, ["waveId"]),
    spawns: Type.Array(WaveSpawnSchema),
    budgetReward: NonNegativeNumberSchema
  },
  { additionalProperties: false }
);

const StartingStateSchema = Type.Object(
  {
    townHealth: PositiveIntegerSchema,
    buildBudget: NonNegativeNumberSchema,
    pressure: NonNegativeNumberSchema
  },
  { additionalProperties: false }
);

const SnapshotMetersSchema = Type.Object(
  {
    townHealth: NonNegativeNumberSchema,
    buildBudget: NonNegativeNumberSchema,
    pressure: NonNegativeNumberSchema
  },
  { additionalProperties: false }
);

const RecapLawSchema = Type.Object(
  {
    id: IdSchema,
    afterWaveId: IdSchema,
    text: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const WaveRecapSchema = Type.Object(
  {
    waveId: IdSchema,
    enemiesResolved: Type.Integer({ minimum: 0 }),
    leaks: Type.Integer({ minimum: 0 }),
    healthDelta: Type.Number(),
    budgetDelta: Type.Number(),
    lawText: Type.String({ minLength: 1 })
  },
  { additionalProperties: false }
);

const LevelConfigSchema = Type.Object(
  {
    id: IdSchema,
    mapId: IdSchema,
    startingState: StartingStateSchema,
    availableTowerIds: Type.Array(IdSchema),
    waves: Type.Array(WaveDefSchema, { minItems: 1 }),
    recapLaws: Type.Array(RecapLawSchema)
  },
  { additionalProperties: false }
);

const CommandSchema = Type.Union([
  Type.Object(
    { type: Type.Literal("StartWave"), waveId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object(
    { type: Type.Literal("BuildTower"), towerId: IdSchema, padId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object(
    { type: Type.Literal("SellTower"), towerInstanceId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object(
    { type: Type.Literal("SetBuildIntent"), towerId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object({ type: Type.Literal("ClearBuildIntent") }, { additionalProperties: false }),
  Type.Object(
    { type: Type.Literal("SelectEntity"), entityId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object({ type: Type.Literal("ClearSelection") }, { additionalProperties: false }),
  Type.Object(
    { type: Type.Literal("SetHover"), entityId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object({ type: Type.Literal("ClearHover") }, { additionalProperties: false })
]);

const BuildIntentSchema = Type.Object(
  { towerId: Type.Optional(IdSchema) },
  { additionalProperties: false }
);
const SelectionStateSchema = Type.Object(
  { entityId: Type.Optional(IdSchema) },
  { additionalProperties: false }
);
const HoverStateSchema = Type.Object(
  { entityId: Type.Optional(IdSchema) },
  { additionalProperties: false }
);

const RangePreviewSchema = Type.Object(
  { towerId: IdSchema, padId: IdSchema, radius: NonNegativeNumberSchema },
  { additionalProperties: false }
);

const ConnectionPreviewSchema = Type.Object(
  {
    sourceId: IdSchema,
    targetIds: Type.Array(IdSchema, { minItems: 1 }),
    kind: Type.Union([
      Type.Literal("coverage-overlap"),
      Type.Literal("buffer-window"),
      Type.Literal("weak-coverage"),
      Type.Literal("overload-warning"),
      Type.Literal("no-consumer"),
      Type.Literal("route-influence"),
      Type.Literal("support-aura")
    ])
  },
  { additionalProperties: false }
);

const SnapshotTowerSchema = Type.Object(
  {
    id: IdSchema,
    towerId: IdSchema,
    padId: IdSchema,
    cooldownRemainingTicks: Type.Integer({ minimum: 0 })
  },
  { additionalProperties: false }
);

const SnapshotEnemySchema = Type.Object(
  {
    id: IdSchema,
    enemyId: IdSchema,
    pathId: IdSchema,
    progress: Type.Number({ minimum: 0 }),
    health: NonNegativeNumberSchema,
    status: Type.Union([Type.Literal("active"), Type.Literal("resolved"), Type.Literal("leaked")]),
    queuedByTowerInstanceId: Type.Optional(IdSchema),
    queuedAtTick: Type.Optional(Type.Integer({ minimum: 0 }))
  },
  { additionalProperties: false }
);

const SnapshotWorkSignalSchema = Type.Object(
  {
    id: IdSchema,
    towerInstanceId: IdSchema,
    enemyInstanceId: IdSchema,
    progress: Type.Number({ minimum: 0, maximum: 1 })
  },
  { additionalProperties: false }
);

const SnapshotPreviewsSchema = Type.Object(
  {
    ranges: Type.Array(RangePreviewSchema),
    connections: Type.Array(ConnectionPreviewSchema),
    nextWave: Type.Optional(WavePreviewSchema)
  },
  { additionalProperties: false }
);

const SimSnapshotSchema = Type.Object(
  {
    tick: Type.Integer({ minimum: 0 }),
    phase: SimPhaseSchema,
    meters: SnapshotMetersSchema,
    towers: Type.Array(SnapshotTowerSchema),
    enemies: Type.Array(SnapshotEnemySchema),
    workSignals: Type.Array(SnapshotWorkSignalSchema),
    alerts: Type.Array(Type.String({ minLength: 1 })),
    buildIntent: BuildIntentSchema,
    selection: SelectionStateSchema,
    hover: HoverStateSchema,
    previews: SnapshotPreviewsSchema,
    activeWaveId: Type.Optional(IdSchema),
    recap: Type.Optional(WaveRecapSchema)
  },
  { additionalProperties: false }
);

const SimEventSchema = Type.Union([
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("command.received"),
      commandType: Type.String({ minLength: 1 })
    },
    { additionalProperties: false }
  ),
  Type.Object(
    { tick: Type.Integer({ minimum: 0 }), type: Type.Literal("wave.started"), waveId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object(
    { tick: Type.Integer({ minimum: 0 }), type: Type.Literal("wave.ended"), waveId: IdSchema },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("enemy.spawned"),
      enemyInstanceId: IdSchema,
      enemyId: IdSchema,
      waveId: IdSchema,
      pathId: IdSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("enemy.leaked"),
      enemyInstanceId: IdSchema,
      enemyId: IdSchema,
      waveId: IdSchema,
      pathId: IdSchema,
      leakDamage: PositiveIntegerSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("request.processed"),
      towerInstanceId: IdSchema,
      towerId: IdSchema,
      enemyInstanceId: IdSchema,
      enemyId: IdSchema,
      pathId: IdSchema,
      progress: Type.Number({ minimum: 0, maximum: 1 }),
      work: NonNegativeNumberSchema,
      workSignalId: IdSchema,
      sourceQueueTowerInstanceId: Type.Optional(IdSchema)
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("enemy.resolved"),
      enemyInstanceId: IdSchema,
      enemyId: IdSchema,
      waveId: IdSchema,
      pathId: IdSchema,
      reward: NonNegativeNumberSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("request.queued"),
      towerInstanceId: IdSchema,
      enemyInstanceId: IdSchema,
      capacity: PositiveIntegerSchema,
      pathId: Type.Optional(IdSchema),
      progress: Type.Optional(Type.Number({ minimum: 0 }))
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("enemy.routed"),
      towerInstanceId: IdSchema,
      enemyInstanceId: IdSchema,
      enemyId: IdSchema,
      waveId: IdSchema,
      fromPathId: IdSchema,
      toPathId: IdSchema,
      reason: Type.Literal("healthier-coverage")
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("tower.built"),
      towerId: IdSchema,
      padId: IdSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("tower.sold"),
      towerInstanceId: IdSchema,
      towerId: IdSchema,
      padId: IdSchema,
      refund: NonNegativeNumberSchema
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("build-intent.changed"),
      towerId: Type.Optional(IdSchema)
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("selection.changed"),
      entityId: Type.Optional(IdSchema)
    },
    { additionalProperties: false }
  ),
  Type.Object(
    {
      tick: Type.Integer({ minimum: 0 }),
      type: Type.Literal("hover.changed"),
      entityId: Type.Optional(IdSchema)
    },
    { additionalProperties: false }
  )
]);

export type PathDef = Static<typeof PathDefSchema>;
export type BuildPadDef = Static<typeof BuildPadDefSchema>;
export type MapDef = Static<typeof MapDefSchema>;
export type ComponentDef = Static<typeof ComponentDefSchema>;
export type GraphNodeDef = Static<typeof GraphNodeDefSchema>;
export type PortDef = Static<typeof PortDefSchema>;
export type GraphEdgeDef = Static<typeof GraphEdgeDefSchema>;
export type ObjectiveDef = Static<typeof ObjectiveDefSchema>;
export type GraphDef = Static<typeof GraphDefSchema>;
export type ThreatTraitDef = Static<typeof ThreatTraitDefSchema>;
export type GraphRequestDef = Static<typeof GraphRequestDefSchema>;
export type GraphWaveDef = Static<typeof GraphWaveDefSchema>;
export type GraphWarning = Static<typeof GraphWarningSchema>;
export type GraphPreview = Static<typeof GraphPreviewSchema>;
export type GraphEditorState = Static<typeof GraphEditorStateSchema>;
export type GraphCommand = Static<typeof GraphCommandSchema>;
export type GraphMeters = Static<typeof GraphMetersSchema>;
export type GraphRequestSnapshot = Static<typeof GraphRequestSnapshotSchema>;
export type GraphComponentState = Static<typeof GraphComponentStateSchema>;
export type GraphSimEvent = Static<typeof GraphSimEventSchema>;
export type GraphSimSnapshot = Static<typeof GraphSimSnapshotSchema>;
export type TowerDef = Static<typeof TowerDefSchema>;
export type EnemyDef = Static<typeof EnemyDefSchema>;
export type WaveDef = Static<typeof WaveDefSchema>;
export type LevelConfig = Static<typeof LevelConfigSchema>;
export type Command = Static<typeof CommandSchema>;
export type BuildIntent = Static<typeof BuildIntentSchema>;
export type SelectionState = Static<typeof SelectionStateSchema>;
export type HoverState = Static<typeof HoverStateSchema>;
export type RangePreview = Static<typeof RangePreviewSchema>;
export type ConnectionPreview = Static<typeof ConnectionPreviewSchema>;
export type WavePreview = Static<typeof WavePreviewSchema>;
export type WaveRecap = Static<typeof WaveRecapSchema>;
export type SimSnapshot = Static<typeof SimSnapshotSchema>;
export type SimEvent = Static<typeof SimEventSchema>;

const ajv = new Ajv({ allErrors: true });

export type ValidationResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly errors: readonly string[] };

function createValidator<T>(schema: TSchema): (value: unknown) => ValidationResult<T> {
  const validate = ajv.compile<T>(schema);

  return (value: unknown): ValidationResult<T> => {
    if (validate(value)) {
      return { ok: true, value };
    }

    return {
      ok: false,
      errors: validate.errors?.map((error) => `${error.instancePath} ${error.message ?? ""}`) ?? []
    };
  };
}

export const validatePathDef = createValidator<PathDef>(PathDefSchema);
export const validateBuildPadDef = createValidator<BuildPadDef>(BuildPadDefSchema);
export const validateMapDef = createValidator<MapDef>(MapDefSchema);
export const validateComponentDef = createValidator<ComponentDef>(ComponentDefSchema);
export const validateGraphDef = createValidator<GraphDef>(GraphDefSchema);
export const validateThreatTraitDef = createValidator<ThreatTraitDef>(ThreatTraitDefSchema);
export const validateGraphRequestDef = createValidator<GraphRequestDef>(GraphRequestDefSchema);
export const validateGraphWaveDef = createValidator<GraphWaveDef>(GraphWaveDefSchema);
export const validateGraphWarning = createValidator<GraphWarning>(GraphWarningSchema);
export const validateGraphPreview = createValidator<GraphPreview>(GraphPreviewSchema);
export const validateGraphEditorState = createValidator<GraphEditorState>(GraphEditorStateSchema);
export const validateGraphCommand = createValidator<GraphCommand>(GraphCommandSchema);
export const validateGraphSimEvent = createValidator<GraphSimEvent>(GraphSimEventSchema);
export const validateGraphSimSnapshot = createValidator<GraphSimSnapshot>(GraphSimSnapshotSchema);
export const validateTowerDef = createValidator<TowerDef>(TowerDefSchema);
export const validateEnemyDef = createValidator<EnemyDef>(EnemyDefSchema);
export const validateWaveDef = createValidator<WaveDef>(WaveDefSchema);
export const validateLevelConfig = createValidator<LevelConfig>(LevelConfigSchema);
export const validateCommand = createValidator<Command>(CommandSchema);
export const validateBuildIntent = createValidator<BuildIntent>(BuildIntentSchema);
export const validateSelectionState = createValidator<SelectionState>(SelectionStateSchema);
export const validateHoverState = createValidator<HoverState>(HoverStateSchema);
export const validateRangePreview = createValidator<RangePreview>(RangePreviewSchema);
export const validateConnectionPreview =
  createValidator<ConnectionPreview>(ConnectionPreviewSchema);
export const validateWavePreview = createValidator<WavePreview>(WavePreviewSchema);
export const validateSimSnapshot = createValidator<SimSnapshot>(SimSnapshotSchema);
export const validateSimEvent = createValidator<SimEvent>(SimEventSchema);
