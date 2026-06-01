import Phaser from "phaser";

import type { Command, MapDef, SimEvent, SimSnapshot, TowerDef } from "@content/schemas";
import { validateSimEvent } from "@content/schemas";
import type { SimEvent as EventLogEvent } from "@sim/event-log";
import {
  BATTLEFIELD_VIEW,
  battlefieldCombatEffects,
  battlefieldEnemyWorldPosition,
  battlefieldEnemies,
  battlefieldLandmarks,
  battlefieldQueueStatuses,
  battlefieldRouteMarkers,
  battlefieldTacticalOverlays,
  battlefieldTowers,
  buildPadWorldPosition,
  pathWorldPoints,
  towerBodyAnimationId,
  towerLabelText
} from "@game/battlefield-view";
import { startNextWaveCommand } from "@game/battlefield-input";
import {
  FIRST_PLAYABLE_ANIMATION_IDS,
  GAMEPLAY_ATLAS,
  TD_VISUAL_ASSET_IDS,
  animationFrameConfigs
} from "@game/gameplay-assets";
import { recentEventsIndicateReset } from "@game/combat-effects";

export interface BattlefieldSceneOptions {
  readonly map: MapDef;
  readonly towerDefs: readonly TowerDef[];
  readonly snapshot: SimSnapshot;
  readonly recentEvents: readonly EventLogEvent[];
  readonly onCommand: (command: Command) => void;
}

interface TowerRender {
  readonly body: Phaser.GameObjects.Sprite;
  readonly badge: Phaser.GameObjects.Sprite;
  readonly label: Phaser.GameObjects.Text;
}

interface EnemyRender {
  readonly body: Phaser.GameObjects.Sprite;
}

const BATTLEFIELD_DEPTH = {
  terrain: 0,
  terrainDetail: 2,
  path: 10,
  buildPad: 20,
  overlay: 24,
  enemy: 25,
  tower: 30,
  effect: 45,
  badge: 50,
  label: 70
} as const;

export class BattlefieldScene extends Phaser.Scene {
  readonly #map: MapDef;
  readonly #towerDefsById: ReadonlyMap<string, TowerDef>;
  readonly #onCommand: (command: Command) => void;
  #snapshot: SimSnapshot;
  #recentEvents: readonly SimEvent[] = [];
  #staticMapLayer?: Phaser.GameObjects.Container;
  #padsLayer?: Phaser.GameObjects.Container;
  #enemyLayer?: Phaser.GameObjects.Container;
  #towerLayer?: Phaser.GameObjects.Container;
  #labelLayer?: Phaser.GameObjects.Container;
  #combatEffectsLayer?: Phaser.GameObjects.Container;
  #tacticalOverlayLayer?: Phaser.GameObjects.Container;
  readonly #consumedEffectIds = new Set<string>();
  readonly #tacticalOverlayObjects: Phaser.GameObjects.GameObject[] = [];
  readonly #queueStatusObjects: Phaser.GameObjects.GameObject[] = [];
  readonly #towerRenders = new Map<string, TowerRender>();
  readonly #enemyRenders = new Map<string, EnemyRender>();

  public constructor(options: BattlefieldSceneOptions) {
    super("battlefield-scene");

    this.#map = options.map;
    this.#snapshot = options.snapshot;
    this.#recentEvents = schemaValidEvents(options.recentEvents);
    this.#onCommand = options.onCommand;
    this.#towerDefsById = new Map(options.towerDefs.map((towerDef) => [towerDef.id, towerDef]));
  }

  public preload(): void {
    this.load.atlas(GAMEPLAY_ATLAS.key, GAMEPLAY_ATLAS.imageUrl, GAMEPLAY_ATLAS.dataUrl);
  }

  public create(): void {
    this.cameras.main.setBackgroundColor("#163832");
    this.cameras.main.setBounds(0, 0, BATTLEFIELD_VIEW.width, BATTLEFIELD_VIEW.height);
    this.createAssetAnimations();
    this.createRenderLayers();
    this.drawTerrain();
    this.drawLanePaths();
    this.drawBuildPads();
    this.registerInputHandlers();
    this.renderSnapshot();
  }

  public setSnapshot(snapshot: SimSnapshot): void {
    this.#snapshot = snapshot;

    if (this.sys.isActive()) {
      this.renderSnapshot();
    }
  }

  public setRecentEvents(recentEvents: readonly EventLogEvent[]): void {
    this.#recentEvents = schemaValidEvents(recentEvents);

    if (recentEventsIndicateReset(this.#recentEvents)) {
      this.#consumedEffectIds.clear();
    }

    if (this.sys.isActive()) {
      this.renderCombatEffects();
    }
  }

  private createRenderLayers(): void {
    this.#staticMapLayer = this.add.container(0, 0).setDepth(BATTLEFIELD_DEPTH.path);
    this.#padsLayer = this.add.container(0, 0).setDepth(BATTLEFIELD_DEPTH.buildPad);
    this.#enemyLayer = this.add.container(0, 0).setDepth(BATTLEFIELD_DEPTH.enemy);
    this.#towerLayer = this.add.container(0, 0).setDepth(BATTLEFIELD_DEPTH.tower);
    this.#labelLayer = this.add.container(0, 0).setDepth(BATTLEFIELD_DEPTH.label);
    this.#combatEffectsLayer = this.add.container(0, 0).setDepth(BATTLEFIELD_DEPTH.effect);
    this.#tacticalOverlayLayer = this.add.container(0, 0).setDepth(BATTLEFIELD_DEPTH.overlay);
  }

  private createAssetAnimations(): void {
    for (const animationId of FIRST_PLAYABLE_ANIMATION_IDS) {
      if (this.anims.exists(animationId)) {
        continue;
      }

      this.anims.create({
        key: animationId,
        frames: animationFrameConfigs(animationId),
        frameRate: animationId.startsWith("effect-") ? 6 : 4,
        repeat: animationId.startsWith("effect-") ? 0 : -1
      });
    }
  }

  private addAssetSprite(
    x: number,
    y: number,
    animationId: string,
    scale = 1,
    depth: number = BATTLEFIELD_DEPTH.terrain,
    layer?: Phaser.GameObjects.Container
  ): Phaser.GameObjects.Sprite {
    const sprite = this.add
      .sprite(x, y, GAMEPLAY_ATLAS.key)
      .setScale(scale)
      .setDepth(depth)
      .play(animationId);

    layer?.add(sprite);

    return sprite;
  }

  private addTileGrid(
    startX: number,
    startY: number,
    columns: number,
    rows: number,
    animationId: string,
    depth: number = BATTLEFIELD_DEPTH.terrain,
    layer?: Phaser.GameObjects.Container
  ): void {
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        this.addAssetSprite(startX + column * 64, startY + row * 64, animationId, 1, depth, layer);
      }
    }
  }

  private drawTerrain(): void {
    const background = this.add
      .rectangle(0, 0, BATTLEFIELD_VIEW.width, BATTLEFIELD_VIEW.height, 0x143d34, 1)
      .setOrigin(0)
      .setDepth(BATTLEFIELD_DEPTH.terrain);
    this.#staticMapLayer?.add(background);
    this.addTileGrid(
      32,
      32,
      20,
      12,
      "map-ground-grass",
      BATTLEFIELD_DEPTH.terrainDetail,
      this.#staticMapLayer
    );
  }

  private drawLanePaths(): void {
    const graphics = this.add.graphics().setDepth(BATTLEFIELD_DEPTH.path);
    this.#staticMapLayer?.add(graphics);

    for (const path of this.#map.paths) {
      const points = pathWorldPoints(this.#map, path.id);

      graphics.lineStyle(54, 0x335c4d, 0.84);
      this.strokePolyline(graphics, points);
    }

    graphics.lineStyle(2, 0xd8f3dc, 0.72);
    graphics.fillStyle(0xd8f3dc, 0.82);
    for (const marker of battlefieldRouteMarkers(this.#map)) {
      this.drawArrowHead(graphics, marker.position, marker.angle, 16);
    }

    for (const landmark of battlefieldLandmarks(this.#map)) {
      const animationId = landmark.kind === "portal" ? "map-incident-portal" : "map-service-core";
      this.addAssetSprite(
        landmark.position.x,
        landmark.position.y,
        animationId,
        1,
        BATTLEFIELD_DEPTH.path,
        this.#staticMapLayer
      );
      graphics.lineStyle(4, landmark.kind === "portal" ? 0x8ecae6 : 0xffb703, 0.9);
      graphics.strokeCircle(landmark.position.x, landmark.position.y, 34);
    }
  }

  private drawBuildPads(): void {
    const outlinePositions: { readonly x: number; readonly y: number }[] = [];

    for (const pad of this.#map.buildPads) {
      const position = buildPadWorldPosition(this.#map, pad.id);
      const animationId =
        pad.allowedTowerKinds.length > 1
          ? "map-build-slot-ingress"
          : pad.allowedTowerKinds.includes("processor")
            ? "map-build-slot-processor"
            : pad.allowedTowerKinds.includes("queue")
              ? "map-build-slot-queue"
              : "map-build-slot-ingress";

      this.addAssetSprite(
        position.x,
        position.y,
        animationId,
        1.1,
        BATTLEFIELD_DEPTH.buildPad,
        this.#padsLayer
      ).setAlpha(0.72);
      outlinePositions.push(position);
    }

    const graphics = this.add.graphics().setDepth(BATTLEFIELD_DEPTH.buildPad);
    this.#padsLayer?.add(graphics);

    graphics.lineStyle(2, 0xf8f5ec, 0.55);

    for (const position of outlinePositions) {
      graphics.strokeRoundedRect(position.x - 43, position.y - 43, 86, 86, 8);
    }
  }

  private registerInputHandlers(): void {
    const emitStartWaveCommand = (event: KeyboardEvent) => {
      if (event.repeat) {
        return;
      }

      this.emitCommand(startNextWaveCommand(this.#snapshot));
    };
    const keyboard = this.input.keyboard;

    keyboard?.on("keydown-SPACE", emitStartWaveCommand);
    keyboard?.on("keydown-ENTER", emitStartWaveCommand);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      keyboard?.off("keydown-SPACE", emitStartWaveCommand);
      keyboard?.off("keydown-ENTER", emitStartWaveCommand);
    });
  }

  private emitCommand(command: Command | undefined): void {
    if (command) {
      this.#onCommand(command);
    }
  }

  private renderSnapshot(): void {
    const visibleTowerIds = new Set<string>();
    const visibleEnemyIds = new Set<string>();

    for (const tower of battlefieldTowers(this.#snapshot)) {
      visibleTowerIds.add(tower.id);
      this.ensureTowerRender(tower);
    }

    for (const enemy of battlefieldEnemies(this.#snapshot)) {
      visibleEnemyIds.add(enemy.id);
      this.ensureEnemyRender(enemy);
    }

    for (const [towerId, render] of this.#towerRenders) {
      if (!visibleTowerIds.has(towerId)) {
        render.body.destroy();
        render.badge.destroy();
        render.label.destroy();
        this.#towerRenders.delete(towerId);
      }
    }

    for (const [enemyId, render] of this.#enemyRenders) {
      if (!visibleEnemyIds.has(enemyId)) {
        render.body.destroy();
        this.#enemyRenders.delete(enemyId);
      }
    }

    this.renderTacticalOverlays();
    this.renderQueueStatuses();
    this.renderCombatEffects();
  }

  private ensureTowerRender(tower: SimSnapshot["towers"][number]): TowerRender {
    const existingRender = this.#towerRenders.get(tower.id);

    if (existingRender) {
      return existingRender;
    }

    const position = buildPadWorldPosition(this.#map, tower.padId);
    const def = this.#towerDefsById.get(tower.towerId);
    const body = this.add
      .sprite(position.x, position.y, GAMEPLAY_ATLAS.key)
      .setScale(1.1)
      .setDepth(BATTLEFIELD_DEPTH.tower)
      .play(towerBodyAnimationId(def));
    const badge = this.add
      .sprite(position.x + 34, position.y - 32, GAMEPLAY_ATLAS.key)
      .setScale(0.52)
      .setDepth(BATTLEFIELD_DEPTH.badge)
      .play(this.badgeAnimationId(def));
    const label = this.add
      .text(position.x, position.y + 50, towerLabelText(def, tower.towerId), {
        backgroundColor: "rgba(17, 23, 33, 0.72)",
        color: "#f8f5ec",
        fontFamily: "monospace",
        fontSize: "14px",
        padding: { x: 6, y: 3 }
      })
      .setOrigin(0.5)
      .setDepth(BATTLEFIELD_DEPTH.label);
    this.#towerLayer?.add(body);
    this.#labelLayer?.add([badge, label]);

    const render = { body, badge, label };
    this.#towerRenders.set(tower.id, render);

    return render;
  }

  private ensureEnemyRender(enemy: SimSnapshot["enemies"][number]): EnemyRender {
    const position = battlefieldEnemyWorldPosition(this.#map, this.#snapshot, enemy);
    const existingRender = this.#enemyRenders.get(enemy.id);

    if (existingRender) {
      existingRender.body.setPosition(position.x, position.y);
      return existingRender;
    }

    const render = {
      body: this.addAssetSprite(
        position.x,
        position.y,
        TD_VISUAL_ASSET_IDS.enemy,
        0.72,
        BATTLEFIELD_DEPTH.enemy,
        this.#enemyLayer
      )
    };
    this.#enemyRenders.set(enemy.id, render);

    return render;
  }

  private badgeAnimationId(def: TowerDef | undefined): string {
    if (def?.kind === "processor") {
      return "badge-processor";
    }

    if (def?.kind === "queue") {
      return "badge-queue";
    }

    return "badge-storage-exit";
  }

  private strokePolyline(
    graphics: Phaser.GameObjects.Graphics,
    points: readonly { readonly x: number; readonly y: number }[]
  ): void {
    for (let index = 1; index < points.length; index += 1) {
      const previous = points[index - 1];
      const current = points[index];

      if (previous && current) {
        graphics.lineBetween(previous.x, previous.y, current.x, current.y);
      }
    }
  }

  private renderTacticalOverlays(): void {
    for (const object of this.#tacticalOverlayObjects.splice(0)) {
      object.destroy();
    }

    for (const overlay of battlefieldTacticalOverlays(this.#map, this.#snapshot)) {
      const graphics = this.add.graphics().setDepth(BATTLEFIELD_DEPTH.overlay);
      this.#tacticalOverlayLayer?.add(graphics);

      if (overlay.kind === "range") {
        graphics.lineStyle(3, 0x8ecae6, 0.54);
        graphics.strokeCircle(overlay.position.x, overlay.position.y, overlay.radius ?? 0);
      } else if (overlay.kind === "weak-coverage") {
        graphics.lineStyle(7, 0xff595e, 0.28);
        this.strokePolyline(graphics, overlay.points ?? [overlay.position]);
        graphics.lineStyle(2, 0xfff3b0, 0.72);
        graphics.strokeCircle(overlay.position.x, overlay.position.y, 20);
      } else {
        graphics.lineStyle(3, overlay.kind === "route-arrow" ? 0xffb703 : 0xa7c957, 0.64);
        this.strokePolyline(graphics, overlay.points ?? [overlay.position]);
        const points = overlay.points ?? [];
        const start = points.at(-2);
        const end = points.at(-1);
        if (start && end) {
          this.drawArrowHead(graphics, end, Math.atan2(end.y - start.y, end.x - start.x), 16);
        }
      }

      this.#tacticalOverlayObjects.push(graphics);
    }
  }

  private renderQueueStatuses(): void {
    for (const object of this.#queueStatusObjects.splice(0)) {
      object.destroy();
    }

    for (const status of battlefieldQueueStatuses(this.#map, this.#snapshot)) {
      const color = this.queueStatusColor(status.state);
      const graphics = this.add.graphics().setDepth(BATTLEFIELD_DEPTH.label);
      const x = status.position.x - 52;
      const y = status.position.y - 78;
      graphics.fillStyle(0x111721, 0.82);
      graphics.fillRoundedRect(x, y, 104, 34, 5);
      graphics.lineStyle(2, color, 0.9);
      graphics.strokeRoundedRect(x, y, 104, 34, 5);

      for (let index = 0; index < status.capacity; index += 1) {
        const slotX = status.position.x - 34 + index * 23;
        const isFilled = index < status.usedSlots;
        graphics.fillStyle(isFilled ? 0xffb703 : 0x26323a, isFilled ? 0.95 : 0.92);
        graphics.fillRoundedRect(slotX, y + 7, 15, 9, 3);
        graphics.lineStyle(1, isFilled ? 0xfff3b0 : 0x75917f, 0.75);
        graphics.strokeRoundedRect(slotX, y + 7, 15, 9, 3);
      }

      const label = this.add
        .text(status.position.x, y + 24, status.label, {
          color: status.state === "no-consumer" ? "#ffd6d6" : "#f8f5ec",
          fontFamily: "monospace",
          fontSize: "10px"
        })
        .setOrigin(0.5)
        .setDepth(BATTLEFIELD_DEPTH.label);

      this.#labelLayer?.add([graphics, label]);
      this.#queueStatusObjects.push(graphics, label);
    }
  }

  private queueStatusColor(
    state: ReturnType<typeof battlefieldQueueStatuses>[number]["state"]
  ): number {
    switch (state) {
      case "linked":
        return 0x80ed99;
      case "no-consumer":
        return 0xff595e;
      case "overloaded":
        return 0xffb703;
      case "idle":
        return 0x8ecae6;
    }
  }

  private renderCombatEffects(): void {
    for (const effect of battlefieldCombatEffects(this.#map, this.#snapshot, this.#recentEvents)) {
      if (this.#consumedEffectIds.has(effect.id)) {
        continue;
      }

      this.#consumedEffectIds.add(effect.id);
      this.spawnCombatEffect(effect);
    }
  }

  private spawnCombatEffect(effect: ReturnType<typeof battlefieldCombatEffects>[number]): void {
    const graphics = this.add.graphics().setDepth(BATTLEFIELD_DEPTH.effect);
    this.#combatEffectsLayer?.add(graphics);
    const effectObjects: Phaser.GameObjects.GameObject[] = [graphics];
    let didDrawEffect = true;

    switch (effect.kind) {
      case "process":
        if (!effect.from || !effect.to) {
          didDrawEffect = false;
          break;
        }
        this.drawProcessorWorkEffect(graphics, effect.from, effect.to);
        break;
      case "leak":
        if (!effect.from || !effect.to) {
          didDrawEffect = false;
          break;
        }
        graphics.lineStyle(8, 0xff595e, 0.9);
        graphics.lineBetween(effect.from.x, effect.from.y, effect.to.x, effect.to.y);
        break;
      case "route-split":
        if (!effect.from || !effect.to) {
          didDrawEffect = false;
          break;
        }
        graphics.lineStyle(5, 0xffb703, 0.82);
        graphics.lineBetween(effect.from.x, effect.from.y, effect.to.x, effect.to.y);
        this.drawArrowHead(
          graphics,
          effect.to,
          Math.atan2(effect.to.y - effect.from.y, effect.to.x - effect.from.x),
          22
        );
        break;
      case "resolved":
      case "queue":
      case "queue-release": {
        const color = this.effectPulseColor(effect.kind);
        if (effect.kind === "queue") {
          this.drawQueueIntakeEffect(graphics, effect.position, color);
          effectObjects.push(this.spawnEffectRequestSprite(effect.position));
          break;
        }
        if (effect.kind === "queue-release" && effect.from && effect.to) {
          this.drawQueueReleaseEffect(graphics, effect.to, color);
          effectObjects.push(this.spawnEffectRequestSprite(effect.to));
        }
        if (effect.kind !== "queue-release") {
          graphics.lineStyle(5, color, 0.86);
          graphics.strokeCircle(effect.position.x, effect.position.y, 22);
          graphics.fillStyle(color, 0.32);
          graphics.fillCircle(effect.position.x, effect.position.y, 24);
        }
        break;
      }
    }

    if (!didDrawEffect) {
      for (const object of effectObjects) {
        object.destroy();
      }
      return;
    }

    this.tweens.add({
      targets: effectObjects,
      alpha: 0,
      duration: this.combatEffectDuration(effect.kind),
      onComplete: () => {
        for (const object of effectObjects) {
          object.destroy();
        }
      }
    });
  }

  private combatEffectDuration(
    effectKind: ReturnType<typeof battlefieldCombatEffects>[number]["kind"]
  ): number {
    switch (effectKind) {
      case "queue":
      case "queue-release":
        return 1600;
      case "process":
        return 1100;
      default:
        return 900;
    }
  }

  private drawProcessorWorkEffect(
    graphics: Phaser.GameObjects.Graphics,
    from: { readonly x: number; readonly y: number },
    to: { readonly x: number; readonly y: number }
  ): void {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const distance = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
    const pulseSpacing = Math.min(42, distance / 5);

    graphics.lineStyle(3, 0x4cc9f0, 0.5);
    graphics.strokeCircle(from.x, from.y, 16);

    for (const offset of [pulseSpacing * 3, pulseSpacing * 2, pulseSpacing]) {
      const point = {
        x: to.x - Math.cos(angle) * offset,
        y: to.y - Math.sin(angle) * offset
      };
      graphics.fillStyle(0x4cc9f0, 0.86);
      graphics.fillCircle(point.x, point.y, 7);
      graphics.lineStyle(2, 0xffffff, 0.64);
      graphics.strokeCircle(point.x, point.y, 11);
    }

    graphics.fillStyle(0x80ed99, 0.56);
    graphics.fillCircle(to.x, to.y, 22);
    this.drawRequestPayloadMarker(graphics, to);
    this.drawProcessorTargetBrackets(graphics, to);
  }

  private drawProcessorTargetBrackets(
    graphics: Phaser.GameObjects.Graphics,
    point: { readonly x: number; readonly y: number }
  ): void {
    const outer = 34;
    const inner = 16;

    graphics.lineStyle(5, 0x80ed99, 0.96);
    graphics.lineBetween(point.x - outer, point.y - outer, point.x - inner, point.y - outer);
    graphics.lineBetween(point.x - outer, point.y - outer, point.x - outer, point.y - inner);
    graphics.lineBetween(point.x + outer, point.y - outer, point.x + inner, point.y - outer);
    graphics.lineBetween(point.x + outer, point.y - outer, point.x + outer, point.y - inner);
    graphics.lineBetween(point.x - outer, point.y + outer, point.x - inner, point.y + outer);
    graphics.lineBetween(point.x - outer, point.y + outer, point.x - outer, point.y + inner);
    graphics.lineBetween(point.x + outer, point.y + outer, point.x + inner, point.y + outer);
    graphics.lineBetween(point.x + outer, point.y + outer, point.x + outer, point.y + inner);
  }

  private drawQueueIntakeEffect(
    graphics: Phaser.GameObjects.Graphics,
    point: { readonly x: number; readonly y: number },
    color: number
  ): void {
    graphics.lineStyle(5, color, 0.92);
    graphics.strokeCircle(point.x, point.y, 24);
    graphics.lineStyle(2, 0xffffff, 0.72);
    graphics.strokeCircle(point.x, point.y, 14);
    graphics.fillStyle(color, 0.2);
    graphics.fillCircle(point.x, point.y, 18);

    for (const offsetX of [-12, 0, 12]) {
      graphics.lineStyle(2, color, 0.72);
      graphics.lineBetween(point.x + offsetX, point.y - 31, point.x + offsetX, point.y - 20);
      graphics.lineBetween(point.x + offsetX - 4, point.y - 24, point.x + offsetX, point.y - 20);
      graphics.lineBetween(point.x + offsetX + 4, point.y - 24, point.x + offsetX, point.y - 20);
    }
  }

  private drawQueueReleaseEffect(
    graphics: Phaser.GameObjects.Graphics,
    to: { readonly x: number; readonly y: number },
    color: number
  ): void {
    graphics.lineStyle(4, color, 0.78);
    graphics.strokeCircle(to.x, to.y, 20);
    graphics.lineStyle(2, 0xffffff, 0.7);
    graphics.strokeCircle(to.x, to.y, 12);
    graphics.fillStyle(color, 0.22);
    graphics.fillCircle(to.x, to.y, 12);
    this.drawRequestPayloadMarker(graphics, to);
  }

  private spawnEffectRequestSprite(point: {
    readonly x: number;
    readonly y: number;
  }): Phaser.GameObjects.Sprite {
    const sprite = this.addAssetSprite(
      point.x,
      point.y,
      TD_VISUAL_ASSET_IDS.enemy,
      0.82,
      BATTLEFIELD_DEPTH.effect,
      this.#combatEffectsLayer
    );
    sprite.setAlpha(0.98);

    return sprite;
  }

  private drawRequestPayloadMarker(
    graphics: Phaser.GameObjects.Graphics,
    point: { readonly x: number; readonly y: number }
  ): void {
    graphics.fillStyle(0x4cc9f0, 0.96);
    graphics.fillTriangle(point.x, point.y - 13, point.x + 13, point.y, point.x, point.y + 13);
    graphics.fillTriangle(point.x, point.y - 13, point.x - 13, point.y, point.x, point.y + 13);
    graphics.lineStyle(3, 0xffffff, 0.92);
    graphics.strokeCircle(point.x, point.y, 11);
    graphics.fillStyle(0xffffff, 0.95);
    graphics.fillCircle(point.x, point.y, 4);
  }

  private drawArrowHead(
    graphics: Phaser.GameObjects.Graphics,
    point: { readonly x: number; readonly y: number },
    angle: number,
    size: number
  ): void {
    const leftAngle = angle + Math.PI * 0.78;
    const rightAngle = angle - Math.PI * 0.78;
    graphics.fillTriangle(
      point.x,
      point.y,
      point.x + Math.cos(leftAngle) * size,
      point.y + Math.sin(leftAngle) * size,
      point.x + Math.cos(rightAngle) * size,
      point.y + Math.sin(rightAngle) * size
    );
  }

  private effectPulseColor(effectKind: "resolved" | "queue" | "queue-release"): number {
    switch (effectKind) {
      case "resolved":
        return 0x80ed99;
      case "queue-release":
        return 0xffb703;
      case "queue":
        return 0x4cc9f0;
    }
  }

  private gridToWorld(point: { readonly x: number; readonly y: number }): {
    readonly x: number;
    readonly y: number;
  } {
    return {
      x: BATTLEFIELD_VIEW.originX + point.x * BATTLEFIELD_VIEW.tileSize,
      y: BATTLEFIELD_VIEW.originY + point.y * BATTLEFIELD_VIEW.tileSize
    };
  }
}

function schemaValidEvents(events: readonly EventLogEvent[]): readonly SimEvent[] {
  return events.flatMap((event) => {
    const result = validateSimEvent(event);

    return result.ok ? [result.value] : [];
  });
}
