import type { EnemyDef, LevelConfig, MapDef, TowerDef, WaveDef } from "@content/schemas";
import { towerCatalogFor } from "@content/software-components";

export const tdContractFixtureMap: MapDef = {
  id: "map-traffic-surge-contract",
  size: { width: 16, height: 9 },
  paths: [
    {
      id: "road-main",
      portalId: "incident-portal-1",
      coreId: "service-core",
      points: [
        { x: 0, y: 4 },
        { x: 4, y: 4 },
        { x: 8, y: 6 }
      ],
      length: 12
    }
  ],
  buildPads: [
    { id: "pad-processor-a", x: 4, y: 3, allowedTowerKinds: ["processor"] },
    { id: "pad-queue-a", x: 5, y: 5, allowedTowerKinds: ["queue"] },
    { id: "pad-load-balancer-a", x: 7, y: 4, allowedTowerKinds: ["load-balancer"] }
  ],
  portals: [{ id: "incident-portal-1", x: 0, y: 4 }],
  cores: [{ id: "service-core", x: 8, y: 6 }]
};

export const requestProcessorDef: TowerDef = {
  id: "request-processor",
  kind: "processor",
  displayName: "Request Processor",
  cost: 30,
  range: 2.5,
  targets: ["ground"],
  combat: { work: 1, cooldownTicks: 12 },
  catalog: towerCatalogFor("request-processor"),
  softwareShadow: "Processor pool / request processing capacity"
};

const requestRunnerDef: EnemyDef = {
  id: "request-runner",
  kind: "request-runner",
  displayName: "Request Runner",
  maxHealth: 3,
  speed: 1,
  leakDamage: 1,
  reward: 2,
  traits: ["normal-request"]
};

const normalFlowWave: WaveDef = {
  id: "wave-normal-flow",
  displayName: "Normal Flow",
  preview: {
    enemyKinds: ["request-runner"],
    pressure: "low",
    hint: "Basic traffic follows the main road."
  },
  spawns: [
    { tick: 0, enemyId: requestRunnerDef.id, pathId: "road-main", count: 3, intervalTicks: 20 }
  ],
  budgetReward: 10
};

export const tdContractFixtureLevel: LevelConfig = {
  id: "traffic-surge-contract-fixture",
  mapId: tdContractFixtureMap.id,
  startingState: {
    townHealth: 20,
    buildBudget: 60,
    pressure: 0
  },
  availableTowerIds: [requestProcessorDef.id],
  waves: [normalFlowWave],
  recapLaws: [
    {
      id: "law-processor-throughput",
      afterWaveId: normalFlowWave.id,
      text: "Request Processors turn active request work into completed work, but only within capacity."
    }
  ]
};

export const tdContractFixtureTowerDefs = [requestProcessorDef] as const;
export const tdContractFixtureEnemyDefs = [requestRunnerDef] as const;
