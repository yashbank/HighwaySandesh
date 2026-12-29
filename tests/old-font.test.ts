import { describe, expect, it } from "vitest";
import { convertOldFont, isOldFont } from "@/lib/pdf/old-font";

const real: [string, string][] = [
  ["ÚUæCþèØ ç¿q", "राष्ट्रीय चिह्न"], ["çÙÎðüàæ", "निर्देश"], ["çÎâ÷ÕÚU,U", "दिसम्बर,"], ["ÂæÅUü÷â", "पार्ट्स"], ["Õý±×æ´Ç", "ब्रह्मांड"], ["çßßæÎæ´ð", "विवादों"],
  ["Ö»ßæÙ÷", "भगवान्"], ["ÕÉÙ¸ð", "बढ़ने"], ["w®w{-w|", "2026-27"], ["NDA", "NDA"], ["Market", "Market"], ["NÎØ", "हृदय"], ["§·¤_æ", "इक्का"], ["ÂýôÅUô·¤æòÜ", "प्रोटोकॉल"],
  ["â×Ûæ", "समझ"], ["×ãæçßlæÜØ", "महाविद्यालय"], ["ÂýæÌÑ", "प्रात:"], ["zv%", "51%"], ["Â%è", "पत्नी"], ["¡ÿ¬È⁄U,", "जयपुर,"], ["ÁŒ‚ê’⁄U", "दिसम्बर"], ["‚ê¬ÊŒ∑§Ëÿ", "सम्पादकीय"],
];
describe("old Hindi newspaper fonts", () => {
  it.each(real)("%s becomes %s", (old, now) => { expect(convertOldFont(old)).toBe(now); });
  it("knows which text is in an old font", () => {
    expect(isOldFont("ÚUæCþèØ ç¿q")).toBe(true); expect(isOldFont("राष्ट्रीय")).toBe(false); expect(isOldFont("What’s app-9251439001")).toBe(false);
  });
});
