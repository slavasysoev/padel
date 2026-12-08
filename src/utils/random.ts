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
export function hashRandom(first: number, second: number): number {
  const value = Math.sin(first * hashWeightA + second * hashWeightB) * hashScale;
  return value - Math.floor(value);
}

// Constants of the integer hash (murmur-style mixing).
const hashSeed = 0x9e3779b9;
const hashMultiplierFirst = 0x85ebca6b;
const hashSaltOffset = 0x632be5ab;
const hashMultiplierSecond = 0xc2b2ae35;
const hashShiftFirst = 15;
const hashMultiplierThird = 0x2c1b3c6d;
const hashShiftSecond = 13;
const uint32Range = 4294967296;

/** Pseudo-random [0, 1) fixed by an integer and a salt; independent draws for different salts. */
export function integerHashRandom(index: number, salt: number): number {
  let hash =
    Math.imul(index ^ hashSeed, hashMultiplierFirst) ^
    Math.imul(salt + hashSaltOffset, hashMultiplierSecond);
  hash = Math.imul(hash ^ (hash >>> hashShiftFirst), hashMultiplierThird);
  hash ^= hash >>> hashShiftSecond;
  return (hash >>> 0) / uint32Range;
}

/** Approximately normal noise with mean 0 and σ ≈ 0.57. */
export function normalNoise(): number {
  return (Math.random() + Math.random() + Math.random() - uniformSumMean) * normalNoiseScale;
}

/** Uniformly picks one of the items; pass a seeded generator for reproducible picks. */
export function randomPick<T>(items: readonly T[], random: () => number = Math.random): T {
  return items[Math.floor(random() * items.length)];
}

/** One of the items, fixed by an integer and a salt (see `integerHashRandom`). */
export function hashPick<T>(items: readonly T[], index: number, salt: number): T {
  return randomPick(items, () => integerHashRandom(index, salt));
}

/** Picks one of the items, each as likely as its weight is against the others. */
export function pickByWeight<T>(items: readonly T[], weightOf: (item: T) => number): T {
  const weights = items.map(weightOf);
  let roll = Math.random() * weights.reduce((sum, weight) => sum + weight, 0);
  const index = weights.findIndex((weight) => {
    roll -= weight;
    return roll < 0;
  });
  return items[Math.max(index, 0)];
}

/** Picks each choice with its chance, `otherwise` with the chance left over. */
export function pickByChance<T>(
  choices: readonly (readonly [T, number])[],
  otherwise: T,
  random: () => number = Math.random,
): T {
  const roll = random();
  let chancesSum = 0;
  for (const [choice, chance] of choices) {
    chancesSum += chance;
    if (roll < chancesSum) {
      return choice;
    }
  }
  return otherwise;
}
