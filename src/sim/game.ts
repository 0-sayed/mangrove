import type {
  Command,
  EnemyDef,
  LevelConfig,
  MapDef,
  SimSnapshot,
  TowerDef,
  WaveDef,
  WaveRecap
} from "@content/schemas";
import { createEventLog, type EventLog, type SimEvent, pushEvent } from "@sim/event-log";
import { towerSellRefund } from "@sim/economy";
import { closestPathProgressToPoint, pointAtPathProgress } from "@sim/path-geometry";
import {
  REQUEST_QUEUE_CAPACITY,
  TOWER_DEFAULT_WORK_SIGNAL_PROGRESS,
  coveredPathIdsForTower,
  deriveConnectionPreviews,
  enemyMatchesTowerTargets,
  healthiestPathId,
  routeCandidatePathIds,
  scorePathCoverage
} from "@sim/tower-targeting";

type SimPhase = SimSnapshot["phase"];
type SnapshotTower = SimSnapshot["towers"][number];
type SnapshotEnemy = SimSnapshot["enemies"][number];
type SnapshotWorkSignal = SimSnapshot["workSignals"][number];

const PATH_END_EPSILON = Number.EPSILON * 16;
const MISSING_RECAP_LAW_TEXT = "Wave recap unavailable.";

export interface GameOptions {
  readonly towerDefs?: readonly TowerDef[];
  readonly enemyDefs?: readonly EnemyDef[];
  readonly map?: MapDef;
}

type TowerDefById = Readonly<Record<string, TowerDef>>;
type EnemyDefById = Readonly<Record<string, EnemyDef>>;

interface AppliedCommand {
  readonly tick: number;
  readonly command: Command;
}

export interface GameState {
  readonly config: LevelConfig;
  readonly configId: string;
  readonly mapId: string;
  readonly seed: number;
  readonly tick: number;
  readonly phase: SimPhase;
  readonly activeWaveId?: string;
  readonly activeWaveStartedTick?: number;
  readonly activeWaveStartedMeters?: SimSnapshot["meters"];
  readonly activeWaveResolvedCount?: number | undefined;
  readonly activeWaveLeakCount?: number | undefined;
  readonly towerDefsById: TowerDefById;
  readonly enemyDefsById: EnemyDefById;
  readonly map?: MapDef;
  readonly meters: SimSnapshot["meters"];
  readonly towers: readonly SnapshotTower[];
  readonly enemies: readonly SnapshotEnemy[];
  readonly workSignals: readonly SnapshotWorkSignal[];
  readonly alerts: readonly string[];
  readonly buildIntent: SimSnapshot["buildIntent"];
  readonly selection: SimSnapshot["selection"];
  readonly hover: SimSnapshot["hover"];
  readonly completedWaveIds: readonly string[];
  readonly lastWaveRecap?: WaveRecap | undefined;
  readonly commandHistory: readonly AppliedCommand[];
  readonly eventLog: EventLog;
}

function indexTowerDefs(towerDefs: readonly TowerDef[] | undefined): TowerDefById {
  return Object.fromEntries((towerDefs ?? []).map((def) => [def.id, def]));
}

function indexEnemyDefs(enemyDefs: readonly EnemyDef[] | undefined): EnemyDefById {
  return Object.fromEntries((enemyDefs ?? []).map((def) => [def.id, def]));
}

function cloneLevelConfig(config: LevelConfig): LevelConfig {
  return {
    ...config,
    startingState: { ...config.startingState },
    availableTowerIds: [...config.availableTowerIds],
    waves: config.waves.map((wave) => ({
      ...wave,
      preview: { ...wave.preview, enemyKinds: [...wave.preview.enemyKinds] },
      spawns: wave.spawns.map((spawn) => ({ ...spawn }))
    })),
    recapLaws: config.recapLaws.map((law) => ({ ...law }))
  };
}

function cloneMapDef(map: MapDef): MapDef {
  return {
    ...map,
    size: { ...map.size },
    paths: map.paths.map((path) => ({
      ...path,
      points: path.points.map((point) => ({ ...point }))
    })),
    buildPads: map.buildPads.map((pad) => ({
      ...pad,
      allowedTowerKinds: [...pad.allowedTowerKinds]
    })),
    portals: map.portals.map((portal) => ({ ...portal })),
    cores: map.cores.map((core) => ({ ...core }))
  };
}

function cloneTowerDefs(towerDefs: readonly TowerDef[] | undefined): readonly TowerDef[] {
  return (towerDefs ?? []).map((def) => ({
    ...def,
    targets: [...def.targets],
    combat: { ...def.combat },
    catalog: { ...def.catalog }
  }));
}

function cloneEnemyDefs(enemyDefs: readonly EnemyDef[] | undefined): readonly EnemyDef[] {
  return (enemyDefs ?? []).map((def) => ({
    ...def,
    traits: [...def.traits]
  }));
}

function cloneCommand(command: Command): Command {
  return { ...command };
}

export function createGame(
  config: LevelConfig,
  seed: number,
  options: GameOptions = {}
): GameState {
  if (!Number.isInteger(seed)) {
    throw new Error("Game seed must be an integer.");
  }

  const configSnapshot = cloneLevelConfig(config);
  const mapSnapshot = options.map ? cloneMapDef(options.map) : undefined;

  return {
    config: configSnapshot,
    configId: configSnapshot.id,
    mapId: configSnapshot.mapId,
    seed,
    tick: 0,
    phase: "setup",
    towerDefsById: indexTowerDefs(cloneTowerDefs(options.towerDefs)),
    enemyDefsById: indexEnemyDefs(cloneEnemyDefs(options.enemyDefs)),
    ...(mapSnapshot ? { map: mapSnapshot } : {}),
    meters: { ...configSnapshot.startingState },
    towers: [],
    enemies: [],
    workSignals: [],
    alerts: [],
    buildIntent: {},
    selection: {},
    hover: {},
    completedWaveIds: [],
    commandHistory: [],
    eventLog: createEventLog(200)
  };
}

function buildTower(
  state: GameState,
  command: Extract<Command, { type: "BuildTower" }>
): GameState {
  const towerDef = state.towerDefsById[command.towerId];
  const pad = state.map?.buildPads.find((candidate) => candidate.id === command.padId);

  if (
    !canModifyBuildout(state.phase) ||
    !towerDef ||
    !pad ||
    !state.config.availableTowerIds.includes(command.towerId) ||
    !pad.allowedTowerKinds.includes(towerDef.kind) ||
    state.towers.some((tower) => tower.padId === command.padId) ||
    state.meters.buildBudget < towerDef.cost
  ) {
    return state;
  }

  return {
    ...state,
    meters: {
      ...state.meters,
      buildBudget: state.meters.buildBudget - towerDef.cost
    },
    towers: [
      ...state.towers,
      {
        id: `${command.towerId}@${command.padId}#${String(state.towers.length)}`,
        towerId: command.towerId,
        padId: command.padId,
        cooldownRemainingTicks: 0
      }
    ],
    buildIntent: {},
    eventLog: pushEvent(state.eventLog, {
      tick: state.tick,
      type: "tower.built",
      towerId: command.towerId,
      padId: command.padId
    })
  };
}

function sellTower(state: GameState, command: Extract<Command, { type: "SellTower" }>): GameState {
  if (!canModifyBuildout(state.phase)) {
    return state;
  }

  const tower = state.towers.find((candidate) => candidate.id === command.towerInstanceId);
  const towerDef = tower ? state.towerDefsById[tower.towerId] : undefined;

  if (!tower || !towerDef) {
    return state;
  }

  const refund = towerSellRefund(towerDef.cost);
  const towers = state.towers.filter((candidate) => candidate.id !== tower.id);
  const enemies = releaseUnconsumableQueuedEnemies({ ...state, towers });

  return {
    ...state,
    meters: {
      ...state.meters,
      buildBudget: state.meters.buildBudget + refund
    },
    towers,
    enemies,
    selection: state.selection.entityId === tower.id ? {} : state.selection,
    eventLog: pushEvent(state.eventLog, {
      tick: state.tick,
      type: "tower.sold",
      towerInstanceId: tower.id,
      towerId: tower.towerId,
      padId: tower.padId,
      refund
    })
  };
}

function canModifyBuildout(phase: SimPhase): boolean {
  return phase === "setup" || phase === "wave" || phase === "recap";
}

function startWave(state: GameState, command: Extract<Command, { type: "StartWave" }>): GameState {
  const wave = nextIncompleteWave(state);

  if (wave?.id !== command.waveId || (state.phase !== "setup" && state.phase !== "recap")) {
    return state;
  }

  const eventLog = pushEvent(state.eventLog, {
    tick: state.tick,
    type: "wave.started",
    waveId: wave.id
  });

  const { lastWaveRecap: _lastWaveRecap, ...stateWithoutRecap } = state;
  void _lastWaveRecap;

  return {
    ...stateWithoutRecap,
    phase: "wave",
    activeWaveId: wave.id,
    activeWaveStartedTick: state.tick,
    activeWaveStartedMeters: { ...state.meters },
    activeWaveResolvedCount: 0,
    activeWaveLeakCount: 0,
    eventLog
  };
}

function applyCommand(state: GameState, command: Command): GameState {
  switch (command.type) {
    case "BuildTower":
      return buildTower(state, command);
    case "SellTower":
      return sellTower(state, command);
    case "SetBuildIntent":
      return {
        ...state,
        buildIntent: { towerId: command.towerId },
        eventLog: pushEvent(state.eventLog, {
          tick: state.tick,
          type: "build-intent.changed",
          towerId: command.towerId
        })
      };
    case "ClearBuildIntent":
      return {
        ...state,
        buildIntent: {},
        eventLog: pushEvent(state.eventLog, { tick: state.tick, type: "build-intent.changed" })
      };
    case "SelectEntity":
      return {
        ...state,
        selection: { entityId: command.entityId },
        eventLog: pushEvent(state.eventLog, {
          tick: state.tick,
          type: "selection.changed",
          entityId: command.entityId
        })
      };
    case "ClearSelection":
      return {
        ...state,
        selection: {},
        eventLog: pushEvent(state.eventLog, { tick: state.tick, type: "selection.changed" })
      };
    case "SetHover":
      return {
        ...state,
        hover: { entityId: command.entityId },
        eventLog: pushEvent(state.eventLog, {
          tick: state.tick,
          type: "hover.changed",
          entityId: command.entityId
        })
      };
    case "ClearHover":
      return {
        ...state,
        hover: {},
        eventLog: pushEvent(state.eventLog, { tick: state.tick, type: "hover.changed" })
      };
    case "StartWave":
      return startWave(state, command);
  }
}

export function step(state: GameState, commands: readonly Command[] = []): GameState {
  const tickState: GameState = { ...state, workSignals: [] };
  const commandState = commands.reduce((current, command) => {
    const recorded = {
      ...current,
      commandHistory: [
        ...current.commandHistory,
        { tick: current.tick, command: cloneCommand(command) }
      ],
      eventLog: pushEvent(current.eventLog, {
        tick: current.tick,
        type: "command.received",
        commandType: command.type
      })
    };

    return applyCommand(recorded, command);
  }, tickState);

  const waveState =
    commandState.phase === "wave" && commandState.activeWaveStartedTick !== undefined
      ? updatePressure(moveEnemiesAndApplyLeaks(applyTowerEffects(spawnDueEnemies(commandState))))
      : commandState;
  const nextState = maybeEndWave(maybeDefeat(waveState));

  return { ...nextState, tick: nextState.tick + 1 };
}

function activeWave(state: GameState): WaveDef | undefined {
  return state.config.waves.find((wave) => wave.id === state.activeWaveId);
}

function elapsedWaveTick(state: GameState): number {
  return state.tick - (state.activeWaveStartedTick ?? state.tick);
}

function enemyInstanceId(waveId: string, spawnIndex: number, memberIndex: number): string {
  return `enemy:${waveId}:${String(spawnIndex)}:${String(memberIndex)}`;
}

function workSignalInstanceId(
  tick: number,
  towerInstanceId: string,
  enemyInstanceId: string
): string {
  return `work-signal:${String(tick)}:${towerInstanceId}:${enemyInstanceId}`;
}

function derivePressure(enemies: readonly SnapshotEnemy[]): number {
  let activeCount = 0;
  let nearLeakCount = 0;

  for (const enemy of enemies) {
    if (enemy.status !== "active") {
      continue;
    }

    activeCount += 1;

    if (enemy.progress >= 0.75) {
      nearLeakCount += 1;
    }
  }

  return activeCount + nearLeakCount * 2;
}

function updatePressure(state: GameState): GameState {
  return { ...state, meters: { ...state.meters, pressure: derivePressure(state.enemies) } };
}

function maybeDefeat(state: GameState): GameState {
  if (state.phase !== "wave" || state.meters.townHealth > 0) {
    return state;
  }

  const {
    activeWaveId: _activeWaveId,
    activeWaveStartedTick: _activeWaveStartedTick,
    activeWaveStartedMeters: _activeWaveStartedMeters,
    activeWaveResolvedCount: _activeWaveResolvedCount,
    activeWaveLeakCount: _activeWaveLeakCount,
    ...stateWithoutWave
  } = state;
  void _activeWaveId;
  void _activeWaveStartedTick;
  void _activeWaveStartedMeters;
  void _activeWaveResolvedCount;
  void _activeWaveLeakCount;

  return {
    ...stateWithoutWave,
    phase: "defeat",
    meters: {
      ...state.meters,
      townHealth: 0,
      pressure: 0
    },
    buildIntent: {},
    selection: {},
    hover: {}
  };
}

function reachesPathEnd(traveledDistance: number, pathLength: number): boolean {
  return traveledDistance + Math.max(1, pathLength) * PATH_END_EPSILON >= pathLength;
}

function moveEnemiesAndApplyLeaks(state: GameState): GameState {
  const wave = activeWave(state);

  if (!wave) {
    return state;
  }

  let townHealth = state.meters.townHealth;
  let eventLog = state.eventLog;
  let activeWaveLeakCount = state.activeWaveLeakCount ?? 0;
  const enemies: SnapshotEnemy[] = [];

  for (const enemy of state.enemies) {
    if (enemy.status !== "active") {
      enemies.push(enemy);
      continue;
    }

    if (enemy.queuedByTowerInstanceId) {
      enemies.push(enemy);
      continue;
    }

    const enemyDef = state.enemyDefsById[enemy.enemyId];
    const path = state.map?.paths.find((candidate) => candidate.id === enemy.pathId);

    if (!enemyDef || !path) {
      enemies.push(enemy);
      continue;
    }

    const traveledDistance = enemy.progress * path.length + enemyDef.speed;
    const progress = Math.min(1, traveledDistance / path.length);

    if (reachesPathEnd(traveledDistance, path.length)) {
      townHealth = Math.max(0, townHealth - enemyDef.leakDamage);
      eventLog = pushEvent(eventLog, {
        tick: state.tick,
        type: "enemy.leaked",
        enemyInstanceId: enemy.id,
        enemyId: enemy.enemyId,
        waveId: wave.id,
        pathId: enemy.pathId,
        leakDamage: enemyDef.leakDamage
      });
      activeWaveLeakCount += 1;
      continue;
    }

    enemies.push({ ...enemy, progress });
  }

  return {
    ...state,
    meters: { ...state.meters, townHealth },
    enemies,
    activeWaveLeakCount,
    eventLog
  };
}

function decrementTowerCooldowns(towers: readonly SnapshotTower[]): readonly SnapshotTower[] {
  return towers.map((tower) => ({
    ...tower,
    cooldownRemainingTicks: Math.max(0, tower.cooldownRemainingTicks - 1)
  }));
}

function distanceBetweenPoints(
  start: { readonly x: number; readonly y: number },
  end: { readonly x: number; readonly y: number }
): number {
  return Math.hypot(end.x - start.x, end.y - start.y);
}

function targetEnemyForTower(
  state: GameState,
  tower: SnapshotTower,
  towerDef: TowerDef,
  options: {
    readonly excludeQueued?: boolean;
    readonly excludeEnemyIds?: ReadonlySet<string>;
  } = {}
): SnapshotEnemy | undefined {
  const pad = state.map?.buildPads.find((candidate) => candidate.id === tower.padId);

  if (!state.map || !pad) {
    return undefined;
  }

  const towerPoint = { x: pad.x, y: pad.y };
  const candidates = state.enemies.filter((enemy) => {
    if (enemy.status !== "active") {
      return false;
    }

    if (options.excludeQueued && enemy.queuedByTowerInstanceId) {
      return false;
    }

    if (options.excludeEnemyIds?.has(enemy.id)) {
      return false;
    }

    const enemyDef = state.enemyDefsById[enemy.enemyId];
    const path = state.map?.paths.find((candidate) => candidate.id === enemy.pathId);

    if (!enemyDef || !path || !enemyMatchesTowerTargets(enemyDef, towerDef.targets)) {
      return false;
    }

    return (
      distanceBetweenPoints(towerPoint, pointAtPathProgress(path, enemy.progress)) <= towerDef.range
    );
  });

  return candidates.sort((left, right) => {
    const remainingDelta = queuedAtSortDelta(left, right);

    if (remainingDelta !== 0) {
      return remainingDelta;
    }

    if (left.progress !== right.progress) {
      return right.progress - left.progress;
    }

    if (left.id < right.id) {
      return -1;
    }

    if (left.id > right.id) {
      return 1;
    }

    return 0;
  })[0];
}

function releaseProgressForProcessor(
  state: GameState,
  processor: SnapshotTower,
  processorDef: TowerDef,
  enemy: SnapshotEnemy
): number {
  const pad = state.map?.buildPads.find((candidate) => candidate.id === processor.padId);
  const path = state.map?.paths.find((candidate) => candidate.id === enemy.pathId);

  if (!pad || !path) {
    return enemy.progress;
  }

  const releaseProgress = closestPathProgressToPoint(path, { x: pad.x, y: pad.y });
  const releasePoint = pointAtPathProgress(path, releaseProgress);

  if (distanceBetweenPoints({ x: pad.x, y: pad.y }, releasePoint) > processorDef.range) {
    return enemy.progress;
  }

  return releaseProgress;
}

function releaseQueuedEnemy(enemy: SnapshotEnemy, health: number, progress: number): SnapshotEnemy {
  return {
    id: enemy.id,
    enemyId: enemy.enemyId,
    pathId: enemy.pathId,
    progress,
    health,
    status: enemy.status
  };
}

function queuedEnemyCountForTower(
  enemies: readonly SnapshotEnemy[],
  towerInstanceId: string
): number {
  return enemies.filter(
    (enemy) => enemy.status === "active" && enemy.queuedByTowerInstanceId === towerInstanceId
  ).length;
}

function queuedAtSortDelta(left: SnapshotEnemy, right: SnapshotEnemy): number {
  if (left.queuedAtTick === undefined && right.queuedAtTick === undefined) {
    return 0;
  }

  if (left.queuedAtTick === undefined) {
    return 1;
  }

  if (right.queuedAtTick === undefined) {
    return -1;
  }

  return left.queuedAtTick - right.queuedAtTick;
}

function ticksUntilPathEnd(enemy: SnapshotEnemy, enemyDef: EnemyDef, map: MapDef): number {
  const path = map.paths.find((candidate) => candidate.id === enemy.pathId);

  if (!path) {
    return Number.POSITIVE_INFINITY;
  }

  return ((1 - enemy.progress) * path.length) / enemyDef.speed;
}

function targetImminentLiveEnemyForProcessor(
  state: GameState,
  processor: SnapshotTower,
  processorDef: TowerDef
): SnapshotEnemy | undefined {
  if (!state.map) {
    return undefined;
  }

  const map = state.map;
  const towerPoint = map.buildPads.find((candidate) => candidate.id === processor.padId);

  if (!towerPoint) {
    return undefined;
  }

  const candidates = state.enemies.filter((enemy) => {
    if (enemy.status !== "active" || enemy.queuedByTowerInstanceId) {
      return false;
    }

    const enemyDef = state.enemyDefsById[enemy.enemyId];
    const path = map.paths.find((candidate) => candidate.id === enemy.pathId);

    if (!enemyDef || !path || !enemyMatchesTowerTargets(enemyDef, processorDef.targets)) {
      return false;
    }

    const inRange =
      distanceBetweenPoints(towerPoint, pointAtPathProgress(path, enemy.progress)) <=
      processorDef.range;

    return inRange && ticksUntilPathEnd(enemy, enemyDef, map) <= processorDef.combat.cooldownTicks;
  });

  return candidates.sort((left, right) => {
    const leftDef = state.enemyDefsById[left.enemyId];
    const rightDef = state.enemyDefsById[right.enemyId];

    if (!leftDef || !rightDef) {
      return left.id.localeCompare(right.id);
    }

    const deadlineDelta =
      ticksUntilPathEnd(left, leftDef, map) - ticksUntilPathEnd(right, rightDef, map);

    if (deadlineDelta !== 0) {
      return deadlineDelta;
    }

    if (left.progress !== right.progress) {
      return right.progress - left.progress;
    }

    return left.id.localeCompare(right.id);
  })[0];
}

function processorCanConsumeEnemyFromQueue(
  state: GameState,
  processor: SnapshotTower,
  processorDef: TowerDef,
  queue: SnapshotTower,
  queueDef: TowerDef,
  enemy: SnapshotEnemy
): boolean {
  if (!state.map) {
    return false;
  }

  const map = state.map;
  const enemyDef = state.enemyDefsById[enemy.enemyId];

  if (!enemyDef || !enemyMatchesTowerTargets(enemyDef, processorDef.targets)) {
    return false;
  }

  const queuePathIds = coveredPathIdsForTower(map, queue, queueDef);
  const processorPathIds = coveredPathIdsForTower(map, processor, processorDef);

  return queuePathIds.includes(enemy.pathId) && processorPathIds.includes(enemy.pathId);
}

function queueHasCompatibleProcessorForEnemy(
  state: GameState,
  queue: SnapshotTower,
  queueDef: TowerDef,
  enemy: SnapshotEnemy
): boolean {
  return state.towers.some((candidate) => {
    const candidateDef = state.towerDefsById[candidate.towerId];

    return (
      candidateDef?.kind === "processor" &&
      processorCanConsumeEnemyFromQueue(state, candidate, candidateDef, queue, queueDef, enemy)
    );
  });
}

function releaseUnconsumableQueuedEnemies(state: GameState): readonly SnapshotEnemy[] {
  return state.enemies.map((enemy) => {
    if (enemy.status !== "active" || !enemy.queuedByTowerInstanceId) {
      return enemy;
    }

    const queue = state.towers.find((candidate) => candidate.id === enemy.queuedByTowerInstanceId);
    const queueDef = queue ? state.towerDefsById[queue.towerId] : undefined;

    if (
      !queue ||
      queueDef?.kind !== "queue" ||
      !queueHasCompatibleProcessorForEnemy(state, queue, queueDef, enemy)
    ) {
      return releaseQueuedEnemy(enemy, enemy.health, enemy.progress);
    }

    return enemy;
  });
}

function targetQueuedEnemyForProcessor(
  state: GameState,
  processor: SnapshotTower,
  processorDef: TowerDef
): SnapshotEnemy | undefined {
  const candidates = state.enemies.filter((enemy) => {
    if (enemy.status !== "active" || !enemy.queuedByTowerInstanceId) {
      return false;
    }

    const queue = state.towers.find((candidate) => candidate.id === enemy.queuedByTowerInstanceId);
    const queueDef = queue ? state.towerDefsById[queue.towerId] : undefined;

    return (
      !!queue &&
      queueDef?.kind === "queue" &&
      processorCanConsumeEnemyFromQueue(state, processor, processorDef, queue, queueDef, enemy)
    );
  });

  return candidates.sort((left, right) => {
    const remainingDelta = queuedAtSortDelta(left, right);

    if (remainingDelta !== 0) {
      return remainingDelta;
    }

    if (left.progress !== right.progress) {
      return right.progress - left.progress;
    }

    return left.id.localeCompare(right.id);
  })[0];
}

function targetQueueableEnemyForTower(
  state: GameState,
  queue: SnapshotTower,
  queueDef: TowerDef,
  excludeEnemyIds: ReadonlySet<string>
): SnapshotEnemy | undefined {
  const pad = state.map?.buildPads.find((candidate) => candidate.id === queue.padId);

  if (!state.map || !pad) {
    return undefined;
  }

  const queuePoint = { x: pad.x, y: pad.y };
  const coveredPathIds = coveredPathIdsForTower(state.map, queue, queueDef);
  const candidates = state.enemies.filter((enemy) => {
    if (
      enemy.status !== "active" ||
      enemy.queuedByTowerInstanceId ||
      excludeEnemyIds.has(enemy.id)
    ) {
      return false;
    }

    const enemyDef = state.enemyDefsById[enemy.enemyId];
    const path = state.map?.paths.find((candidate) => candidate.id === enemy.pathId);

    if (
      !enemyDef ||
      !path ||
      !coveredPathIds.includes(enemy.pathId) ||
      !enemyMatchesTowerTargets(enemyDef, queueDef.targets) ||
      !queueHasCompatibleProcessorForEnemy(state, queue, queueDef, enemy)
    ) {
      return false;
    }

    return (
      distanceBetweenPoints(queuePoint, pointAtPathProgress(path, enemy.progress)) <= queueDef.range
    );
  });

  return candidates.sort((left, right) => {
    if (left.progress !== right.progress) {
      return right.progress - left.progress;
    }

    return left.id.localeCompare(right.id);
  })[0];
}

function applyTowerEffects(state: GameState): GameState {
  const wave = activeWave(state);

  if (!wave) {
    return state;
  }

  const towers = [...decrementTowerCooldowns(state.towers)];
  let enemies = [...state.enemies];
  const workSignals = [...state.workSignals];
  let buildBudget = state.meters.buildBudget;
  let eventLog = state.eventLog;
  let activeWaveResolvedCount = state.activeWaveResolvedCount ?? 0;
  const releasedEnemyIdsThisTick = new Set<string>();

  let currentState: GameState = { ...state, towers, enemies };

  for (let towerIndex = 0; towerIndex < towers.length; towerIndex += 1) {
    const tower = towers[towerIndex];

    if (!tower) {
      continue;
    }

    const towerDef = state.towerDefsById[tower.towerId];

    if (!towerDef) {
      continue;
    }

    if (towerDef.kind !== "queue") {
      continue;
    }

    if (!state.map) {
      continue;
    }

    if (tower.cooldownRemainingTicks !== 0) {
      towers[towerIndex] = { ...tower, cooldownRemainingTicks: 0 };
      currentState = { ...currentState, towers };
    }

    let freeSlots = REQUEST_QUEUE_CAPACITY - queuedEnemyCountForTower(enemies, tower.id);

    while (freeSlots > 0) {
      const target = targetQueueableEnemyForTower(
        currentState,
        tower,
        towerDef,
        releasedEnemyIdsThisTick
      );

      if (!target) {
        break;
      }

      enemies = enemies.map((enemy) =>
        enemy.id === target.id
          ? {
              ...enemy,
              queuedByTowerInstanceId: tower.id,
              queuedAtTick: state.tick
            }
          : enemy
      );
      eventLog = pushEvent(eventLog, {
        tick: state.tick,
        type: "request.queued",
        towerInstanceId: tower.id,
        enemyInstanceId: target.id,
        capacity: REQUEST_QUEUE_CAPACITY,
        pathId: target.pathId,
        progress: target.progress
      });
      currentState = { ...currentState, towers, enemies };
      freeSlots -= 1;
    }
  }

  for (let towerIndex = 0; towerIndex < towers.length; towerIndex += 1) {
    const tower = towers[towerIndex];

    if (!tower) {
      continue;
    }

    const towerDef = state.towerDefsById[tower.towerId];

    if (towerDef?.kind !== "processor" || tower.cooldownRemainingTicks > 0) {
      continue;
    }

    const target =
      targetImminentLiveEnemyForProcessor(currentState, tower, towerDef) ??
      targetQueuedEnemyForProcessor(currentState, tower, towerDef) ??
      targetEnemyForTower(currentState, tower, towerDef, { excludeQueued: true });

    if (!target) {
      continue;
    }

    const enemyDef = state.enemyDefsById[target.enemyId];

    if (!enemyDef) {
      continue;
    }

    const workSignalId = workSignalInstanceId(state.tick, tower.id, target.id);
    const sourceQueueTowerInstanceId = target.queuedByTowerInstanceId;
    const processedProgress = sourceQueueTowerInstanceId
      ? releaseProgressForProcessor(currentState, tower, towerDef, target)
      : target.progress;
    const health = Math.max(0, target.health - towerDef.combat.work);
    towers[towerIndex] = { ...tower, cooldownRemainingTicks: towerDef.combat.cooldownTicks };
    workSignals.push({
      id: workSignalId,
      towerInstanceId: tower.id,
      enemyInstanceId: target.id,
      progress: TOWER_DEFAULT_WORK_SIGNAL_PROGRESS
    });
    eventLog = pushEvent(eventLog, {
      tick: state.tick,
      type: "request.processed",
      towerInstanceId: tower.id,
      towerId: tower.towerId,
      enemyInstanceId: target.id,
      enemyId: target.enemyId,
      pathId: target.pathId,
      progress: processedProgress,
      work: towerDef.combat.work,
      workSignalId,
      ...(sourceQueueTowerInstanceId ? { sourceQueueTowerInstanceId } : {})
    });

    if (health <= 0) {
      enemies = enemies.filter((enemy) => enemy.id !== target.id);
      buildBudget += enemyDef.reward;
      eventLog = pushEvent(eventLog, {
        tick: state.tick,
        type: "enemy.resolved",
        enemyInstanceId: target.id,
        enemyId: target.enemyId,
        waveId: wave.id,
        pathId: target.pathId,
        reward: enemyDef.reward
      });
      activeWaveResolvedCount += 1;
    } else if (sourceQueueTowerInstanceId) {
      releasedEnemyIdsThisTick.add(target.id);
      enemies = enemies.map((enemy) =>
        enemy.id === target.id ? releaseQueuedEnemy(enemy, health, processedProgress) : enemy
      );
    } else {
      enemies = enemies.map((enemy) => (enemy.id === target.id ? { ...enemy, health } : enemy));
    }

    currentState = { ...currentState, towers, enemies };
  }

  return {
    ...state,
    meters: { ...state.meters, buildBudget },
    towers,
    enemies,
    workSignals,
    activeWaveResolvedCount,
    eventLog
  };
}

function chooseSpawnPath(
  state: GameState,
  enemyInstanceId: string,
  enemyId: string,
  waveId: string,
  authoredPathId: string
): {
  readonly pathId: string;
  readonly routedEvent?: SimEvent;
} {
  if (!state.map) {
    return { pathId: authoredPathId };
  }

  const map = state.map;
  const candidatePathIds = routeCandidatePathIds(map, authoredPathId);

  if (candidatePathIds.length < 2) {
    return { pathId: authoredPathId };
  }

  const loadBalancer = state.towers.find((tower) => {
    const towerDef = state.towerDefsById[tower.towerId];

    return (
      towerDef?.kind === "load-balancer" &&
      candidatePathIds.every((candidatePathId) =>
        coveredPathIdsForTower(map, tower, towerDef).includes(candidatePathId)
      )
    );
  });

  if (!loadBalancer) {
    return { pathId: authoredPathId };
  }

  const routedPathId = healthiestPathId({
    map,
    pathId: authoredPathId,
    candidatePathIds,
    towers: state.towers,
    towerDefsById: state.towerDefsById,
    enemies: state.enemies
  });
  const authoredPathScore = scorePathCoverage({
    map,
    pathId: authoredPathId,
    towers: state.towers,
    towerDefsById: state.towerDefsById,
    enemies: state.enemies
  });
  const routedPathScore = scorePathCoverage({
    map,
    pathId: routedPathId,
    towers: state.towers,
    towerDefsById: state.towerDefsById,
    enemies: state.enemies
  });

  if (routedPathId === authoredPathId || routedPathScore <= authoredPathScore) {
    return { pathId: authoredPathId };
  }

  return {
    pathId: routedPathId,
    routedEvent: {
      tick: state.tick,
      type: "enemy.routed",
      towerInstanceId: loadBalancer.id,
      enemyInstanceId,
      enemyId,
      waveId,
      fromPathId: authoredPathId,
      toPathId: routedPathId,
      reason: "healthier-coverage"
    }
  };
}

function spawnDueEnemies(state: GameState): GameState {
  const wave = activeWave(state);

  if (!wave) {
    return state;
  }

  const elapsed = elapsedWaveTick(state);
  let eventLog = state.eventLog;
  let enemies: SnapshotEnemy[] | undefined;

  for (let spawnIndex = 0; spawnIndex < wave.spawns.length; spawnIndex += 1) {
    const spawn = wave.spawns[spawnIndex];

    if (!spawn || elapsed < spawn.tick) {
      continue;
    }

    const relativeTick = elapsed - spawn.tick;

    if (relativeTick % spawn.intervalTicks !== 0) {
      continue;
    }

    const memberIndex = relativeTick / spawn.intervalTicks;

    if (memberIndex >= spawn.count) {
      continue;
    }

    const enemyDef = state.enemyDefsById[spawn.enemyId];
    const path = state.map?.paths.find((candidate) => candidate.id === spawn.pathId);

    if (!enemyDef || !path) {
      continue;
    }

    enemies ??= [...state.enemies];

    const id = enemyInstanceId(wave.id, spawnIndex, memberIndex);
    const spawnPath = chooseSpawnPath(
      { ...state, enemies, eventLog },
      id,
      spawn.enemyId,
      wave.id,
      spawn.pathId
    );

    if (spawnPath.routedEvent) {
      eventLog = pushEvent(eventLog, spawnPath.routedEvent);
    }

    enemies.push({
      id,
      enemyId: spawn.enemyId,
      pathId: spawnPath.pathId,
      progress: 0,
      health: enemyDef.maxHealth,
      status: "active"
    });
    eventLog = pushEvent(eventLog, {
      tick: state.tick,
      type: "enemy.spawned",
      enemyInstanceId: id,
      enemyId: spawn.enemyId,
      waveId: wave.id,
      pathId: spawnPath.pathId
    });
  }

  if (!enemies) {
    return state;
  }

  return { ...state, enemies, eventLog };
}

function nextIncompleteWave(state: GameState): WaveDef | undefined {
  return state.config.waves.find((wave) => !state.completedWaveIds.includes(wave.id));
}

function hasCompletedAllWaves(
  state: GameState,
  completedWaveIds: readonly string[] = state.completedWaveIds
): boolean {
  return state.config.waves.every((wave) => completedWaveIds.includes(wave.id));
}

function recapForCompletedWave(
  state: GameState,
  wave: WaveDef,
  nextMeters: SimSnapshot["meters"]
): WaveRecap {
  const startMeters = state.activeWaveStartedMeters;
  if (!startMeters) {
    throw new Error(`Missing wave-start meters for completed wave ${wave.id}.`);
  }
  const recapLaw = state.config.recapLaws.find((law) => law.afterWaveId === wave.id);
  const enemiesResolved = state.activeWaveResolvedCount;
  const leaks = state.activeWaveLeakCount;
  if (enemiesResolved === undefined || leaks === undefined) {
    throw new Error(`Missing wave recap counters for completed wave ${wave.id}.`);
  }

  return {
    waveId: wave.id,
    enemiesResolved,
    leaks,
    healthDelta: nextMeters.townHealth - startMeters.townHealth,
    budgetDelta: nextMeters.buildBudget - startMeters.buildBudget,
    lawText: recapLaw?.text ?? MISSING_RECAP_LAW_TEXT
  };
}

function maybeEndWave(state: GameState): GameState {
  const elapsed = elapsedWaveTick(state);
  const wave = activeWave(state);
  const lastSpawnTick = finalSpawnElapsedTick(wave);

  if (
    !wave ||
    elapsed <= lastSpawnTick ||
    state.enemies.some((enemy) => enemy.status === "active")
  ) {
    return state;
  }

  const completedWaveIds = [...state.completedWaveIds, wave.id];
  const nextMeters = {
    ...state.meters,
    buildBudget: state.meters.buildBudget + wave.budgetReward,
    pressure: 0
  };

  return {
    config: state.config,
    configId: state.configId,
    mapId: state.mapId,
    seed: state.seed,
    tick: state.tick,
    phase: hasCompletedAllWaves(state, completedWaveIds) ? "complete" : "recap",
    towerDefsById: state.towerDefsById,
    enemyDefsById: state.enemyDefsById,
    ...(state.map ? { map: state.map } : {}),
    meters: nextMeters,
    towers: state.towers,
    enemies: state.enemies,
    workSignals: state.workSignals,
    alerts: state.alerts,
    buildIntent: state.buildIntent,
    selection: state.selection,
    hover: state.hover,
    completedWaveIds,
    lastWaveRecap: recapForCompletedWave(state, wave, nextMeters),
    commandHistory: state.commandHistory,
    eventLog: pushEvent(state.eventLog, {
      tick: state.tick,
      type: "wave.ended",
      waveId: wave.id
    })
  };
}

function finalSpawnElapsedTick(wave: WaveDef | undefined): number {
  if (!wave) {
    return 0;
  }

  return Math.max(
    0,
    ...wave.spawns.map((spawn) => spawn.tick + (spawn.count - 1) * spawn.intervalTicks)
  );
}

function rangePreviews(state: GameState): SimSnapshot["previews"]["ranges"] {
  const towerId = state.buildIntent.towerId;
  if (!state.map) {
    return [];
  }

  const selectedTower = state.towers.find(
    (tower) => tower.id === state.selection.entityId || tower.padId === state.selection.entityId
  );
  const selectedTowerDef = selectedTower ? state.towerDefsById[selectedTower.towerId] : undefined;

  if (selectedTower && selectedTowerDef) {
    return [
      {
        towerId: selectedTower.towerId,
        padId: selectedTower.padId,
        radius: selectedTowerDef.range
      }
    ];
  }

  if (towerId) {
    const towerDef = state.towerDefsById[towerId];

    if (!towerDef) {
      return [];
    }

    return state.map.buildPads
      .filter((pad) => pad.allowedTowerKinds.includes(towerDef.kind))
      .map((pad) => ({ towerId, padId: pad.id, radius: towerDef.range }));
  }

  return [];
}

function connectionPreviews(state: GameState): SimSnapshot["previews"]["connections"] {
  if (!state.map) {
    return [];
  }

  return deriveConnectionPreviews({
    map: state.map,
    towers: state.towers,
    towerDefsById: state.towerDefsById,
    enemies: state.enemies
  });
}

function deriveAlerts(
  stateAlerts: readonly string[],
  connections: readonly SimSnapshot["previews"]["connections"][number][]
): string[] {
  const alerts = new Set(stateAlerts);

  for (const connection of connections) {
    if (connection.kind === "weak-coverage") {
      alerts.add(`weak-coverage:${connection.sourceId}`);
    }

    if (connection.kind === "overload-warning") {
      alerts.add(`overload:${connection.sourceId}`);
    }

    if (connection.kind === "no-consumer") {
      alerts.add(`no-consumer:${connection.sourceId}`);
    }
  }

  return [...alerts];
}

export function toSnapshot(state: GameState): SimSnapshot {
  const nextWave = nextIncompleteWave(state);
  const connections = connectionPreviews(state);

  return {
    tick: state.tick,
    phase: state.phase,
    meters: { ...state.meters },
    towers: state.towers.map((tower) => ({ ...tower })),
    enemies: state.enemies.map((enemy) => ({ ...enemy })),
    workSignals: state.workSignals.map((workSignal) => ({ ...workSignal })),
    alerts: deriveAlerts(state.alerts, connections),
    buildIntent: { ...state.buildIntent },
    selection: { ...state.selection },
    hover: { ...state.hover },
    previews: {
      ranges: rangePreviews(state),
      connections,
      ...(nextWave
        ? {
            nextWave: {
              waveId: nextWave.id,
              enemyKinds: [...nextWave.preview.enemyKinds],
              pressure: nextWave.preview.pressure,
              hint: nextWave.preview.hint
            }
          }
        : {})
    },
    ...(state.activeWaveId ? { activeWaveId: state.activeWaveId } : {}),
    ...(state.lastWaveRecap ? { recap: { ...state.lastWaveRecap } } : {})
  };
}
