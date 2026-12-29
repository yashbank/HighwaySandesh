import { describe, expect, it } from "vitest";
import { findStories } from "@/lib/pdf/find-stories";
import { convertOldFont, isOldFont } from "@/lib/pdf/old-font";
import { isBankLine, mastHead, type Line } from "@/lib/pdf/page-text";

const real: [string, string][] = [
  ["ÚUæCþèØ ç¿q", "राष्ट्रीय चिह्न"], ["çÙÎðüàæ", "निर्देश"], ["çÎâ÷ÕÚU,U", "दिसम्बर,"], ["ÂæÅUü÷â", "पार्ट्स"], ["Õý±×æ´Ç", "ब्रह्मांड"], ["çßßæÎæ´ð", "विवादों"],
  ["Ö»ßæÙ÷", "भगवान्"], ["ÕÉÙ¸ð", "बढ़ने"], ["w®w{-w|", "2026-27"], ["NDA", "NDA"], ["Market", "Market"], ["NÎØ", "हृदय"], ["§·¤_æ", "इक्का"], ["ÂýôÅUô·¤æòÜ", "प्रोटोकॉल"],
  ["â×Ûæ", "समझ"], ["×ãæçßlæÜØ", "महाविद्यालय"], ["ÂýæÌÑ", "प्रात:"], ["zv%", "51%"], ["yy'", "44%"], ["Â%è", "पत्नी"], ["¡ÿ¬È⁄U,", "जयपुर,"], ["ÁŒ‚ê’⁄U", "दिसम्बर"], ["‚ê¬ÊŒ∑§Ëÿ", "सम्पादकीय"],
];
describe("old Hindi newspaper fonts", () => {
  it.each(real)("%s becomes %s", (old, now) => { expect(convertOldFont(old)).toBe(now); });
  it("knows which text is in an old font", () => {
    expect(isOldFont("ÚUæCþèØ ç¿q")).toBe(true); expect(isOldFont("राष्ट्रीय")).toBe(false); expect(isOldFont("What’s app-9251439001")).toBe(false);
  });
});

describe("reading a newspaper page", () => {
  const line = (t: string, more: Partial<Line> = {}): Line => ({ x: 0, y: 100, w: 400, h: 20, s: 16, b: 0, t, ...more });
  it("hides bank details and keeps phone numbers", () => {
    for (const t of ["IFS Code-ABCD0123456 के", "11112222333344 में जमा करावें", "name@ybl"]) expect(isBankLine(t), t).toBe(true);
    for (const t of ["मो. 9251439001, 9829095933", "फोन 0141-2370933", "+91 9251439001", "highwaysandeshjpr@gmail.com", "5,54,264 करोड़ रुपये"]) expect(isBankLine(t), t).toBe(false);
  });
  it("reads the printed date, year and issue", () => {
    expect(mastHead([line("वर्ष-15 अंक - 15 जयपुर, रविवार, 20 दिसम्बर, 2026 मूल्य: 5 रु.")])).toEqual({ day: "2026-12-20", volume: 15, number: "15", daily: false });
    expect(mastHead([line("वर्ष-1 अंक-3 प्रात:कालीन जयपुर, मंगलवार, 5 सितंबर 2023")]).day).toBe("2023-09-05");
    expect(mastHead([line("जयपुर में 8 जनवरी को बैठक")]).day).toBe(null);
  });
  it("joins columns under their headline", () => {
    const col = (x: number, y: number, n: number, start: string, end: string) => Array.from({ length: n }, (_, i) => line(i === 0 ? start : i === n - 1 ? end : "यह लाइन पूरी चौड़ाई तक भरी हुई है और आगे", { x, y: y + i * 18, w: 180 }));
    const found = findStories([line("पहली बड़ी हेडलाइन", { y: 100, s: 40, h: 50 }), ...col(0, 180, 6, "जयपुर। पहली खबर यहां से शुरू होती है और", "यह वाक्य अगले कॉलम में जाता"), ...col(200, 180, 6, "है और यहीं से आगे चलता रहता है जब तक कि", "यह खत्म न हो।"),
      line("दूसरी हेडलाइन", { y: 400, s: 34, h: 42 }), ...col(0, 470, 8, "सीकर। दूसरी खबर यहां से शुरू होती है और", "यहां खत्म।")], [{ x: 0, y: 500, w: 90, h: 80 }], 1600);
    expect(found.map((f) => f.title)).toEqual(["पहली बड़ी हेडलाइन", "दूसरी हेडलाइन"]);
    expect(found[0].body).toContain("यह वाक्य अगले कॉलम में जाता है और यहीं से");
    expect(found[0].body.endsWith("यह खत्म न हो।")).toBe(true);
    expect([found[0].photo, found[1].photo?.w]).toEqual([null, 90]);
  });
});
