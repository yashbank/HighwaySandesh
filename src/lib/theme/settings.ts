import { z } from "zod";
import { mix, readable } from "./color";

// The whole look of the website is this one small object. It is saved as a
// draft, previewed, then published. Unknown or broken values fall back safely.

const hex = z.string().regex(/^#[0-9A-Fa-f]{6}$/).transform((s) => s.toUpperCase());
const fileUrl = z.url({ protocol: /^https$/ }).max(500);

export const themeSchema = z.object({
  logo: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("preset"), id: z.enum(["1", "2", "3"]) }),
    z.object({ kind: z.literal("custom"), url: fileUrl, icon: fileUrl.nullable() }),
  ]),
  palette: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("preset"), id: z.enum(["1", "2", "3"]) }),
    z.object({ kind: z.literal("custom"), main: hex, accent: hex }),
  ]),
  fonts: z.enum(["royal", "bold", "classic"]),
  textSize: z.enum(["normal", "large"]),
  mode: z.enum(["light", "dark", "auto"]),
  effects: z.enum(["full", "soft", "off"]),
  sound: z.boolean(),
});

export type Theme = z.infer<typeof themeSchema>;

export const DEFAULT_THEME: Theme = {
  logo: { kind: "preset", id: "1" },
  palette: { kind: "preset", id: "1" },
  fonts: "royal",
  textSize: "normal",
  mode: "light",
  effects: "full",
  sound: true,
};

/** Reads saved settings. Each broken or missing part uses the default for that part only. */
export function parseTheme(value: unknown): Theme {
  const input = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const out: Record<string, unknown> = {};
  for (const [key, schema] of Object.entries(themeSchema.shape)) {
    const parsed = schema.safeParse(input[key]);
    out[key] = parsed.success ? parsed.data : DEFAULT_THEME[key as keyof Theme];
  }
  return out as Theme;
}

export type Palette = { main: string; text: string; textDark: string; accent: string; night: string; deep: string; soft: string };

export const PALETTES: Record<"1" | "2" | "3", Palette> = {
  "1": { main: "#D50032", text: "#C2002D", textDark: "#FF7A95", accent: "#F5B82E", night: "#111113", deep: "#3D0716", soft: "#F4F1EA" },
  "2": { main: "#A3195B", text: "#98154F", textDark: "#FF8AC0", accent: "#FFC04D", night: "#2A0D1F", deep: "#5A0F35", soft: "#FBF1EC" },
  "3": { main: "#00693E", text: "#00603A", textDark: "#6FD6A4", accent: "#FFD21F", night: "#0B1F17", deep: "#06402B", soft: "#F0F4EE" },
};

export function paletteOf(theme: Theme): Palette {
  if (theme.palette.kind === "preset") return PALETTES[theme.palette.id];
  const { main, accent } = theme.palette;
  const soft = mix(main, "#FAF8F3", 0.94);
  const button = readable(main, "#000000", ["#FFFFFF"]);
  return {
    main: button,
    text: readable(button, "#000000", ["#FFFFFF", soft]),
    textDark: readable(main, "#FFFFFF", ["#111113", "#1B1B1F"]),
    accent: readable(accent, "#FFFFFF", ["#141414"]),
    night: mix(main, "#0C0C0E", 0.9),
    deep: readable(mix(main, "#0C0C0E", 0.66), "#000000", ["#FFFFFF"], 9),
    soft,
  };
}

/** Raise the number when a file in public/brand changes; browsers keep them for a year. */
export const brandFile = (name: string) => `/brand/${name}.svg?v=1`;

export const logoOf = (theme: Theme) =>
  theme.logo.kind === "preset"
    ? { logo: brandFile(`logo-${theme.logo.id}`), icon: brandFile(`icon-${theme.logo.id}`) }
    : { logo: theme.logo.url, icon: theme.logo.icon ?? brandFile("icon-1") };

/** Attributes for the element that carries the look (the page's <html>). */
export function themeAttributes(theme: Theme) {
  const p = paletteOf(theme);
  return {
    "data-mode": theme.mode,
    "data-fonts": theme.fonts,
    "data-effects": theme.effects,
    "data-text": theme.textSize,
    "data-sound": theme.sound ? "on" : "off",
    style: {
      "--red": p.main, "--redt-light": p.text, "--redt-dark": p.textDark, "--gold": p.accent,
      "--night": p.night, "--deep": p.deep, "--soft-light": p.soft,
    } as React.CSSProperties,
  };
}
