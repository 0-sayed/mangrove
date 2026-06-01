import Phaser from "phaser";
import { useEffect, useRef, type PointerEvent } from "react";

import type { Command, LevelConfig, MapDef, SimSnapshot, TowerDef } from "@content/schemas";
import type { SimEvent } from "@sim/event-log";
import {
  buildPadCommandForWorldPoint,
  buildIntentDismissalCommandForWorldPoint,
  buildPadSelectionCommandForWorldPoint
} from "@game/battlefield-input";
import { BATTLEFIELD_VIEW } from "@game/battlefield-view";
import { BattlefieldScene } from "@game/BattlefieldScene";
import { clientPointToWorldPoint } from "@game/pointer-transform";

export interface GameCanvasProps {
  readonly level: LevelConfig;
  readonly map: MapDef;
  readonly towerDefs: readonly TowerDef[];
  readonly snapshot: SimSnapshot;
  readonly recentEvents: readonly SimEvent[];
  readonly onCommand: (command: Command) => void;
}

export function GameCanvas({
  level,
  map,
  towerDefs,
  snapshot,
  recentEvents,
  onCommand
}: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BattlefieldScene | null>(null);
  const latestSnapshotRef = useRef(snapshot);
  const latestRecentEventsRef = useRef(recentEvents);
  const latestOnCommandRef = useRef(onCommand);

  useEffect(() => {
    latestSnapshotRef.current = snapshot;
    sceneRef.current?.setSnapshot(snapshot);
  }, [snapshot]);

  useEffect(() => {
    latestOnCommandRef.current = onCommand;
  }, [onCommand]);

  useEffect(() => {
    latestRecentEventsRef.current = recentEvents;
    sceneRef.current?.setRecentEvents(recentEvents);
  }, [recentEvents]);

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    const canvas = event.currentTarget.querySelector("canvas");

    if (!canvas) {
      return;
    }

    const worldPoint = clientPointToWorldPoint(canvas.getBoundingClientRect(), event);
    const command =
      buildPadCommandForWorldPoint(level, map, towerDefs, latestSnapshotRef.current, worldPoint) ??
      buildPadSelectionCommandForWorldPoint(map, latestSnapshotRef.current, worldPoint) ??
      buildIntentDismissalCommandForWorldPoint(map, latestSnapshotRef.current, worldPoint);

    if (command) {
      latestOnCommandRef.current(command);
    }
  };

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const scene = new BattlefieldScene({
      map,
      towerDefs,
      snapshot: latestSnapshotRef.current,
      recentEvents: latestRecentEventsRef.current,
      onCommand: (command) => {
        latestOnCommandRef.current(command);
      }
    });
    sceneRef.current = scene;

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: BATTLEFIELD_VIEW.width,
      height: BATTLEFIELD_VIEW.height,
      backgroundColor: "#163832",
      scene: [scene],
      scale: {
        mode: Phaser.Scale.ENVELOP,
        autoCenter: Phaser.Scale.CENTER_BOTH
      }
    });

    return () => {
      sceneRef.current = null;
      game.destroy(true);
    };
  }, [level, map, towerDefs]);

  return (
    <section
      ref={containerRef}
      className="game-canvas"
      data-testid="game-canvas"
      onPointerDown={handlePointerDown}
    />
  );
}
