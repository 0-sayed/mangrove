import type { TowerDef } from "@content/schemas";

interface SoftwareComponentCatalogEntry {
  readonly towerId: string;
  readonly kind: TowerDef["kind"];
  readonly displayName: string;
  readonly catalog: TowerDef["catalog"];
  readonly softwareConcept: string;
  readonly gameVerb: string;
  readonly behavior: string;
  readonly visualMethod: string;
  readonly developerNotes: string;
}

export interface SoftwareComponentCatalog {
  readonly schemaVersion: 1;
  readonly methodology: string;
  readonly components: readonly SoftwareComponentCatalogEntry[];
}

export const softwareComponentCatalog: SoftwareComponentCatalog = {
  schemaVersion: 1,
  methodology:
    "Every buildable component must have a software counterpart, a game verb, and a visual method that mimics the counterpart instead of falling back to generic direct-attack visuals.",
  components: [
    {
      towerId: "request-processor",
      kind: "processor",
      displayName: "Request Processor",
      catalog: {
        shortName: "Processor",
        role: "processing",
        iconAssetId: "building-request-processor-working",
        summary: "Claims nearby requests and completes them as work.",
        effect: "Claims and completes one basic request every 12 ticks."
      },
      softwareConcept: "Processor pool / request processor",
      gameVerb: "process",
      behavior:
        "A processor claims one request inside range, spends one work cycle on it, and completes it when enough capacity is available.",
      visualMethod:
        "Request-to-processor claim arc, processing pulse, completion ack. No weapon-style ray.",
      developerNotes:
        "Keep the simulator deterministic. Processor events should stay in process/work language, never weapon language."
    },
    {
      towerId: "request-queue",
      kind: "queue",
      displayName: "Request Queue",
      catalog: {
        shortName: "Queue",
        role: "control",
        iconAssetId: "building-queue-tower-filling",
        summary: "Buffers burst traffic so processors get more time.",
        effect: "Buffers up to 3 connected requests so processors can consume them."
      },
      softwareConcept: "Job queue / buffer",
      gameVerb: "buffer",
      behavior:
        "A queue enqueues only when it overlaps processor coverage, holds a limited number of active requests, and lets connected processors pull queued work after imminent live leaks are handled.",
      visualMethod: "Amber queue slot and buffer pulse at the request. No direct-attack line.",
      developerNotes:
        "Queue behavior should communicate finite capacity and missing consumers. Overflow and no-consumer warnings belong in previews or alerts, not hidden rules."
    },
    {
      towerId: "load-balancer-gate",
      kind: "load-balancer",
      displayName: "Load Balancer Gate",
      catalog: {
        shortName: "Balancer",
        role: "routing",
        iconAssetId: "building-ingress-tower-flowing",
        summary: "Moves pressure toward healthier lanes.",
        effect: "Routes new traffic at covered forks toward healthier downstream capacity."
      },
      softwareConcept: "Load balancer / routing policy",
      gameVerb: "route",
      behavior:
        "A load balancer changes eligible request paths at a fork toward the lane with stronger downstream capacity.",
      visualMethod: "Lane arrow and route split marker. No tower-to-road attack line.",
      developerNotes:
        "Routing should be path-level and explainable from coverage scores so the player can predict why traffic moved."
    }
  ]
} as const;

export function softwareComponentForTower(towerId: string): SoftwareComponentCatalogEntry {
  const component = softwareComponentCatalog.components.find((entry) => entry.towerId === towerId);

  if (!component) {
    throw new Error(`Missing software component ${towerId}`);
  }

  return component;
}

export function towerCatalogFor(towerId: string): TowerDef["catalog"] {
  return softwareComponentForTower(towerId).catalog;
}
