import type { Command, LevelConfig, MapDef, SimSnapshot, TowerDef } from "@content/schemas";
import { TOWER_SELL_REFUND_RATE, towerSellRefund } from "@sim/economy";

export interface BuildPadMenuOption {
  readonly towerId: string;
  readonly displayName: string;
  readonly shortName: string;
  readonly role: TowerDef["catalog"]["role"];
  readonly iconAssetId: string;
  readonly gameJob: string;
  readonly softwareShadow: string;
  readonly effect: string;
  readonly cost: number;
  readonly range: number;
  readonly work: number;
  readonly cooldownTicks: number;
  readonly canBuild: boolean;
  readonly isSelected: boolean;
  readonly isAllowedOnSelectedPad: boolean;
  readonly connectionExplanations: readonly string[];
}

export interface BuildPadMenuState {
  readonly padId?: string;
  readonly selectedTowerId?: string;
  readonly sellOption?: {
    readonly towerInstanceId: string;
    readonly refund: number;
    readonly refundRate: number;
  };
  readonly options: readonly BuildPadMenuOption[];
  readonly activeInfo?: BuildPadMenuOption;
}

export function commandForBuildCardClick(
  buildMenu: BuildPadMenuState,
  option: BuildPadMenuOption
): Command {
  if (buildMenu.padId && option.canBuild && option.isAllowedOnSelectedPad) {
    return { type: "BuildTower", towerId: option.towerId, padId: buildMenu.padId };
  }

  return { type: "SetBuildIntent", towerId: option.towerId };
}

export function buildPadMenuForSnapshot(
  level: LevelConfig,
  map: MapDef,
  towerDefs: readonly TowerDef[],
  snapshot: SimSnapshot
): BuildPadMenuState | undefined {
  if (!canModifyBuildout(snapshot.phase)) {
    return undefined;
  }

  const selectedPadId = snapshot.selection.entityId;
  const selectedPad = map.buildPads.find(
    (pad) =>
      pad.id === selectedPadId && !snapshot.towers.some((tower) => tower.padId === selectedPadId)
  );
  const selectedTower = snapshot.towers.find(
    (tower) =>
      tower.id === snapshot.selection.entityId || tower.padId === snapshot.selection.entityId
  );
  const selectedTowerId = selectedTower?.towerId ?? snapshot.buildIntent.towerId;
  const selectedTowerDef = selectedTower
    ? towerDefs.find((towerDef) => towerDef.id === selectedTower.towerId)
    : undefined;
  const selectedTowerConnectionExplanations = selectedTower
    ? connectionExplanationsForSnapshot(snapshot, selectedTower.id, towerDefs)
    : [];

  const options = towerDefs
    .filter((towerDef) => level.availableTowerIds.includes(towerDef.id))
    .map((towerDef) => ({
      towerId: towerDef.id,
      displayName: towerDef.displayName,
      shortName: towerDef.catalog.shortName,
      role: towerDef.catalog.role,
      iconAssetId: towerDef.catalog.iconAssetId,
      gameJob: towerDef.catalog.summary,
      softwareShadow: towerDef.softwareShadow,
      effect: towerDef.catalog.effect,
      cost: towerDef.cost,
      range: towerDef.range,
      work: towerDef.combat.work,
      cooldownTicks: towerDef.combat.cooldownTicks,
      canBuild:
        snapshot.meters.buildBudget >= towerDef.cost &&
        (selectedPad ? selectedPad.allowedTowerKinds.includes(towerDef.kind) : true),
      isSelected: selectedTowerId === towerDef.id,
      isAllowedOnSelectedPad: selectedPad
        ? selectedPad.allowedTowerKinds.includes(towerDef.kind)
        : true,
      connectionExplanations:
        selectedTower?.towerId === towerDef.id ? selectedTowerConnectionExplanations : []
    }));

  if (options.length === 0) {
    return undefined;
  }

  const activeInfo = options.find((option) => option.isSelected);

  return {
    ...(selectedPad ? { padId: selectedPad.id } : {}),
    ...(selectedTowerId ? { selectedTowerId } : {}),
    ...(selectedTower && selectedTowerDef
      ? {
          sellOption: {
            towerInstanceId: selectedTower.id,
            refund: towerSellRefund(selectedTowerDef.cost),
            refundRate: TOWER_SELL_REFUND_RATE
          }
        }
      : {}),
    options,
    ...(activeInfo ? { activeInfo } : {})
  };
}

function canModifyBuildout(phase: SimSnapshot["phase"]): boolean {
  return phase === "setup" || phase === "wave" || phase === "recap";
}

function connectionExplanationsForSnapshot(
  snapshot: SimSnapshot,
  towerInstanceId: string,
  towerDefs: readonly TowerDef[]
): string[] {
  return snapshot.previews.connections
    .filter(
      (connection) =>
        connection.sourceId === towerInstanceId || connection.targetIds.includes(towerInstanceId)
    )
    .flatMap((connection) => connectionExplanation(connection, towerDefs));
}

function connectionExplanation(
  connection: SimSnapshot["previews"]["connections"][number],
  towerDefs: readonly TowerDef[]
): readonly string[] {
  switch (connection.kind) {
    case "buffer-window":
      return ["Connected coverage: this queue can buffer traffic for Request Processor."];
    case "no-consumer":
      return ["Missing consumer: add a Request Processor with overlapping road coverage."];
    case "overload-warning":
      return ["Overload: queue slots are full; add processing or another buffer."];
    case "route-influence":
      return ["Route influence: this gate can steer new traffic across covered fork roads."];
    case "weak-coverage":
      return ["Weak coverage: this route has less downstream capacity than its sibling road."];
    case "coverage-overlap":
    case "support-aura": {
      const names = connection.targetIds
        .map((targetId) => towerDefs.find((towerDef) => towerDef.id === targetId)?.displayName)
        .filter((name): name is string => name !== undefined);

      return names.length > 0
        ? [`Connected coverage: overlaps ${names.join(", ")}.`]
        : ["Connected coverage: overlaps nearby component coverage."];
    }
  }
}
