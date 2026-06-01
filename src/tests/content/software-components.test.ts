import { describe, expect, it } from "vitest";

import {
  softwareComponentCatalog,
  softwareComponentForTower,
  towerCatalogFor
} from "@content/software-components";
import { trafficSurgeTowerDefs } from "@content/traffic-surge-level";

describe("software component catalog", () => {
  it("documents game behavior and software methodology for every buildable component", () => {
    expect(softwareComponentCatalog.schemaVersion).toBe(1);
    expect(softwareComponentCatalog.methodology).toContain("software counterpart");

    for (const towerDef of trafficSurgeTowerDefs) {
      const component = softwareComponentForTower(towerDef.id);

      expect(component).toMatchObject({
        towerId: towerDef.id,
        kind: towerDef.kind,
        displayName: towerDef.displayName,
        catalog: towerDef.catalog
      });
      expect(component.softwareConcept.length).toBeGreaterThan(0);
      expect(component.gameVerb.length).toBeGreaterThan(0);
      expect(component.behavior.length).toBeGreaterThan(0);
      expect(component.visualMethod.length).toBeGreaterThan(0);
      expect(component.developerNotes.length).toBeGreaterThan(0);
    }
  });

  it("describes processors as claiming work instead of direct attacks", () => {
    expect(softwareComponentForTower("request-processor")).toMatchObject({
      kind: "processor",
      displayName: "Request Processor",
      softwareConcept: "Processor pool / request processor",
      gameVerb: "process",
      visualMethod:
        "Request-to-processor claim arc, processing pulse, completion ack. No weapon-style ray."
    });
  });

  it("describes queues as request buffers instead of slow traps", () => {
    expect(softwareComponentForTower("request-queue")).toMatchObject({
      displayName: "Request Queue",
      gameVerb: "buffer",
      behavior: expect.stringContaining("enqueues")
    });
  });

  it("exposes TowerDef catalog slices from the same source of truth", () => {
    expect(towerCatalogFor("request-processor")).toEqual({
      shortName: "Processor",
      role: "processing",
      iconAssetId: "building-request-processor-working",
      summary: "Claims nearby requests and completes them as work.",
      effect: "Claims and completes one basic request every 12 ticks."
    });
  });
});
