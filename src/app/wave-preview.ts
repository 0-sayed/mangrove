import type { EnemyDef, SimSnapshot } from "@content/schemas";

export interface HudWavePreview {
  readonly label: string;
  readonly pressureLabel: string;
  readonly enemiesLabel: string;
  readonly hint: string;
}

const WAVE_LABELS: Readonly<Record<string, string>> = {
  "wave-normal-flow": "Normal Flow",
  "wave-burst-surge": "Burst Surge",
  "wave-hot-shard": "Hot Shard"
};

const PRESSURE_LABELS: Readonly<
  Record<NonNullable<SimSnapshot["previews"]["nextWave"]>["pressure"], string>
> = {
  low: "Low pressure",
  medium: "Medium pressure",
  high: "High pressure"
};

export function wavePreviewForSnapshot(
  snapshot: SimSnapshot,
  enemyDefs: readonly EnemyDef[]
): HudWavePreview | undefined {
  if (snapshot.phase !== "setup" && snapshot.phase !== "recap") {
    return undefined;
  }

  const preview = snapshot.previews.nextWave;

  if (!preview) {
    return undefined;
  }

  const enemiesLabel = preview.enemyKinds
    .map(
      (enemyKind) =>
        enemyDefs.find((enemyDef) => enemyDef.kind === enemyKind)?.displayName ?? enemyKind
    )
    .join(", ");

  return {
    label: WAVE_LABELS[preview.waveId] ?? preview.waveId,
    pressureLabel: PRESSURE_LABELS[preview.pressure],
    enemiesLabel,
    hint: preview.hint
  };
}
