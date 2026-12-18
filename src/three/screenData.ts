/** The simulated numbers behind the monitors in the control room. Pure functions of their inputs, so they never need a browser. */

/** A number between 0 and 1 that is always the same for the same seed and i. */
export const hash = (seed: number, i: number) => {
  let h = Math.imul(i, 0x85ebca6b) ^ Math.imul(seed + 1, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};

export const noise = (seed: number, x: number) => {
  const i = Math.floor(x);
  const f = x - i;
  const s = f * f * (3 - 2 * f);
  return hash(seed, i) * (1 - s) + hash(seed, i + 1) * s;
};

/** A smooth value between 0.18 and 0.9 that drifts as x grows. The same seed and x always give the same value. */
export const wave = (seed: number, x: number) => 0.18 + 0.72 * (0.72 * noise(seed, x) + 0.28 * noise(seed + 101, x * 3.3));
