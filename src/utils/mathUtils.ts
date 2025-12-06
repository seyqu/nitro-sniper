export const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const round = (value: number, decimals = 4): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

export const toPercent = (value: number, decimals = 2): number => round(value * 100, decimals);
