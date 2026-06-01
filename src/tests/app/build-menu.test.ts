import { describe, expect, it } from "vitest";

import { buildPadMenuForSnapshot } from "@app/build-menu";
import {
  trafficSurgeLevel,
  trafficSurgeMap,
  trafficSurgeTowerDefs
} from "@content/traffic-surge-level";
import type { SimSnapshot } from "@content/schemas";

const snapshot: SimSnapshot = {
  tick: 0,
  phase: "setup",
  meters: { townHealth: 20, buildBudget: 60, pressure: 0 },
  towers: [],
  enemies: [],
  workSignals: [],
  alerts: [],
  buildIntent: {},
  selection: { entityId: "pad-processor-a" },
  hover: {},
  previews: { ranges: [], connections: [] }
};

describe("build menu model", () => {
  it("returns a bottom-bar catalog before a pad is selected", () => {
    expect(
      buildPadMenuForSnapshot(trafficSurgeLevel, trafficSurgeMap, trafficSurgeTowerDefs, {
        ...snapshot,
        selection: {},
        buildIntent: { towerId: "request-queue" }
      })
    ).toEqual({
      selectedTowerId: "request-queue",
      options: [
        expect.objectContaining({
          towerId: "request-processor",
          shortName: "Processor",
          role: "processing",
          iconAssetId: "building-request-processor-working",
          canBuild: true,
          isSelected: false
        }),
        expect.objectContaining({
          towerId: "request-queue",
          shortName: "Queue",
          role: "control",
          iconAssetId: "building-queue-tower-filling",
          canBuild: true,
          isSelected: true
        }),
        expect.objectContaining({
          towerId: "load-balancer-gate",
          shortName: "Balancer",
          role: "routing",
          iconAssetId: "building-ingress-tower-flowing",
          canBuild: true,
          isSelected: false
        })
      ],
      activeInfo: expect.objectContaining({
        towerId: "request-queue",
        displayName: "Request Queue",
        effect: "Buffers up to 3 connected requests so processors can consume them."
      })
    });
  });

  it("offers every allowed tower for the selected empty pad", () => {
    expect(
      buildPadMenuForSnapshot(trafficSurgeLevel, trafficSurgeMap, trafficSurgeTowerDefs, snapshot)
    ).toEqual({
      padId: "pad-processor-a",
      options: [
        expect.objectContaining({
          towerId: "request-processor",
          displayName: "Request Processor",
          shortName: "Processor",
          role: "processing",
          cost: 30,
          canBuild: true
        }),
        expect.objectContaining({
          towerId: "request-queue",
          displayName: "Request Queue",
          shortName: "Queue",
          role: "control",
          cost: 25,
          canBuild: true
        }),
        expect.objectContaining({
          towerId: "load-balancer-gate",
          displayName: "Load Balancer Gate",
          shortName: "Balancer",
          role: "routing",
          cost: 35,
          canBuild: true
        })
      ]
    });
  });

  it("shows the build menu during waves and drops pad context on occupied pads", () => {
    expect(
      buildPadMenuForSnapshot(trafficSurgeLevel, trafficSurgeMap, trafficSurgeTowerDefs, {
        ...snapshot,
        phase: "wave"
      })
    ).toEqual(
      expect.objectContaining({
        padId: "pad-processor-a",
        options: expect.arrayContaining([
          expect.objectContaining({
            towerId: "request-processor",
            canBuild: true
          })
        ])
      })
    );
    expect(
      buildPadMenuForSnapshot(trafficSurgeLevel, trafficSurgeMap, trafficSurgeTowerDefs, {
        ...snapshot,
        selection: { entityId: "request-processor@pad-processor-a#0" },
        towers: [
          {
            id: "request-processor@pad-processor-a#0",
            towerId: "request-processor",
            padId: "pad-processor-a",
            cooldownRemainingTicks: 0
          }
        ]
      })
    ).toEqual({
      selectedTowerId: "request-processor",
      sellOption: {
        towerInstanceId: "request-processor@pad-processor-a#0",
        refund: 22,
        refundRate: 0.75
      },
      activeInfo: expect.objectContaining({ towerId: "request-processor" }),
      options: expect.any(Array)
    });
  });

  it("shows selected tower details when an occupied pad is inspected with a build intent", () => {
    expect(
      buildPadMenuForSnapshot(trafficSurgeLevel, trafficSurgeMap, trafficSurgeTowerDefs, {
        ...snapshot,
        buildIntent: { towerId: "request-queue" },
        selection: { entityId: "request-queue@pad-queue-a#0" },
        previews: {
          ranges: [],
          connections: [
            {
              sourceId: "request-queue@pad-queue-a#0",
              targetIds: ["request-processor@pad-processor-a#0"],
              kind: "buffer-window"
            }
          ]
        },
        towers: [
          {
            id: "request-queue@pad-queue-a#0",
            towerId: "request-queue",
            padId: "pad-queue-a",
            cooldownRemainingTicks: 0
          },
          {
            id: "request-processor@pad-processor-a#0",
            towerId: "request-processor",
            padId: "pad-processor-a",
            cooldownRemainingTicks: 0
          }
        ]
      })
    ).toEqual(
      expect.objectContaining({
        selectedTowerId: "request-queue",
        sellOption: expect.objectContaining({
          towerInstanceId: "request-queue@pad-queue-a#0"
        }),
        activeInfo: expect.objectContaining({
          towerId: "request-queue",
          gameJob: "Buffers burst traffic so processors get more time.",
          softwareShadow: "Buffer capacity that buys nearby processors time",
          connectionExplanations: [
            "Connected coverage: this queue can buffer traffic for Request Processor."
          ]
        })
      })
    );
  });

  it("shows built tower details when the occupied pad remains selected", () => {
    expect(
      buildPadMenuForSnapshot(trafficSurgeLevel, trafficSurgeMap, trafficSurgeTowerDefs, {
        ...snapshot,
        selection: { entityId: "pad-processor-a" },
        towers: [
          {
            id: "request-processor@pad-processor-a#0",
            towerId: "request-processor",
            padId: "pad-processor-a",
            cooldownRemainingTicks: 0
          }
        ]
      })
    ).toEqual(
      expect.objectContaining({
        selectedTowerId: "request-processor",
        sellOption: expect.objectContaining({
          towerInstanceId: "request-processor@pad-processor-a#0"
        }),
        activeInfo: expect.objectContaining({ towerId: "request-processor" })
      })
    );
  });

  it("includes inbound connection explanations for the inspected target tower", () => {
    expect(
      buildPadMenuForSnapshot(trafficSurgeLevel, trafficSurgeMap, trafficSurgeTowerDefs, {
        ...snapshot,
        selection: { entityId: "request-processor@pad-processor-a#0" },
        previews: {
          ranges: [],
          connections: [
            {
              sourceId: "request-queue@pad-queue-a#0",
              targetIds: ["request-processor@pad-processor-a#0"],
              kind: "buffer-window"
            }
          ]
        },
        towers: [
          {
            id: "request-queue@pad-queue-a#0",
            towerId: "request-queue",
            padId: "pad-queue-a",
            cooldownRemainingTicks: 0
          },
          {
            id: "request-processor@pad-processor-a#0",
            towerId: "request-processor",
            padId: "pad-processor-a",
            cooldownRemainingTicks: 0
          }
        ]
      })
    ).toEqual(
      expect.objectContaining({
        selectedTowerId: "request-processor",
        activeInfo: expect.objectContaining({
          towerId: "request-processor",
          connectionExplanations: [
            "Connected coverage: this queue can buffer traffic for Request Processor."
          ]
        })
      })
    );
  });
});
