export type ScoredMode = "shooter1" | "basketball" | "potions";

export const POTIONS_SCORE_MULTIPLIER = 3;

export function modeScore(rawScore: number, mode: ScoredMode): number {
  return Math.floor(rawScore) * (mode === "potions" ? POTIONS_SCORE_MULTIPLIER : 1);
}

/** Serialize cumulative checkpoints; only credit new earnings, including after respawn. */
export function createScoreCheckpoint<T>(write: (delta: number) => Promise<T>) {
  let credited = 0;
  let queue: Promise<unknown> = Promise.resolve();
  return (earned: number): Promise<T | undefined> => {
    const task = queue.then(async () => {
      if (!Number.isSafeInteger(earned) || earned < 0) throw new Error("Invalid earned score");
      const delta = earned - credited;
      if (delta <= 0) return undefined;
      const result = await write(delta);
      credited = earned;
      return result;
    });
    queue = task.catch(() => undefined);
    return task;
  };
}