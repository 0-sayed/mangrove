import type { Command, LevelConfig, MapDef, SimSnapshot, TowerDef } from "@content/schemas";
import { buildPadWorldPosition, type WorldPoint } from "@game/battlefield-view";

const BUILD_PAD_HITBOX_HALF_SIZE = 43;

type StartWaveCommand = Extract<Command, { type: "StartWave" }>;
type BuildTowerCommand = Extract<Command, { type: "BuildTower" }>;
type ClearBuildIntentCommand = Extract<Command, { type: "ClearBuildIntent" }>;
type SelectEntityCommand = Extract<Command, { type: "SelectEntity" }>;

export function startNextWaveCommand(snapshot: SimSnapshot): StartWaveCommand | undefined {
  if (snapshot.phase !== "setup" && snapshot.phase !== "recap") {
    return undefined;
  }

  const nextWave = snapshot.previews.nextWave;

  return nextWave ? { type: "StartWave", waveId: nextWave.waveId } : undefined;
}

export function buildPadCommandForWorldPoint(
  level: LevelConfig,
  map: MapDef,
  towerDefs: readonly TowerDef[],
  snapshot: SimSnapshot,
  point: WorldPoint
): BuildTowerCommand | undefined {
  if (!canInteractWithBuildPads(snapshot.phase)) {
    return undefined;
  }

  const selectedTowerId = snapshot.buildIntent.towerId;
  if (!selectedTowerId) {
    return undefined;
  }

  const occupiedPadIds = new Set(snapshot.towers.map((tower) => tower.padId));
  const hitPads = map.buildPads
    .map((pad) => {
      const center = buildPadWorldPosition(map, pad.id);

      return { pad, center, distance: squaredDistance(center, point) };
    })
    .filter(({ center }) => isInsideBuildPadHitbox(center, point))
    .sort((left, right) => left.distance - right.distance);

  for (const { pad } of hitPads) {
    if (occupiedPadIds.has(pad.id)) {
      continue;
    }

    const towerDef = towerDefs.find((candidate) => candidate.id === selectedTowerId);

    if (
      towerDef &&
      level.availableTowerIds.includes(towerDef.id) &&
      pad.allowedTowerKinds.includes(towerDef.kind) &&
      snapshot.meters.buildBudget >= towerDef.cost
    ) {
      return { type: "BuildTower", towerId: towerDef.id, padId: pad.id };
    }
  }

  return undefined;
}

export function buildPadSelectionCommandForWorldPoint(
  map: MapDef,
  snapshot: SimSnapshot,
  point: WorldPoint
): SelectEntityCommand | undefined {
  if (!canInteractWithBuildPads(snapshot.phase)) {
    return undefined;
  }

  const hitPad = buildPadAtWorldPoint(map, point);

  if (!hitPad) {
    return undefined;
  }

  const towerOnPad = snapshot.towers.find((tower) => tower.padId === hitPad.id);

  return {
    type: "SelectEntity",
    entityId: towerOnPad?.id ?? hitPad.id
  };
}

export function buildIntentDismissalCommandForWorldPoint(
  map: MapDef,
  snapshot: SimSnapshot,
  point: WorldPoint
): ClearBuildIntentCommand | undefined {
  if (!canInteractWithBuildPads(snapshot.phase) || !snapshot.buildIntent.towerId) {
    return undefined;
  }

  const hitPad = buildPadAtWorldPoint(map, point);

  return hitPad ? undefined : { type: "ClearBuildIntent" };
}

function buildPadAtWorldPoint(
  map: MapDef,
  point: WorldPoint
): MapDef["buildPads"][number] | undefined {
  return map.buildPads
    .map((pad) => {
      const center = buildPadWorldPosition(map, pad.id);

      return { pad, center, distance: squaredDistance(center, point) };
    })
    .filter(({ center }) => isInsideBuildPadHitbox(center, point))
    .sort((left, right) => left.distance - right.distance)[0]?.pad;
}

function isInsideBuildPadHitbox(center: WorldPoint, point: WorldPoint): boolean {
  return (
    Math.abs(point.x - center.x) <= BUILD_PAD_HITBOX_HALF_SIZE &&
    Math.abs(point.y - center.y) <= BUILD_PAD_HITBOX_HALF_SIZE
  );
}

function squaredDistance(left: WorldPoint, right: WorldPoint): number {
  return (left.x - right.x) ** 2 + (left.y - right.y) ** 2;
}

function canInteractWithBuildPads(phase: SimSnapshot["phase"]): boolean {
  return phase === "setup" || phase === "wave" || phase === "recap";
}
