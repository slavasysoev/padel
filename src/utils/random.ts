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

const hashWeightA = 12.9898;
const hashWeightB = 78.233;
const hashScale = 43758.5453;

/** Pseudo-random 0..1 fixed by two numbers: looks random, but the same inputs always give the same value. */
export function hashRandom(a: number, b: number): number {
  const value = Math.sin(a * hashWeightA + b * hashWeightB) * hashScale;
  return value - Math.floor(value);
}

/** Approximately normal noise with mean 0 and σ ≈ 0.57. */
export function normalNoise(): number {
  return (Math.random() + Math.random() + Math.random() - uniformSumMean) * normalNoiseScale;
}

/** Uniformly picks one of the items; pass a seeded generator for reproducible picks. */
export function randomPick<T>(items: readonly T[], random: () => number = Math.random): T {
  return items[Math.floor(random() * items.length)];
}
