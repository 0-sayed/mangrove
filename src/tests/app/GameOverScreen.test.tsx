import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { GameOverScreen } from "@app/GameOverScreen";
import { createInitialRun, getRunControls, toRunSnapshot } from "@app/run-controller";

describe("GameOverScreen", () => {
  it("renders a server-crashed defeat screen with restart control", () => {
    const initial = createInitialRun(12345);
    const snapshot = toRunSnapshot({
      ...initial,
      game: {
        ...initial.game,
        phase: "defeat",
        meters: { ...initial.game.meters, townHealth: 0, pressure: 0 }
      }
    });
    const html = renderToString(
      <GameOverScreen
        snapshot={snapshot}
        controls={getRunControls({ ...initial.game, phase: "defeat" })}
        onRestartLevel={() => undefined}
      />
    );

    expect(html).toContain("role=\"alertdialog\"");
    expect(html).toContain("Your server crashed");
    expect(html).toContain("Service Core Health reached 0");
    expect(html).toContain("Core failed");
    expect(html).toContain("aria-label=\"Restart level after game over\"");
    expect(html).toContain("Restart Level");
  });
});
