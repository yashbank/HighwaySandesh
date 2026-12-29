import { describe, expect, it } from "vitest";
import { arrange, DEFAULT_PLAN, parsePlan } from "@/lib/front";
import { fromIndia, indiaDay, toIndia } from "@/lib/india-time";
import type { Story } from "@/lib/news";
import { youtubeId } from "@/lib/youtube";

describe("YouTube links", () => {
  it("reads every common form", () => {
    for (const u of ["https://www.youtube.com/watch?v=z1FoNEh-WDs&t=5s", "youtu.be/z1FoNEh-WDs?si=abc", "https://m.youtube.com/shorts/z1FoNEh-WDs", "https://youtube.com/live/z1FoNEh-WDs?feature=share", "https://www.youtube.com/embed/z1FoNEh-WDs", " z1FoNEh-WDs "]) expect(youtubeId(u), u).toBe("z1FoNEh-WDs");
  });
  it("refuses everything else", () => {
    for (const u of ["", "hello", "https://evil.example/watch?v=z1FoNEh-WDs", "https://youtube.com.evil.example/watch?v=z1FoNEh-WDs", "https://www.youtube.com/@channel", "https://www.youtube.com/watch?v=short", "javascript:alert(1)"]) expect(youtubeId(u), u).toBeNull();
  });
});

describe("Indian time", () => {
  it("goes both ways", () => {
    expect(fromIndia("2026-12-30T06:00")?.toISOString()).toBe("2026-12-30T00:30:00.000Z");
    expect(toIndia("2026-12-30T00:30:00.000Z")).toBe("2026-12-30T06:00");
    expect(fromIndia("2026-13-40T06:00")).toBeNull();
    expect(fromIndia("")).toBeNull();
    expect(indiaDay(0, new Date("2026-12-29T19:00:00Z"))).toBe("2026-12-30");
    expect(indiaDay(6, new Date("2026-12-29T01:00:00Z"))).toBe("2026-12-23");
  });
});

describe("front page plan", () => {
  const story = (id: number, more: Partial<Story> = {}) => ({ id, kind: "story", sectionId: "rajasthan", img: "/x.jpg", lead: null, breaking: false, at: `2026-01-0${id}`, ...more }) as Story;
  it("falls back when broken", () => {
    for (const bad of [null, {}, { order: ["video"], off: [], names: {} }, { ...DEFAULT_PLAN, order: Array(7).fill("video") }]) expect(parsePlan(bad)).toEqual(DEFAULT_PLAN);
    expect(parsePlan({ ...DEFAULT_PLAN, off: ["video"], names: { video: { hi: "देखें", en: "" } } }).off).toEqual(["video"]);
  });
  it("puts chosen stories first, or the newest with a photo", () => {
    const all = [story(3), story(2, { lead: 2 }), story(1, { lead: 1 })];
    expect(arrange(all, DEFAULT_PLAN, "", null).leads.map((s) => s.id)).toEqual([1, 2]);
    expect(arrange([story(3), story(2, { img: null }), story(1)], DEFAULT_PLAN, "", null).leads.map((s) => s.id)).toEqual([3, 1]);
  });
});
