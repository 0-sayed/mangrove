import { buildPadMenuForSnapshot } from "@app/build-menu";
import { DiagnosticsPanel } from "@app/DiagnosticsPanel";
import { ErrorBoundary } from "@app/ErrorBoundary";
import { GameOverScreen } from "@app/GameOverScreen";
import { Hud } from "@app/Hud";
import { useGameRun } from "@app/useGameRun";
import { wavePreviewForSnapshot } from "@app/wave-preview";
import {
  trafficSurgeEnemyDefs,
  trafficSurgeLevel,
  trafficSurgeMap,
  trafficSurgeTowerDefs
} from "@content/traffic-surge-level";
import { GameCanvas } from "@game/GameCanvas";

export function App() {
  const { snapshot, recentEvents, controls, runSpeed, sendCommand, restartLevel, setRunSpeed } =
    useGameRun();
  const buildMenu = buildPadMenuForSnapshot(
    trafficSurgeLevel,
    trafficSurgeMap,
    trafficSurgeTowerDefs,
    snapshot
  );
  const wavePreview = wavePreviewForSnapshot(snapshot, trafficSurgeEnemyDefs);

  return (
    <ErrorBoundary>
      <main className="app-shell">
        <Hud
          snapshot={snapshot}
          controls={controls}
          runSpeed={runSpeed}
          wavePreview={wavePreview}
          buildMenu={buildMenu}
          onCommand={sendCommand}
          onRestartLevel={restartLevel}
          onRunSpeedChange={setRunSpeed}
        />
        <GameCanvas
          level={trafficSurgeLevel}
          map={trafficSurgeMap}
          towerDefs={trafficSurgeTowerDefs}
          snapshot={snapshot}
          recentEvents={recentEvents}
          onCommand={sendCommand}
        />
        {snapshot.phase === "defeat" ? (
          <GameOverScreen snapshot={snapshot} controls={controls} onRestartLevel={restartLevel} />
        ) : null}
        <DiagnosticsPanel snapshot={snapshot} />
      </main>
    </ErrorBoundary>
  );
}
