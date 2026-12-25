type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;

/** `amount` of `over` painted onto `base`, both as #rrggbb, with an optional alpha. For canvas, where CSS variables do not reach. */
export function mix(base: string, over: string, amount: number, alpha = 1): string {
  const [from, to] = [toRgb(base), toRgb(over)];
  return `rgb(${from.map((channel, index) => Math.round(channel + (to[index]! - channel) * amount)).join(' ')} / ${alpha})`;
}

export const fade = (hex: string, alpha: number): string => mix(hex, hex, 0, alpha);
