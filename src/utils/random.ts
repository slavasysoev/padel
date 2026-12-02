const parkMillerMultiplier = 16807;
const parkMillerModulus = 2147483647;
const uniformSumMean = 1.5;
const normalNoiseScale = 1.15;

/** Deterministic generator (Park–Miller) — for decorations, so the background doesn't change. */
export function seededRandom(seed: number): () => number {
  return () => {
    seed = (seed * parkMillerMultiplier) % parkMillerModulus;
    return seed / parkMillerModulus;
  };
}

/** Approximately normal noise with mean 0 and σ ≈ 0.57. */
export function normalNoise(): number {
  return (Math.random() + Math.random() + Math.random() - uniformSumMean) * normalNoiseScale;
}

/** Uniformly picks one of the items; pass a seeded generator for reproducible picks. */
export function randomPick<T>(items: readonly T[], random: () => number = Math.random): T {
  return items[Math.floor(random() * items.length)];
}
