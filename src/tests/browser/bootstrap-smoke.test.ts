import { expect, type Locator, test } from "@playwright/test";

const BATTLEFIELD_WIDTH = 1280;
const BATTLEFIELD_HEIGHT = 720;
const BACKGROUND_RGB = { red: 20, green: 61, blue: 52 };
const LANE_STROKE_RGBS = [
  { red: 51, green: 92, blue: 77 },
  { red: 45, green: 84, blue: 71 },
  { red: 47, green: 82, blue: 70 },
  { red: 50, green: 96, blue: 83 }
] as const;
const WORKER_PAD_WORLD_POSITION = { x: 438, y: 154 };
const WORKER_TOWER_COST = 30;
const LANE_OVERLAY_REGION = {
  x: 130,
  y: 250,
  width: 650,
  height: 240
} as const;
const SPAWN_ASSET_REGION = {
  x: 126,
  y: 346,
  width: 48,
  height: 48
} as const;
const WORKER_TOWER_REGION = {
  x: 392,
  y: 178,
  width: 92,
  height: 52
} as const;
const COMBAT_SIGNAL_REGION = {
  x: 360,
  y: 150,
  width: 360,
  height: 180
} as const;
const MIN_CANVAS_VIEWPORT_COVERAGE = 0.72;
const NORMAL_FLOW_COMBAT_ADVANCE_MS = 3_200;
const NORMAL_FLOW_TO_RECAP_ADVANCE_MS = 13_000;

interface Rgb {
  readonly red: number;
  readonly green: number;
  readonly blue: number;
}

async function countNonBackgroundPixels(
  canvasLocator: Locator,
  region?: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }
) {
  return canvasLocator.evaluate(
    (element, { background, sampleRegion }) => {
      if (!(element instanceof HTMLCanvasElement)) {
        throw new Error("Expected a canvas element.");
      }

      const canvas = element;
      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = sampleRegion?.width ?? canvas.width;
      tempCanvas.height = sampleRegion?.height ?? canvas.height;
      const context = tempCanvas.getContext("2d");
      if (!context) {
        return 0;
      }

      context.drawImage(
        canvas,
        sampleRegion?.x ?? 0,
        sampleRegion?.y ?? 0,
        sampleRegion?.width ?? canvas.width,
        sampleRegion?.height ?? canvas.height,
        0,
        0,
        tempCanvas.width,
        tempCanvas.height
      );
      const { data } = context.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
      let nonBackground = 0;
      for (let index = 0; index < data.length; index += 4) {
        const red = data[index] ?? 0;
        const green = data[index + 1] ?? 0;
        const blue = data[index + 2] ?? 0;
        const alpha = data[index + 3] ?? 0;

        if (
          alpha > 0 &&
          Math.abs(red - background.red) +
            Math.abs(green - background.green) +
            Math.abs(blue - background.blue) >
            8
        ) {
          nonBackground += 1;
        }
      }
      return nonBackground;
    },
    { background: BACKGROUND_RGB, sampleRegion: region }
  );
}

async function countPixelsAwayFromColors(
  canvasLocator: Locator,
  region: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  },
  excludedColors: readonly Rgb[]
) {
  return canvasLocator.evaluate(
    (element, { colors, sampleRegion }) => {
      if (!(element instanceof HTMLCanvasElement)) {
        throw new Error("Expected a canvas element.");
      }

      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = sampleRegion.width;
      tempCanvas.height = sampleRegion.height;
      const context = tempCanvas.getContext("2d");
      if (!context) {
        return 0;
      }

      context.drawImage(
        element,
        sampleRegion.x,
        sampleRegion.y,
        sampleRegion.width,
        sampleRegion.height,
        0,
        0,
        tempCanvas.width,
        tempCanvas.height
      );

      const { data } = context.getImageData(0, 0, tempCanvas.width, tempCanvas.height);
      let signalPixels = 0;
      for (let index = 0; index < data.length; index += 4) {
        const red = data[index] ?? 0;
        const green = data[index + 1] ?? 0;
        const blue = data[index + 2] ?? 0;
        const alpha = data[index + 3] ?? 0;
        const isExcluded = colors.some(
          (color) =>
            Math.abs(red - color.red) +
              Math.abs(green - color.green) +
              Math.abs(blue - color.blue) <=
            52
        );

        if (alpha > 0 && !isExcluded) {
          signalPixels += 1;
        }
      }

      return signalPixels;
    },
    { colors: excludedColors, sampleRegion: region }
  );
}

async function captureCanvasRegion(
  canvasLocator: Locator,
  region: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  }
) {
  return canvasLocator.evaluate((element, sampleRegion) => {
    if (!(element instanceof HTMLCanvasElement)) {
      throw new Error("Expected a canvas element.");
    }

    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = sampleRegion.width;
    tempCanvas.height = sampleRegion.height;
    const context = tempCanvas.getContext("2d");
    if (!context) {
      return [];
    }

    context.drawImage(
      element,
      sampleRegion.x,
      sampleRegion.y,
      sampleRegion.width,
      sampleRegion.height,
      0,
      0,
      tempCanvas.width,
      tempCanvas.height
    );

    return Array.from(context.getImageData(0, 0, tempCanvas.width, tempCanvas.height).data);
  }, region);
}

function countChangedPixels(
  before: readonly number[],
  after: readonly number[],
  channelDistanceThreshold = 24
) {
  let changedPixels = 0;

  for (let index = 0; index < Math.min(before.length, after.length); index += 4) {
    const distance =
      Math.abs((before[index] ?? 0) - (after[index] ?? 0)) +
      Math.abs((before[index + 1] ?? 0) - (after[index + 1] ?? 0)) +
      Math.abs((before[index + 2] ?? 0) - (after[index + 2] ?? 0)) +
      Math.abs((before[index + 3] ?? 0) - (after[index + 3] ?? 0));

    if (distance > channelDistanceThreshold) {
      changedPixels += 1;
    }
  }

  return changedPixels;
}

async function readBuildBudget(budgetMeter: Locator) {
  const text = await budgetMeter.textContent();
  const match = text?.match(/(?<budget>\d+)/);

  if (!match?.groups) {
    throw new Error(`Expected a Build Budget meter, received ${text ?? "empty text"}.`);
  }

  return Number(match.groups.budget);
}

test("renders the playable shell and accepts browser battlefield input", async ({ page }) => {
  test.setTimeout(60_000);

  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      consoleErrors.push(message.text());
    }
  });

  await page.clock.install();
  await page.goto("/");
  await expect(page.getByLabel("Battlefield HUD")).toBeVisible();
  await expect(page.getByLabel("Core meters")).toContainText("Service Core Health");
  await expect(page.getByLabel("Core meters")).toContainText("Build Budget");
  await expect(page.getByLabel("Core meters")).toContainText("Pressure");
  await expect(page.getByLabel("Next wave preview")).toContainText("Normal Flow");
  await expect(page.getByLabel("Component catalog")).toBeVisible();
  await expect(page.getByLabel("Buildable components")).toContainText("Processor");
  await expect(page.getByLabel("Buildable components")).toContainText("Queue");
  await expect(page.getByLabel("Buildable components")).toContainText("Balancer");
  await expect(page.getByText("Start Normal Flow")).toHaveCount(0);
  await expect(page.getByText("No Wave Available")).toHaveCount(0);
  await expect(page.getByText("Prepare")).toHaveCount(0);
  await expect(page.getByText("Processors", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Mangrove")).toHaveCount(0);
  const gameCanvas = page.getByTestId("game-canvas");
  await expect(gameCanvas).toBeVisible();
  await expect(
    page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight)
  ).resolves.toBe(true);

  const battlefieldCanvas = page.locator("[data-testid='game-canvas'] canvas");
  await expect(battlefieldCanvas).toBeVisible();
  await battlefieldCanvas.scrollIntoViewIfNeeded();
  const initialCanvasBox = await battlefieldCanvas.boundingBox();
  const viewportSize = page.viewportSize();

  expect(initialCanvasBox).not.toBeNull();
  expect(viewportSize).not.toBeNull();

  if (!initialCanvasBox || !viewportSize) {
    throw new Error("Expected battlefield canvas and viewport dimensions.");
  }

  expect(
    (initialCanvasBox.width * initialCanvasBox.height) / (viewportSize.width * viewportSize.height)
  ).toBeGreaterThan(MIN_CANVAS_VIEWPORT_COVERAGE);
  await expect(page.getByLabel("Development diagnostics")).toHaveCount(0);
  await expect(page.getByLabel("Current objective")).toContainText("Protect Service Core");
  await expect(page.getByText("Trace the route")).toHaveCount(0);
  await expect(page.getByLabel("Build Budget")).toHaveAttribute("data-tooltip", /spent on towers/i);
  await page.getByLabel("Build Budget").hover();
  await expect(page.getByLabel("Build Budget")).not.toHaveAttribute("title");
  await expect
    .poll(() =>
      page.getByLabel("Build Budget").evaluate((element) => getComputedStyle(element).zIndex)
    )
    .toBe("30");
  await expect
    .poll(() =>
      page
        .getByLabel("Build Budget")
        .evaluate((element) => getComputedStyle(element, "::after").opacity)
    )
    .toBe("1");

  await expect
    .poll(() => countNonBackgroundPixels(battlefieldCanvas), { timeout: 5_000 })
    .toBeGreaterThan(3000);
  await expect
    .poll(() => countNonBackgroundPixels(battlefieldCanvas, LANE_OVERLAY_REGION), {
      timeout: 5_000
    })
    .toBeGreaterThan(1200);
  await expect
    .poll(
      () =>
        countPixelsAwayFromColors(battlefieldCanvas, SPAWN_ASSET_REGION, [
          BACKGROUND_RGB,
          ...LANE_STROKE_RGBS
        ]),
      { timeout: 5_000 }
    )
    .toBeGreaterThan(80);
  const processorPadPixelsBeforePlacement = await captureCanvasRegion(
    battlefieldCanvas,
    WORKER_TOWER_REGION
  );
  const buildBudgetMeter = page.getByLabel("Build Budget");
  const budgetBeforePlacement = await readBuildBudget(buildBudgetMeter);
  const boundingBox = await battlefieldCanvas.boundingBox();
  expect(boundingBox).not.toBeNull();

  if (!boundingBox) {
    throw new Error("Expected battlefield canvas to have a bounding box.");
  }

  await expect(page.getByLabel("Component catalog")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Choose Request Processor for 30 budget" })
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Choose Request Queue for 25 budget" })
  ).toBeEnabled();
  await expect(
    page.getByRole("button", { name: "Choose Load Balancer Gate for 35 budget" })
  ).toBeEnabled();
  await page.getByRole("button", { name: "Choose Request Processor for 30 budget" }).click();
  await expect(page.getByLabel("Selected component info")).toContainText("Request Processor");

  await page.mouse.click(
    boundingBox.x + (WORKER_PAD_WORLD_POSITION.x / BATTLEFIELD_WIDTH) * boundingBox.width,
    boundingBox.y + (WORKER_PAD_WORLD_POSITION.y / BATTLEFIELD_HEIGHT) * boundingBox.height
  );
  await expect
    .poll(() => readBuildBudget(buildBudgetMeter), { timeout: 5_000 })
    .toBe(budgetBeforePlacement - WORKER_TOWER_COST);
  await expect
    .poll(
      async () =>
        countChangedPixels(
          processorPadPixelsBeforePlacement,
          await captureCanvasRegion(battlefieldCanvas, WORKER_TOWER_REGION)
        ),
      {
        timeout: 5_000
      }
    )
    .toBeGreaterThan(120);
  await expect(
    page.getByRole("button", { name: "Choose Request Processor for 30 budget" })
  ).toBeEnabled();

  await expect(page.getByRole("button", { name: "Begin Normal Flow" })).toBeEnabled();
  const combatPixelsBeforeWave = await captureCanvasRegion(battlefieldCanvas, COMBAT_SIGNAL_REGION);

  await page.keyboard.press("Space");
  await expect(page.getByLabel("Run phase")).toContainText("Wave");
  await expect(page.getByLabel("Active wave")).toContainText("Normal Flow");
  await expect(page.getByText("Watch pressure")).toHaveCount(0);
  await expect(page.getByText("wave-normal-flow")).toHaveCount(0);

  await page.clock.fastForward(NORMAL_FLOW_COMBAT_ADVANCE_MS);
  await expect
    .poll(async () => Number(await page.getByTestId("sim-tick").textContent()))
    .toBeGreaterThan(25);
  await expect
    .poll(
      () =>
        captureCanvasRegion(battlefieldCanvas, COMBAT_SIGNAL_REGION).then((pixels) =>
          countChangedPixels(combatPixelsBeforeWave, pixels)
        ),
      { timeout: 5_000 }
    )
    .toBeGreaterThan(240);

  await page.clock.fastForward(NORMAL_FLOW_TO_RECAP_ADVANCE_MS - NORMAL_FLOW_COMBAT_ADVANCE_MS);
  await expect
    .poll(async () => Number(await page.getByTestId("sim-tick").textContent()))
    .toBeGreaterThan(90);

  await expect(page.getByLabel("Run phase")).toContainText("Recap", {
    timeout: 5_000
  });
  await expect(page.getByRole("button", { name: "Begin Burst Surge" })).toBeEnabled();
  await expect(page.getByText("Build defenses before Flood Wave")).toHaveCount(0);
  expect(consoleErrors).toEqual([]);
});
