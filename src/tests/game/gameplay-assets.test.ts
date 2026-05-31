import { describe, expect, it } from "vitest";

import {
  FIRST_PLAYABLE_ANIMATION_IDS,
  GAMEPLAY_ATLAS,
  TD_VISUAL_ASSET_IDS,
  animationFrameConfigs,
  animationFrameNames,
  atlasCssFrame,
  firstFrameName
} from "@game/gameplay-assets";

describe("gameplay asset registry", () => {
  it("points Phaser at the generated gameplay atlas files", () => {
    expect(GAMEPLAY_ATLAS.key).toBe("gameplay-atlas");
    expect(GAMEPLAY_ATLAS.imageUrl).toContain("gameplay-atlas.png");
    expect(GAMEPLAY_ATLAS.dataUrl).toContain("gameplay-atlas.json");
  });

  it("covers first-playable runtime asset ids with atlas-backed frames", () => {
    expect(FIRST_PLAYABLE_ANIMATION_IDS).toEqual([
      "map-ground-grass",
      "map-ground-plaza",
      "map-lane-traffic",
      "map-lane-job",
      "map-lane-data",
      "map-incident-portal",
      "map-service-core",
      "map-build-slot-ingress",
      "map-build-slot-processor",
      "map-build-slot-queue",
      "map-placement-preview-valid",
      "map-placement-preview-invalid",
      "building-ingress-tower-flowing",
      "building-ingress-tower-saturated",
      "building-ingress-tower-dropping",
      "building-request-processor-idle",
      "building-request-processor-working",
      "building-request-processor-saturated",
      "building-queue-tower-empty",
      "building-queue-tower-filling",
      "building-queue-tower-backing-up",
      "building-queue-tower-overflowing",
      "enemy-request-runner",
      "enemy-request-runner-queued",
      "enemy-request-runner-processing",
      "enemy-burst-swarm",
      "enemy-expiring",
      "effect-request-spawn",
      "effect-request-accepted",
      "effect-request-buffered",
      "effect-processor-start",
      "effect-ack-delivered",
      "effect-drop",
      "effect-timeout-expired",
      "effect-overflow",
      "effect-pressure-saturation",
      "effect-service-core-health-loss",
      "effect-selection-ring",
      "effect-budget-gain",
      "effect-wave-start",
      "effect-wave-end",
      "badge-api",
      "badge-queue",
      "badge-processor",
      "badge-storage-exit",
      "ui-frame-hud",
      "ui-icon-service-core-health",
      "ui-icon-budget",
      "ui-icon-pressure",
      "ui-meter-service-core-health",
      "ui-meter-budget",
      "ui-meter-pressure",
      "ui-button-start-wave",
      "ui-button-build-queue",
      "ui-control-processor-count",
      "ui-recap-delivered",
      "ui-recap-dropped",
      "ui-recap-pressure-peak"
    ]);

    for (const animationId of FIRST_PLAYABLE_ANIMATION_IDS) {
      expect(animationFrameNames(animationId).length).toBeGreaterThan(0);
    }
  });

  it("converts 1-based manifest ranges to zero-based Aseprite frame names", () => {
    expect(animationFrameNames("map-ground-grass")).toEqual([
      "gameplay-atlas 0.aseprite",
      "gameplay-atlas 1.aseprite"
    ]);
    expect(firstFrameName("building-ingress-tower-flowing")).toBe("gameplay-atlas 36.aseprite");
  });

  it("builds Phaser animation frame configs from atlas frame names", () => {
    expect(animationFrameConfigs("enemy-request-runner")).toEqual([
      { key: GAMEPLAY_ATLAS.key, frame: "gameplay-atlas 74.aseprite" },
      { key: GAMEPLAY_ATLAS.key, frame: "gameplay-atlas 75.aseprite" },
      { key: GAMEPLAY_ATLAS.key, frame: "gameplay-atlas 76.aseprite" },
      { key: GAMEPLAY_ATLAS.key, frame: "gameplay-atlas 77.aseprite" }
    ]);
  });

  it("exposes atlas slices for React HUD icons", () => {
    expect(atlasCssFrame("ui-icon-service-core-health")).toMatchObject({
      imageUrl: GAMEPLAY_ATLAS.imageUrl,
      backgroundPosition: "-360px -504px",
      backgroundSize: "600px 576px",
      width: 24,
      height: 24,
      sheetWidth: 1600,
      sheetHeight: 1536
    });
  });

  it("fails loudly for missing asset ids", () => {
    expect(() => animationFrameNames("missing-asset")).toThrow(
      "Missing gameplay animation missing-asset"
    );
  });

  it("maps required TD renderer roles to atlas-backed visual ids", () => {
    expect(Object.values(TD_VISUAL_ASSET_IDS)).toEqual(
      expect.arrayContaining([
        "building-request-processor-working",
        "building-queue-tower-filling",
        "building-ingress-tower-flowing",
        "enemy-request-runner",
        "effect-processor-start",
        "effect-ack-delivered",
        "effect-request-buffered",
        "effect-service-core-health-loss",
        "effect-pressure-saturation",
        "effect-selection-ring"
      ])
    );

    for (const animationId of Object.values(TD_VISUAL_ASSET_IDS)) {
      expect(animationFrameNames(animationId).length).toBeGreaterThan(0);
    }
  });
});
