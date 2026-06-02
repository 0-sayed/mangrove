import type { CSSProperties } from "react";

import type { Command, SimSnapshot } from "@content/schemas";
import { atlasCssFrame } from "@game/gameplay-assets";

import { commandForBuildCardClick, type BuildPadMenuState } from "./build-menu";
import { createStartNextWaveCommand, type RunControls } from "./run-controller";
import { RUN_SPEED_OPTIONS, type RunSpeed } from "./useGameRun";
import type { HudWavePreview } from "./wave-preview";

interface HudProps {
  readonly snapshot: SimSnapshot;
  readonly controls: RunControls;
  readonly runSpeed: RunSpeed;
  readonly wavePreview?: HudWavePreview | undefined;
  readonly buildMenu?: BuildPadMenuState | undefined;
  readonly onCommand: (command: Command) => void;
  readonly onRestartLevel: () => void;
  readonly onRunSpeedChange: (runSpeed: RunSpeed) => void;
}

type MeterTone = "service-core-health" | "build-budget" | "pressure";

interface MeterProps {
  readonly label: string;
  readonly tooltip: string;
  readonly value: number;
  readonly tone: MeterTone;
}

interface HudIconProps {
  readonly tone: MeterTone;
}

interface CatalogIconProps {
  readonly iconAssetId: string;
}

function HudIcon({ tone }: HudIconProps) {
  const frame = atlasCssFrame(`ui-icon-${tone}`);
  const style: CSSProperties & {
    "--hud-icon-image": string;
    "--hud-icon-position": string;
    "--hud-icon-size": string;
  } = {
    "--hud-icon-image": `url(${frame.imageUrl})`,
    "--hud-icon-position": frame.backgroundPosition,
    "--hud-icon-size": frame.backgroundSize
  };

  return <span aria-hidden="true" className={`hud-icon hud-icon--${tone}`} style={style} />;
}

function CatalogIcon({ iconAssetId }: CatalogIconProps) {
  const frame = atlasCssFrame(iconAssetId);
  const style: CSSProperties & {
    "--catalog-icon-image": string;
    "--catalog-icon-position": string;
    "--catalog-icon-size": string;
  } = {
    "--catalog-icon-image": `url(${frame.imageUrl})`,
    "--catalog-icon-position": frame.backgroundPosition,
    "--catalog-icon-size": frame.backgroundSize
  };

  return <span aria-hidden="true" className="build-card__icon" style={style} />;
}

function Meter({ label, tooltip, value, tone }: MeterProps) {
  return (
    <span className={`meter meter--${tone}`} aria-label={label} data-tooltip={tooltip}>
      <HudIcon tone={tone} />
      <strong>{value}</strong>
      <span>{label}</span>
    </span>
  );
}

function formatRole(role: string): string {
  return role.slice(0, 1).toUpperCase() + role.slice(1);
}

function primaryComponentStat(option: { readonly role: string; readonly work: number }): {
  readonly label: string;
  readonly value: string;
} {
  if (option.role === "processing") {
    return { label: "Work", value: String(option.work) };
  }

  if (option.role === "control") {
    return { label: "Buffer", value: "3 slots" };
  }

  return { label: "Routing", value: "Health" };
}

function timingComponentStat(option: { readonly role: string; readonly cooldownTicks: number }): {
  readonly label: string;
  readonly value: string;
} {
  if (option.role === "control") {
    return { label: "Release", value: "Processor pull" };
  }

  if (option.role === "routing") {
    return { label: "Policy", value: "On spawn" };
  }

  return { label: "Cycle", value: `${String(option.cooldownTicks)} ticks` };
}

function formatSignedDelta(value: number): string {
  return value > 0 ? `+${String(value)}` : String(value);
}

function WaveRecapPanel({ recap }: { readonly recap: NonNullable<SimSnapshot["recap"]> }) {
  return (
    <aside className="wave-recap" aria-label="Wave recap">
      <div>
        <span>Wave Recap</span>
        <strong>{recap.waveId}</strong>
      </div>
      <dl>
        <div>
          <dt>Resolved</dt>
          <dd>{recap.enemiesResolved}</dd>
        </div>
        <div>
          <dt>Leaks</dt>
          <dd>{recap.leaks}</dd>
        </div>
        <div>
          <dt>Health</dt>
          <dd>{formatSignedDelta(recap.healthDelta)}</dd>
        </div>
        <div>
          <dt>Budget</dt>
          <dd>{formatSignedDelta(recap.budgetDelta)}</dd>
        </div>
      </dl>
      <p>{recap.lawText}</p>
    </aside>
  );
}

export function Hud({
  snapshot,
  controls,
  runSpeed,
  wavePreview,
  buildMenu,
  onCommand,
  onRestartLevel,
  onRunSpeedChange
}: HudProps) {
  const sellOption = buildMenu?.sellOption;
  const startWaveButtonLabel = controls.canStartNextWave
    ? `Begin ${controls.nextWaveLabel}`
    : controls.isAutoAdvancing
      ? `${controls.activeWaveLabel} Running`
      : snapshot.phase === "defeat"
        ? "Core Failed"
        : "All Waves Complete";

  return (
    <section className="hud" aria-label="Battlefield HUD">
      <div className="hud__status" aria-label="Run status">
        <span
          aria-label="Current objective"
          data-tooltip="Keep traffic from leaking into the core."
        >
          Protect Service Core
        </span>
        <span aria-label="Run phase" data-tooltip="Current run step.">
          {controls.phaseLabel}
        </span>
        <span aria-label="Active wave" data-tooltip="The current traffic wave.">
          {controls.activeWaveLabel}
        </span>
        <span className="sr-only" aria-label="Simulation tick" data-testid="sim-tick">
          {snapshot.tick}
        </span>
      </div>

      <div className="meters" aria-label="Core meters">
        <Meter
          label="Service Core Health"
          tooltip={METER_TOOLTIPS["service-core-health"]}
          value={snapshot.meters.townHealth}
          tone="service-core-health"
        />
        <Meter
          label="Build Budget"
          tooltip={METER_TOOLTIPS["build-budget"]}
          value={snapshot.meters.buildBudget}
          tone="build-budget"
        />
        <Meter
          label="Pressure"
          tooltip={METER_TOOLTIPS.pressure}
          value={snapshot.meters.pressure}
          tone="pressure"
        />
      </div>

      {wavePreview || snapshot.recap ? (
        <div className="wave-stack" aria-label="Wave information">
          {snapshot.recap ? <WaveRecapPanel recap={snapshot.recap} /> : null}
          {wavePreview ? (
            <aside className="wave-preview" aria-label="Next wave preview">
              <div>
                <span>Next Wave</span>
                <strong>{wavePreview.label}</strong>
              </div>
              <dl>
                <div>
                  <dt>Pressure</dt>
                  <dd>{wavePreview.pressureLabel}</dd>
                </div>
                <div>
                  <dt>Traffic</dt>
                  <dd>{wavePreview.enemiesLabel}</dd>
                </div>
              </dl>
              <p>{wavePreview.hint}</p>
            </aside>
          ) : null}
        </div>
      ) : null}

      <div className="hud__controls" aria-label="Run controls">
        <div className="speed-control" role="group" aria-label="Game speed">
          {RUN_SPEED_OPTIONS.map((speed) => (
            <button
              key={speed}
              type="button"
              aria-pressed={runSpeed === speed}
              onClick={() => {
                onRunSpeedChange(speed);
              }}
            >
              {speed === 0 ? "Pause" : `${String(speed)}x`}
            </button>
          ))}
        </div>
        <span
          className="tooltip-anchor"
          data-tooltip="Start the next traffic wave when defenses are ready."
        >
          <button
            type="button"
            disabled={!controls.canStartNextWave}
            onClick={() => {
              onCommand(createStartNextWaveCommand(controls));
            }}
          >
            {startWaveButtonLabel}
          </button>
        </span>
        <span
          className="tooltip-anchor"
          data-tooltip="Restart this level from the first build phase."
        >
          <button type="button" aria-label="Restart level" onClick={onRestartLevel}>
            Restart Level
          </button>
        </span>
      </div>

      {buildMenu ? (
        <div
          className={`build-bar${buildMenu.activeInfo ? " build-bar--has-info" : ""}`}
          aria-label="Component catalog"
        >
          <div className="build-bar__cards" role="group" aria-label="Buildable components">
            {buildMenu.options.map((option) => (
              <button
                key={option.towerId}
                type="button"
                className={`build-card${option.isSelected ? " build-card--selected" : ""}`}
                aria-label={
                  buildMenu.padId
                    ? `Build ${option.displayName} for ${String(option.cost)} budget`
                    : `Choose ${option.displayName} for ${String(option.cost)} budget`
                }
                aria-pressed={option.isSelected}
                data-tooltip={`${option.gameJob} ${option.softwareShadow}.`}
                disabled={!option.canBuild}
                onClick={() => {
                  onCommand(commandForBuildCardClick(buildMenu, option));
                }}
              >
                <CatalogIcon iconAssetId={option.iconAssetId} />
                <span>{option.shortName}</span>
                <strong>{option.cost}</strong>
              </button>
            ))}
          </div>

          {buildMenu.activeInfo ? (
            <aside className="component-info" aria-label="Selected component info">
              <div>
                <h2>{buildMenu.activeInfo.displayName}</h2>
                <span>{formatRole(buildMenu.activeInfo.role)}</span>
              </div>
              <p>
                <strong>Game job:</strong> {buildMenu.activeInfo.gameJob}
              </p>
              <p>
                <strong>Software shadow:</strong> {buildMenu.activeInfo.softwareShadow}
              </p>
              <p>{buildMenu.activeInfo.effect}</p>
              <dl>
                <div>
                  <dt>Range</dt>
                  <dd>{buildMenu.activeInfo.range.toFixed(1)}</dd>
                </div>
                <div>
                  <dt>{primaryComponentStat(buildMenu.activeInfo).label}</dt>
                  <dd>{primaryComponentStat(buildMenu.activeInfo).value}</dd>
                </div>
                <div>
                  <dt>{timingComponentStat(buildMenu.activeInfo).label}</dt>
                  <dd>{timingComponentStat(buildMenu.activeInfo).value}</dd>
                </div>
              </dl>
              {buildMenu.activeInfo.connectionExplanations.length > 0 ? (
                <ul className="component-info__connections" aria-label="Connected coverage">
                  {buildMenu.activeInfo.connectionExplanations.map((explanation) => (
                    <li key={explanation}>{explanation}</li>
                  ))}
                </ul>
              ) : null}
              {sellOption ? (
                <button
                  type="button"
                  className="component-info__sell"
                  data-tooltip={`${String(Math.round(sellOption.refundRate * 100))}% refund`}
                  onClick={() => {
                    onCommand({
                      type: "SellTower",
                      towerInstanceId: sellOption.towerInstanceId
                    });
                  }}
                >
                  {`Sell +${String(sellOption.refund)}`}
                </button>
              ) : null}
            </aside>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const METER_TOOLTIPS: Readonly<Record<MeterTone, string>> = {
  "service-core-health": "Service Core durability. Falls when traffic leaks through defenses.",
  "build-budget": "Build currency. Earned from waves and spent on towers.",
  pressure: "Incoming traffic pressure from the current wave."
};
