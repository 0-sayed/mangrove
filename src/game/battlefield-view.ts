import type { MapDef, SimEvent, SimSnapshot, TowerDef } from "@content/schemas";
import { REQUEST_QUEUE_CAPACITY } from "@sim/tower-targeting";

export interface WorldPoint {
  readonly x: number;
  readonly y: number;
}

type BattlefieldLandmarkKind = "portal" | "core";
type BattlefieldCombatEffectKind =
  | "process"
  | "resolved"
  | "queue"
  | "queue-release"
  | "route-split"
  | "leak";
type BattlefieldOverlayKind =
  | "range"
  | "coverage-link"
  | "support-aura"
  | "route-arrow"
  | "weak-coverage";

export interface BattlefieldLandmark {
  readonly id: string;
  readonly kind: BattlefieldLandmarkKind;
  readonly position: WorldPoint;
}

export interface BattlefieldRouteMarker {
  readonly id: string;
  readonly pathId: string;
  readonly position: WorldPoint;
  readonly angle: number;
}

export interface BattlefieldCombatEffect {
  readonly id: string;
  readonly kind: BattlefieldCombatEffectKind;
  readonly position: WorldPoint;
  readonly from?: WorldPoint;
  readonly to?: WorldPoint;
  readonly payload?: "request";
  readonly emphasis?: "strong";
}

export interface BattlefieldTacticalOverlay {
  readonly id: string;
  readonly kind: BattlefieldOverlayKind;
  readonly position: WorldPoint;
  readonly radius?: number;
  readonly points?: readonly WorldPoint[];
}

type BattlefieldQueueState = "linked" | "no-consumer" | "overloaded" | "idle";

export interface BattlefieldQueueStatus {
  readonly id: string;
  readonly towerInstanceId: string;
  readonly position: WorldPoint;
  readonly capacity: number;
  readonly usedSlots: number;
  readonly state: BattlefieldQueueState;
  readonly label: string;
}

export const BATTLEFIELD_VIEW = {
  width: 1280,
  height: 720,
  tileSize: 72,
  originX: 150,
  originY: 10
} as const;

function gridToWorld(point: Pick<WorldPoint, "x" | "y">): WorldPoint {
  return {
    x: BATTLEFIELD_VIEW.originX + point.x * BATTLEFIELD_VIEW.tileSize,
    y: BATTLEFIELD_VIEW.originY + point.y * BATTLEFIELD_VIEW.tileSize
  };
}

function gridToWorldX(gridX: number): number {
  return BATTLEFIELD_VIEW.originX + gridX * BATTLEFIELD_VIEW.tileSize;
}

function gridToWorldY(gridY: number): number {
  return BATTLEFIELD_VIEW.originY + gridY * BATTLEFIELD_VIEW.tileSize;
}

function distanceBetweenGridPoints(
  start: Pick<WorldPoint, "x" | "y">,
  end: Pick<WorldPoint, "x" | "y">
): number {
  return Math.hypot(
    gridToWorldX(end.x) - gridToWorldX(start.x),
    gridToWorldY(end.y) - gridToWorldY(start.y)
  );
}

export function pathWorldPoints(map: MapDef, pathId: string): WorldPoint[] {
  const path = map.paths.find((candidate) => candidate.id === pathId);

  if (!path) {
    throw new Error(`Missing map path ${pathId}`);
  }

  const points = path.points.map(gridToWorld);

  if (points.length < 2) {
    throw new Error(`Path ${pathId} must resolve to at least two visible points`);
  }

  return points;
}

export function enemyWorldPosition(map: MapDef, pathId: string, progress: number): WorldPoint {
  const path = map.paths.find((candidate) => candidate.id === pathId);

  if (!path) {
    throw new Error(`Missing map path ${pathId}`);
  }

  if (path.points.length < 2) {
    throw new Error(`Path ${pathId} must resolve to at least two visible points`);
  }

  const clampedProgress = Math.min(1, Math.max(0, progress));
  let totalLength = 0;

  for (let index = 0; index < path.points.length - 1; index += 1) {
    const start = path.points[index];
    const end = path.points[index + 1];

    if (start && end) {
      totalLength += distanceBetweenGridPoints(start, end);
    }
  }

  let remaining = clampedProgress * totalLength;

  for (let index = 0; index < path.points.length - 1; index += 1) {
    const start = path.points[index];
    const end = path.points[index + 1];

    if (!start || !end) {
      break;
    }

    const segmentLength = distanceBetweenGridPoints(start, end);

    if (remaining <= segmentLength || index === path.points.length - 2) {
      const ratio = segmentLength === 0 ? 0 : remaining / segmentLength;
      const startX = gridToWorldX(start.x);
      const startY = gridToWorldY(start.y);
      const endX = gridToWorldX(end.x);
      const endY = gridToWorldY(end.y);

      return {
        x: Math.round(startX + (endX - startX) * ratio),
        y: Math.round(startY + (endY - startY) * ratio)
      };
    }

    remaining -= segmentLength;
  }

  const fallback = path.points[path.points.length - 1];
  return fallback ? gridToWorld(fallback) : { x: 0, y: 0 };
}

export function buildPadWorldPosition(map: MapDef, padId: string): WorldPoint {
  const pad = map.buildPads.find((candidate) => candidate.id === padId);

  if (!pad) {
    throw new Error(`Missing build pad ${padId}`);
  }

  return gridToWorld(pad);
}

export function battlefieldLandmarks(map: MapDef): readonly BattlefieldLandmark[] {
  return [
    ...map.portals.map((portal) => ({
      id: portal.id,
      kind: "portal" as const,
      position: gridToWorld(portal)
    })),
    ...map.cores.map((core) => ({
      id: core.id,
      kind: "core" as const,
      position: gridToWorld(core)
    }))
  ];
}

export function battlefieldRouteMarkers(map: MapDef): readonly BattlefieldRouteMarker[] {
  return map.paths.flatMap((path) =>
    path.points.flatMap((start, index) => {
      const end = path.points[index + 1];

      if (!end) {
        return [];
      }

      const from = gridToWorld(start);
      const to = gridToWorld(end);

      return [
        {
          id: `${path.id}:marker:${String(index)}`,
          pathId: path.id,
          position: {
            x: Math.round((from.x + to.x) / 2),
            y: Math.round((from.y + to.y) / 2)
          },
          angle: Math.atan2(to.y - from.y, to.x - from.x)
        }
      ];
    })
  );
}

export function battlefieldCombatEffects(
  map: MapDef,
  snapshot: SimSnapshot,
  events: readonly SimEvent[]
): readonly BattlefieldCombatEffect[] {
  const effects: BattlefieldCombatEffect[] = [];
  const targetContextByEnemyId = targetContextsByEnemyId(map, snapshot, events);

  for (const event of events) {
    if (event.type === "request.processed") {
      const from = towerWorldPosition(map, snapshot, event.towerInstanceId);
      const sourceQueuePosition = event.sourceQueueTowerInstanceId
        ? towerWorldPosition(map, snapshot, event.sourceQueueTowerInstanceId)
        : undefined;
      const to = enemyWorldPosition(map, event.pathId, event.progress);

      if (from) {
        effects.push({
          id: `${event.workSignalId}:process`,
          kind: "process",
          position: to,
          from,
          to
        });
      }

      if (sourceQueuePosition) {
        const releasePosition = enemyWorldPosition(map, event.pathId, event.progress);

        effects.push({
          id: `${event.workSignalId}:queue-release`,
          kind: "queue-release",
          position: releasePosition,
          from: sourceQueuePosition,
          to: releasePosition,
          payload: "request"
        });
      }
    }

    if (event.type === "enemy.resolved") {
      const context = targetContextByEnemyId.get(event.enemyInstanceId);
      const resolvedContext: CombatTargetContext = {
        pathId: event.pathId,
        ...(context?.progress !== undefined ? { progress: context.progress } : {}),
        ...(context?.towerPosition ? { towerPosition: context.towerPosition } : {})
      };
      const position = enemyOrEventWorldPosition(
        map,
        snapshot,
        event.enemyInstanceId,
        resolvedContext,
        context?.towerPosition
      );

      if (!position) {
        continue;
      }

      effects.push({
        id: `resolved:${String(event.tick)}:${event.enemyInstanceId}`,
        kind: "resolved",
        position
      });
    }

    if (event.type === "request.queued") {
      const position =
        event.pathId && event.progress !== undefined
          ? enemyWorldPosition(map, event.pathId, event.progress)
          : towerWorldPosition(map, snapshot, event.towerInstanceId);

      if (position) {
        effects.push({
          id: `queue:${String(event.tick)}:${event.towerInstanceId}:${event.enemyInstanceId}`,
          kind: "queue",
          position
        });
      }
    }

    if (event.type === "enemy.routed") {
      const from = pathMidpoint(map, event.fromPathId);
      const to = pathMidpoint(map, event.toPathId);

      if (from && to) {
        effects.push({
          id: `route-split:${String(event.tick)}:${event.enemyInstanceId}:${event.toPathId}`,
          kind: "route-split",
          position: from,
          from,
          to
        });
      }
    }

    if (event.type === "enemy.leaked") {
      const from = enemyOrPathWorldPosition(map, snapshot, event.enemyInstanceId, event.pathId);
      const to = coreWorldPositionForPath(map, event.pathId);

      if (from && to) {
        effects.push({
          id: `leak:${String(event.tick)}:${event.enemyInstanceId}`,
          kind: "leak",
          position: from,
          from,
          to
        });
      }
    }
  }

  return effects;
}

interface CombatTargetContext {
  readonly pathId?: string;
  readonly progress?: number;
  readonly towerPosition?: WorldPoint;
}

function targetContextsByEnemyId(
  map: MapDef,
  snapshot: SimSnapshot,
  events: readonly SimEvent[]
): ReadonlyMap<string, CombatTargetContext> {
  const contexts = new Map<string, CombatTargetContext>();

  for (const event of events) {
    if (event.type === "request.processed") {
      const towerPosition = towerWorldPosition(map, snapshot, event.towerInstanceId);
      contexts.set(event.enemyInstanceId, {
        ...contexts.get(event.enemyInstanceId),
        pathId: event.pathId,
        progress: event.progress,
        ...(towerPosition ? { towerPosition } : {})
      });
    }

    if (event.type === "enemy.resolved" || event.type === "enemy.leaked") {
      const previousContext = contexts.get(event.enemyInstanceId);
      contexts.set(event.enemyInstanceId, {
        ...previousContext,
        pathId: event.pathId
      });
    }

    if (event.type === "enemy.routed") {
      contexts.set(event.enemyInstanceId, {
        ...contexts.get(event.enemyInstanceId),
        pathId: event.fromPathId
      });
    }
  }

  return contexts;
}

export function battlefieldTacticalOverlays(
  map: MapDef,
  snapshot: SimSnapshot
): readonly BattlefieldTacticalOverlay[] {
  const overlays: BattlefieldTacticalOverlay[] = [];
  const isInspecting =
    snapshot.buildIntent.towerId !== undefined ||
    snapshot.selection.entityId !== undefined ||
    snapshot.hover.entityId !== undefined;

  for (const range of snapshot.previews.ranges) {
    overlays.push({
      id: `range:${range.towerId}:${range.padId}`,
      kind: "range",
      position: buildPadWorldPosition(map, range.padId),
      radius: range.radius * BATTLEFIELD_VIEW.tileSize
    });
  }

  for (const connection of snapshot.previews.connections) {
    if (connection.kind === "weak-coverage" || connection.kind === "overload-warning") {
      continue;
    }

    if (!isInspecting) {
      continue;
    }

    if (connection.kind === "route-influence") {
      for (const targetId of connection.targetIds) {
        const points = pathWorldPoints(map, targetId);
        const midpoint = pathMidpoint(map, targetId);

        if (!midpoint || points.length < 2) {
          continue;
        }

        overlays.push({
          id: `route-arrow:${connection.sourceId}:${targetId}`,
          kind: "route-arrow",
          position: midpoint,
          points
        });
      }
      continue;
    }
  }

  return overlays;
}

export function battlefieldTowers(snapshot: SimSnapshot): readonly SimSnapshot["towers"][number][] {
  return snapshot.towers;
}

export function battlefieldQueueStatuses(
  map: MapDef,
  snapshot: SimSnapshot
): readonly BattlefieldQueueStatus[] {
  return snapshot.towers
    .filter((tower) => tower.towerId === "request-queue")
    .map((tower) => {
      const connectionKinds = snapshot.previews.connections
        .filter((connection) => connection.sourceId === tower.id)
        .map((connection) => connection.kind);
      const usedSlots = snapshot.enemies.filter(
        (enemy) => enemy.status === "active" && enemy.queuedByTowerInstanceId === tower.id
      ).length;
      const state = queueStateForConnectionKinds(connectionKinds);

      return {
        id: `queue-status:${tower.id}`,
        towerInstanceId: tower.id,
        position: buildPadWorldPosition(map, tower.padId),
        capacity: REQUEST_QUEUE_CAPACITY,
        usedSlots,
        state,
        label: queueStatusLabel(state)
      };
    });
}

export function battlefieldEnemies(
  snapshot: SimSnapshot
): readonly SimSnapshot["enemies"][number][] {
  return snapshot.enemies.filter((enemy) => enemy.status === "active");
}

export function battlefieldEnemyWorldPosition(
  map: MapDef,
  snapshot: SimSnapshot,
  enemy: SimSnapshot["enemies"][number]
): WorldPoint {
  if (enemy.queuedByTowerInstanceId) {
    const queuePosition = towerWorldPosition(map, snapshot, enemy.queuedByTowerInstanceId);

    if (queuePosition) {
      return queuePosition;
    }
  }

  return enemyWorldPosition(map, enemy.pathId, enemy.progress);
}

export function towerBodyAnimationId(def: Pick<TowerDef, "kind"> | undefined): string {
  if (def?.kind === "processor") {
    return "building-request-processor-working";
  }

  if (def?.kind === "queue") {
    return "building-queue-tower-filling";
  }

  return "building-ingress-tower-flowing";
}

export function towerLabelText(
  def: Pick<TowerDef, "catalog"> | undefined,
  fallback: string
): string {
  return (def?.catalog.shortName ?? fallback).toUpperCase();
}

function queueStateForConnectionKinds(
  connectionKinds: readonly SimSnapshot["previews"]["connections"][number]["kind"][]
): BattlefieldQueueState {
  if (connectionKinds.includes("overload-warning")) {
    return "overloaded";
  }

  if (connectionKinds.includes("no-consumer")) {
    return "no-consumer";
  }

  if (connectionKinds.includes("buffer-window")) {
    return "linked";
  }

  return "idle";
}

function queueStatusLabel(state: BattlefieldQueueState): string {
  switch (state) {
    case "linked":
      return "LINKED";
    case "no-consumer":
      return "NO CONSUMER";
    case "overloaded":
      return "FULL";
    case "idle":
      return "QUEUE";
  }
}

function towerWorldPosition(
  map: MapDef,
  snapshot: SimSnapshot,
  towerInstanceId: string
): WorldPoint | undefined {
  const tower = snapshot.towers.find((candidate) => candidate.id === towerInstanceId);

  return tower ? buildPadWorldPosition(map, tower.padId) : undefined;
}

function enemyOrPathWorldPosition(
  map: MapDef,
  snapshot: SimSnapshot,
  enemyInstanceId: string,
  fallbackPathId?: string
): WorldPoint | undefined {
  const enemy = snapshot.enemies.find((candidate) => candidate.id === enemyInstanceId);

  if (enemy) {
    return battlefieldEnemyWorldPosition(map, snapshot, enemy);
  }

  if (fallbackPathId) {
    return enemyWorldPosition(map, fallbackPathId, 1);
  }

  return undefined;
}

function enemyOrEventWorldPosition(
  map: MapDef,
  snapshot: SimSnapshot,
  enemyInstanceId: string,
  context: CombatTargetContext | undefined,
  towerPosition: WorldPoint | undefined
): WorldPoint | undefined {
  const enemy = snapshot.enemies.find((candidate) => candidate.id === enemyInstanceId);

  if (enemy) {
    return battlefieldEnemyWorldPosition(map, snapshot, enemy);
  }

  if (context?.pathId && context.progress !== undefined) {
    return enemyWorldPosition(map, context.pathId, context.progress);
  }

  const targetPosition = towerPosition ?? context?.towerPosition;
  if (context?.pathId && targetPosition) {
    return nearestPathPointToWorldPoint(map, context.pathId, targetPosition);
  }

  if (context?.pathId) {
    return pathMidpoint(map, context.pathId);
  }

  return undefined;
}

function pathMidpoint(map: MapDef, pathId: string): WorldPoint | undefined {
  const points = pathWorldPoints(map, pathId);

  return points[Math.floor(points.length / 2)];
}

function coreWorldPositionForPath(map: MapDef, pathId: string): WorldPoint | undefined {
  const path = map.paths.find((candidate) => candidate.id === pathId);
  const core = path ? map.cores.find((candidate) => candidate.id === path.coreId) : map.cores[0];

  return core ? gridToWorld(core) : undefined;
}

function nearestPathPointToWorldPoint(
  map: MapDef,
  pathId: string,
  point: WorldPoint
): WorldPoint | undefined {
  const path = map.paths.find((candidate) => candidate.id === pathId);

  if (!path || path.points.length < 2) {
    return undefined;
  }

  let nearest: WorldPoint | undefined;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (let index = 0; index < path.points.length - 1; index += 1) {
    const start = path.points[index];
    const end = path.points[index + 1];

    if (!start || !end) {
      continue;
    }

    const projected = projectPointOntoSegment(point, gridToWorld(start), gridToWorld(end));
    const distance = Math.hypot(point.x - projected.x, point.y - projected.y);

    if (distance < nearestDistance) {
      nearest = projected;
      nearestDistance = distance;
    }
  }

  return nearest;
}

function projectPointOntoSegment(
  point: WorldPoint,
  start: WorldPoint,
  end: WorldPoint
): WorldPoint {
  const segmentX = end.x - start.x;
  const segmentY = end.y - start.y;
  const segmentLengthSquared = segmentX * segmentX + segmentY * segmentY;

  if (segmentLengthSquared === 0) {
    return start;
  }

  const ratio = Math.min(
    1,
    Math.max(
      0,
      ((point.x - start.x) * segmentX + (point.y - start.y) * segmentY) / segmentLengthSquared
    )
  );

  return {
    x: Math.round(start.x + segmentX * ratio),
    y: Math.round(start.y + segmentY * ratio)
  };
}
