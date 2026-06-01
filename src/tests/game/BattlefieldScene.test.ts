import { describe, expect, it } from "vitest";

import { recentEventsIndicateReset } from "@game/combat-effects";

describe("BattlefieldScene", () => {
  it("detects event streams that reset combat effect ids", () => {
    expect(recentEventsIndicateReset([])).toBe(true);
    expect(
      recentEventsIndicateReset([{ tick: 0, type: "wave.started", waveId: "wave-normal-flow" }])
    ).toBe(true);
    expect(
      recentEventsIndicateReset([{ tick: 4, type: "wave.started", waveId: "wave-normal-flow" }])
    ).toBe(false);
  });
});
