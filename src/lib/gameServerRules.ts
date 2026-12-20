export type GameServerId = "main" | "us1" | "us2";
export interface ServerMeasurement { id: GameServerId; samples: number[] }

// Failed probes never count as fast responses. Median ignores one noisy sample.
export function fastestGameServer(measurements: ServerMeasurement[]): GameServerId {
  let selected: GameServerId = "main";
  let fastest = Infinity;
  for (const measurement of measurements) {
    const samples = measurement.samples.filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
    if (samples.length < 2) continue;
    const median = samples[Math.floor(samples.length / 2)]!;
    if (median < fastest) { fastest = median; selected = measurement.id; }
  }
  return selected;
}

export function isGameServerId(value: unknown): value is GameServerId {
  return value === "main" || value === "us1" || value === "us2";
}