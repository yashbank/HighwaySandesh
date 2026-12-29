// Colour maths for the "own colours" option. Keeps every text readable.
export type Rgb = [number, number, number];

export const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
export const toHex = (c: Rgb) => "#" + c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
export const mix = (a: string, b: string, amount: number) => {
  const x = toRgb(a), y = toRgb(b);
  return toHex(x.map((v, i) => v + (y[i] - v) * amount) as Rgb);
};

const luminance = (hex: string) => {
  const [r, g, b] = toRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Moves `color` towards `target` in small steps until it is readable on every background. */
export const readable = (color: string, target: string, backgrounds: string[], ratio = 4.5) => {
  for (let step = 0; step <= 20; step++) {
    const c = mix(color, target, step / 20);
    if (backgrounds.every((b) => contrast(c, b) >= ratio)) return c;
  }
  return target;
};
