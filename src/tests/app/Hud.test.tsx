import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Hud } from "@app/Hud";
import {
  commandForBuildCardClick,
  type BuildPadMenuOption,
  type BuildPadMenuState
} from "@app/build-menu";
import {
  advanceRun,
  applyRunCommand,
  createInitialRun,
  getRunControls,
  toRunSnapshot,
  type GameRun
} from "@app/run-controller";

function advanceUntil(run: GameRun, phase: GameRun["game"]["phase"]): GameRun {
  let current = run;

  for (let tick = 0; tick < 1000 && current.game.phase !== phase; tick += 1) {
    current = advanceRun(current, 1);
  }

  return current;
}

describe("Hud", () => {
  it("renders TD meters with atlas-backed icons", () => {
    const run = createInitialRun(12345);
    const html = renderToString(
      <Hud
        snapshot={toRunSnapshot(run)}
        controls={getRunControls(run.game)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    for (const [label, tone] of [
      ["Service Core Health", "service-core-health"],
      ["Build Budget", "build-budget"],
      ["Pressure", "pressure"]
    ] as const) {
      expect(html).toContain(`aria-label="${label}"`);
      expect(html).toContain("hud-icon");
      expect(html).toContain(`hud-icon--${tone}`);
    }

    expect(html.match(/aria-hidden="true"/g)).toHaveLength(3);
    expect(html.match(/--hud-icon-image/g)).toHaveLength(3);
  });

  it("uses TD controls and removes prototype labels", () => {
    const run = createInitialRun(12345);
    const html = renderToString(
      <Hud
        snapshot={toRunSnapshot(run)}
        controls={getRunControls(run.game)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(html).not.toContain("Prepare");
    expect(html).not.toContain("No wave");
    expect(html).not.toContain("No Wave Available");
    expect(html).not.toContain("Start Normal Flow");
    expect(html).not.toContain(">Processors<");
    expect(html).toContain("Protect Service Core");
    expect(html).toContain("Service Core Health");
    expect(html).toContain("Build Budget");
    expect(html).toContain("Pressure");
    expect(html).toContain("Begin Normal Flow");
  });

  it("renders the provided next wave preview", () => {
    const run = createInitialRun(12345);
    const html = renderToString(
      <Hud
        snapshot={toRunSnapshot(run)}
        controls={getRunControls(run.game)}
        runSpeed={1}
        wavePreview={{
          label: "Normal Flow",
          pressureLabel: "Low pressure",
          enemiesLabel: "Request Runner",
          hint: "Basic traffic follows the main road."
        }}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(html).toContain('aria-label="Next wave preview"');
    expect(html).toContain("Normal Flow");
    expect(html).toContain("Low pressure");
    expect(html).toContain("Request Runner");
    expect(html).toContain("Basic traffic follows the main road.");
  });

  it("renders a concise post-wave recap with metrics and software law", () => {
    const started = applyRunCommand(createInitialRun(12345), {
      type: "StartWave",
      waveId: "wave-normal-flow"
    });
    const recap = advanceUntil(started, "recap");
    const html = renderToString(
      <Hud
        snapshot={{
          ...toRunSnapshot(recap),
          recap: {
            waveId: "wave-normal-flow",
            enemiesResolved: 4,
            leaks: 2,
            healthDelta: -2,
            budgetDelta: 21,
            lawText: "Throughput is capacity placed close to demand, not a label on a diagram."
          }
        }}
        controls={getRunControls(recap.game)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(html).toContain('aria-label="Wave recap"');
    expect(html).toContain("Wave Recap");
    expect(html).toContain("Resolved");
    expect(html).toContain(">4<");
    expect(html).toContain("Leaks");
    expect(html).toContain(">2<");
    expect(html).toContain("Health");
    expect(html).toContain("-2");
    expect(html).toContain("Budget");
    expect(html).toContain("+21");
    expect(html).toContain("Throughput is capacity placed close to demand");
  });

  it("renders catalog-driven build cards with tower info", () => {
    const run = createInitialRun(12345);
    const html = renderToString(
      <Hud
        snapshot={toRunSnapshot(run)}
        controls={getRunControls(run.game)}
        runSpeed={1}
        buildMenu={{
          selectedTowerId: "request-queue",
          sellOption: {
            towerInstanceId: "request-queue@pad-queue-a#0",
            refund: 18,
            refundRate: 0.75
          },
          activeInfo: {
            towerId: "request-queue",
            displayName: "Request Queue",
            shortName: "Queue",
            role: "control",
            iconAssetId: "building-queue-tower-filling",
            gameJob: "Buffers burst traffic so processors get more time.",
            softwareShadow: "Job queue / buffer",
            effect: "Buffers up to 3 connected requests so processors can consume them.",
            cost: 25,
            range: 2.2,
            work: 0,
            cooldownTicks: 30,
            canBuild: true,
            isSelected: true,
            isAllowedOnSelectedPad: true,
            connectionExplanations: [
              "Connected coverage: this queue can buffer traffic for Request Processor."
            ]
          },
          options: [
            {
              towerId: "request-processor",
              displayName: "Request Processor",
              shortName: "Processor",
              role: "processing",
              iconAssetId: "building-request-processor-working",
              gameJob: "Claims nearby requests and completes them as work.",
              softwareShadow: "Processor pool / request processing capacity",
              effect: "Claims and completes one basic request every 12 ticks.",
              cost: 30,
              range: 2.6,
              work: 3,
              cooldownTicks: 12,
              canBuild: true,
              isSelected: false,
              isAllowedOnSelectedPad: true,
              connectionExplanations: []
            },
            {
              towerId: "request-queue",
              displayName: "Request Queue",
              shortName: "Queue",
              role: "control",
              iconAssetId: "building-queue-tower-filling",
              gameJob: "Buffers burst traffic so processors get more time.",
              softwareShadow: "Job queue / buffer",
              effect: "Buffers up to 3 connected requests so processors can consume them.",
              cost: 25,
              range: 2.2,
              work: 0,
              cooldownTicks: 30,
              canBuild: true,
              isSelected: true,
              isAllowedOnSelectedPad: true,
              connectionExplanations: [
                "Connected coverage: this queue can buffer traffic for Request Processor."
              ]
            },
            {
              towerId: "load-balancer-gate",
              displayName: "Load Balancer Gate",
              shortName: "Balancer",
              role: "routing",
              iconAssetId: "building-ingress-tower-flowing",
              gameJob: "Moves pressure toward healthier lanes.",
              softwareShadow: "Traffic distribution toward healthier capacity",
              effect: "Routes new traffic at covered forks toward healthier downstream capacity.",
              cost: 35,
              range: 2.8,
              work: 0,
              cooldownTicks: 24,
              canBuild: true,
              isSelected: false,
              isAllowedOnSelectedPad: true,
              connectionExplanations: []
            }
          ]
        }}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(html).toContain("build-bar");
    expect(html).toContain('aria-label="Component catalog"');
    expect(html).toContain('aria-label="Choose Request Processor for 30 budget"');
    expect(html).toContain('aria-label="Choose Request Queue for 25 budget"');
    expect(html).toContain('aria-label="Choose Load Balancer Gate for 35 budget"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain(">Processor<");
    expect(html).toContain(">Queue<");
    expect(html).toContain(">Balancer<");
    expect(html).toContain("Request Queue");
    expect(html).toContain("Control");
    expect(html).toContain("Buffers burst traffic so processors get more time.");
    expect(html).toContain("Job queue / buffer");
    expect(html).toContain("Buffers up to 3 connected requests so processors can consume them.");
    expect(html).toContain(
      "Connected coverage: this queue can buffer traffic for Request Processor."
    );
    expect(html).toContain("Range");
    expect(html).toContain("Buffer");
    expect(html).toContain("Release");
    expect(html).toContain("Processor pull");
    expect(html).toContain("Sell +18");
    expect(html).toContain("75% refund");
  });

  it("builds immediately when a catalog card is clicked for a selected pad", () => {
    const option: BuildPadMenuOption = {
      towerId: "request-processor",
      displayName: "Request Processor",
      shortName: "Processor",
      role: "processing",
      iconAssetId: "building-request-processor-working",
      gameJob: "Claims nearby requests and completes them as work.",
      softwareShadow: "Processor pool / request processing capacity",
      effect: "Claims and completes one basic request every 12 ticks.",
      cost: 30,
      range: 2.6,
      work: 3,
      cooldownTicks: 12,
      canBuild: true,
      isSelected: false,
      isAllowedOnSelectedPad: true,
      connectionExplanations: []
    };
    const buildMenu: BuildPadMenuState = {
      padId: "pad-processor-a",
      options: [option]
    };

    expect(commandForBuildCardClick(buildMenu, option)).toEqual({
      type: "BuildTower",
      towerId: "request-processor",
      padId: "pad-processor-a"
    });
    expect(commandForBuildCardClick({ options: [option] }, option)).toEqual({
      type: "SetBuildIntent",
      towerId: "request-processor"
    });
  });

  it("renders a restart level control", () => {
    const run = createInitialRun(12345);
    const html = renderToString(
      <Hud
        snapshot={toRunSnapshot(run)}
        controls={getRunControls(run.game)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(html).toContain('aria-label="Restart level"');
    expect(html).toContain("Restart Level");
  });

  it("uses custom HUD tooltips without native title popups", () => {
    const run = createInitialRun(12345);
    const html = renderToString(
      <Hud
        snapshot={toRunSnapshot(run)}
        controls={getRunControls(run.game)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(html).toContain("data-tooltip=");
    expect(html).not.toContain("title=");
  });

  it("shows explicit start-wave button states while running, between waves, and after completion", () => {
    const started = applyRunCommand(createInitialRun(12345), {
      type: "StartWave",
      waveId: "wave-normal-flow"
    });
    const recap = advanceUntil(started, "recap");
    const {
      activeWaveId: _activeWaveId,
      activeWaveStartedTick: _activeWaveStartedTick,
      ...baseGame
    } = recap.game;
    void _activeWaveId;
    void _activeWaveStartedTick;
    const completedGame = {
      ...baseGame,
      phase: "complete" as const,
      completedWaveIds: baseGame.config.waves.map((wave) => wave.id)
    };

    const runningHtml = renderToString(
      <Hud
        snapshot={toRunSnapshot(started)}
        controls={getRunControls(started.game)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );
    const recapHtml = renderToString(
      <Hud
        snapshot={toRunSnapshot(recap)}
        controls={getRunControls(recap.game)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );
    const completedHtml = renderToString(
      <Hud
        snapshot={toRunSnapshot({ game: completedGame, pendingCommands: [] })}
        controls={getRunControls(completedGame)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(runningHtml).toContain("Normal Flow Running");
    expect(runningHtml).not.toContain("Start Normal Flow");
    expect(recapHtml).toContain("Begin Burst Surge");
    expect(recapHtml).not.toContain("Start Burst Surge");
    expect(completedHtml).toContain("All Waves Complete");
    expect(completedHtml).not.toContain("No Wave Available");
    expect(completedHtml).not.toContain("Start Complete");
  });

  it("does not label defeat as all waves complete", () => {
    const initial = createInitialRun(12345);
    const {
      activeWaveId: _activeWaveId,
      activeWaveStartedTick: _activeWaveStartedTick,
      ...game
    } = initial.game;
    void _activeWaveId;
    void _activeWaveStartedTick;
    const defeatedGame = {
      ...game,
      phase: "defeat" as const,
      meters: { townHealth: 0, buildBudget: 60, pressure: 0 }
    };
    const html = renderToString(
      <Hud
        snapshot={toRunSnapshot({ game: defeatedGame, pendingCommands: [] })}
        controls={getRunControls(defeatedGame)}
        runSpeed={1}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(html).toContain("Core Failed");
    expect(html).not.toContain("All Waves Complete");
  });

  it("renders a game speed segmented control", () => {
    const run = createInitialRun(12345);
    const html = renderToString(
      <Hud
        snapshot={toRunSnapshot(run)}
        controls={getRunControls(run.game)}
        runSpeed={2}
        onCommand={() => undefined}
        onRestartLevel={() => undefined}
        onRunSpeedChange={() => undefined}
      />
    );

    expect(html).toContain('aria-label="Game speed"');
    expect(html).toContain("Pause");
    expect(html).toContain("1x");
    expect(html).toContain("2x");
    expect(html).toContain("4x");
    expect(html).toContain('aria-pressed="true">2x');
  });
});
