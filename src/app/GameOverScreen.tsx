import type { SimSnapshot } from "@content/schemas";

import type { RunControls } from "./run-controller";

interface GameOverScreenProps {
  readonly snapshot: SimSnapshot;
  readonly controls: RunControls;
  readonly onRestartLevel: () => void;
}

export function GameOverScreen({ snapshot, controls, onRestartLevel }: GameOverScreenProps) {
  return (
    <section
      className="game-over"
      role="alertdialog"
      aria-labelledby="game-over-title"
      aria-describedby="game-over-description"
    >
      <div className="game-over__panel">
        <p className="game-over__eyebrow">Service Core Offline</p>
        <h1 id="game-over-title">Your server crashed</h1>
        <p id="game-over-description">
          {`Service Core Health reached ${String(snapshot.meters.townHealth)}. ${controls.activeWaveLabel}.`}
        </p>
        <button
          type="button"
          aria-label="Restart level after game over"
          onClick={onRestartLevel}
        >
          Restart Level
        </button>
      </div>
    </section>
  );
}
