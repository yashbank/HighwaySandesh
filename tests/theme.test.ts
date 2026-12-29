import { describe, expect, it } from "vitest";
import { imageType } from "@/lib/storage";
import { contrast } from "@/lib/theme/color";
import { DEFAULT_THEME, PALETTES, paletteOf, parseTheme, themeSchema, type Palette, type Theme } from "@/lib/theme/settings";

const readableEverywhere = (p: Palette) => {
  expect(contrast(p.main, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.text, "#FFFFFF")).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.text, p.soft)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.textDark, "#111113")).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.accent, "#141414")).toBeGreaterThanOrEqual(4.5);
  expect(contrast(p.night, "#FFFFFF")).toBeGreaterThanOrEqual(7);
  expect(contrast(p.deep, "#FFFFFF")).toBeGreaterThanOrEqual(7);
};

describe("colours", () => {
  it.each(Object.entries(PALETTES))("set %s is readable", (_, p) => readableEverywhere(p));
  it.each(["#FFFFFF", "#000000", "#FFFF00", "#00FF00", "#1F4E9E", "#808080", "#FF66CC"])("own colour %s is made readable", (main) => {
    for (const accent of ["#FFFFFF", "#000000", "#0000FF", "#F5B82E"]) readableEverywhere(paletteOf({ ...DEFAULT_THEME, palette: { kind: "custom", main, accent } }));
  });
});

describe("saved settings", () => {
  it("keeps a valid look unchanged", () => {
    const look: Theme = { ...DEFAULT_THEME, logo: { kind: "preset", id: "3" }, palette: { kind: "custom", main: "#112233", accent: "#FFCC00" }, sound: false };
    expect(parseTheme(JSON.parse(JSON.stringify(look)))).toEqual(look);
  });
  it.each([null, "x", 5, [], {}])("uses the starting look for %j", (v) => expect(parseTheme(v)).toEqual(DEFAULT_THEME));
  it("repairs only the broken part", () => expect(parseTheme({ ...DEFAULT_THEME, fonts: "comic", mode: "dark" })).toEqual({ ...DEFAULT_THEME, mode: "dark" }));
  it.each(["javascript:alert(1)", "http://example.com/a.png", "data:image/svg+xml,<svg/>"])("rejects the logo address %s", (url) => expect(themeSchema.safeParse({ ...DEFAULT_THEME, logo: { kind: "custom", url, icon: null } }).success).toBe(false));
  it("rejects a colour that is really CSS", () => expect(themeSchema.safeParse({ ...DEFAULT_THEME, palette: { kind: "custom", main: "red;}", accent: "#FFFFFF" } }).success).toBe(false));
});

describe("logo files", () => {
  const pad = (...b: number[]) => new Uint8Array([...b, ...Array(16).fill(0)]);
  it("knows a PNG and a JPG by their contents", () => {
    expect(imageType(pad(0x89, 0x50, 0x4e, 0x47))?.type).toBe("image/png");
    expect(imageType(pad(0xff, 0xd8, 0xff))?.type).toBe("image/jpeg");
  });
  it("rejects SVG, HTML and empty files", () => {
    for (const text of ["<svg xmlns='x'><script/></svg>", "<!doctype html><script>", ""]) expect(imageType(new TextEncoder().encode(text))).toBeNull();
  });
});
