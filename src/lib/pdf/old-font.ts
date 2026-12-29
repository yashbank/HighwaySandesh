// Hindi newspapers set in old fonts (Bhaskar, Patrika and others of the
// Chanakya family) store each letter as an unrelated Western character. This
// turns such text into real Hindi. Two codings are in use for the same fonts:
// a Windows one and a Mac one. Both are handled.

// Mac Roman characters for bytes 80 to FF, in order.
const MAC = "ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ";
// Windows characters for bytes 80 to 9F. Unused bytes keep their control code.
const WIN = "€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ";
const fromMac = new Map([...MAC].map((ch, i) => [ch, i < 32 ? WIN[i] : String.fromCharCode(128 + i)]));
const ONLY_MAC = /[⁄∑◊ﬂﬁ∞≈Ω∏∫√∆\uf8ffıˇ˘˙˚˝]/;

const H = "\u094d", NUKTA = "\u093c", REPH = "\u0001", SHORT_I = "\u0002";
// Letters. A letter that ends in a halant waits for the next one.
const LETTERS: Record<string, string> = {
  "·": "क", "€": "क्", "\x80": "क्", "¹": "ख", "\x81": "ख्", "»": "ग", "‚": "ग्", "ƒ": "घ्", "¿": "च", "‘": "च्", "À": "छ", "Á": "ज", "’": "ज्", "Û": "झ्",
  "Å": "ट", "Æ": "ठ", "Ç": "ड", "É": "ढ", "‡": "ण्", "Ì": "त", "ˆ": "त्", "Í": "थ", "‰": "थ्", "Î": "द", "Ï": "ध", "Š": "ध्", "Ù": "न", "‹": "न्",
  "Â": "प", "Œ": "प्", "È": "फ", "\x8d": "फ्", "Õ": "ब", "Ž": "ब्", "\x8e": "ब्", "Ö": "भ", "\x8f": "भ्", "×": "म", "÷": "म्", "Ø": "य", "\x90": "म्", "Ú": "र", "Ü": "ल", "Ë": "ल्", "ß": "व", "Ã": "व्",
  "à": "श्", "á": "ष", "c": "ष्", "â": "स", "S": "स्", "ã": "ह", "ÿ": "क्ष्", "˜": "त्र्", "™": "ज्ञ्", "Ÿ": "श्र्",
  "¥": "अ", "§": "इ", "©": "उ", "ª": "ऊ", "«": "ऋ", "°": "ए",
  "C": "ष्ट", "D": "ष्ठ", "E": "श्व", "Q": "क्त", "R": "क्र", "L": "रु", "M": "रू", "P": "क्क", "`": "क्व", "B": "क्च", "h": "द्ध", "g": "द्द", "f": "द्घ", "l": "द्य", "m": "द्व", "u": "ह्व", "d": "स्र", "p": "श्च",
  "^": "ट्ट", "a": "ड्ड", "b": "ड्ढ", "F": "स्न", "N": "हृ", "Ê": "ज्", "k": "द्म", "t": "ह्ल", "±": "ह्", "e": "द्ग", "”": "ज्ज्", "_": "क्क", "s": "ह्य", "j": "द्भ", "q": "ह्न", "Ä": "य्", "o": "श्", "i": "द्ब", "\\": "्र", "@": "ञ्च",
  "ó": "न्न्", "#": "प्त", "ā": "त्त्", "ž": "त्त्", "„": "ल्ल",
  "è": "ी", "é": "ु", "ê": "ू", "ë": "ृ", "ð": "े", "Ô": "े", "ñ": "ै", "ô": "ो", "õ": "ौ", "´": "ं", "¢": "ं", "¡": "ँ", "¸": NUKTA, "ý": "्र", "þ": "्र", "ò": "\u0945",
  "Ñ": ":", "Ð": "।", "Ò": "‘", "Ó": "’", "v": "1", "w": "2", "x": "3", "y": "4", "z": "5", "{": "6", "|": "7", "}": "8", "~": "9", "®": "0",
};
const SPACERS = new Set(["U", "¤", "ï"]);
const KEEP = /[\s0-9.,\-–—/()?%'"!:;+=&*|<>$₹\[\]•●■❒]/;
/** Marks a letter the table does not know, so a person can see and fix it. */
export const UNKNOWN = "\u25a1";

const CONSONANT = `[क-ह]${NUKTA}?`;
const CLUSTER = `(?:${CONSONANT}${H})*${CONSONANT}`;
const SIGNS = `[\u093e-\u094c]*[\u0901\u0902]?`;

function word(raw: string): string {
  if (raw === "l") return "•"; // A round bullet from another font.
  // English typed in the Hindi font. The digits still use the font's own codes.
  if (/^[\x20-\x7e®]+$/.test(raw) && /[a-u]/.test(raw) && /[A-Za-z]{2}/.test(raw)) return raw;
  if (/^[\x20-\x60{|}~v-z®]+$/.test(raw) && (/[A-Z]{2}/.test(raw) || /[A-Z][v-z{|}~®]|[v-z{|}~®][A-Z]/.test(raw))) return [...raw].map((ch) => (/[v-z{|}~®]/.test(ch) ? LETTERS[ch] : ch)).join("");
  const text = [...raw].filter((ch) => !SPACERS.has(ch)).join("");
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    // "æ" finishes a waiting letter; after a finished one it is the long a.
    if (ch === "æ") { out = out.endsWith(H) ? out.slice(0, -1) : out + "ा"; continue; }
    if (ch === "ç") { out += SHORT_I; continue; }
    if (ch === "ü") { out += REPH; continue; }
    // After a round letter (पार्ट्स) or at the end (भगवान्) this sign is a
    // plain halant, else it is म्.
    if (ch === "÷" && (/[टठडढ]\u0001?$/.test(out) || (/[क-ह]$/.test(out) && !/[^.,)\-:;'"Ð?!Ó]/.test(text[i + 1] ?? "")))) { out = out.endsWith(REPH) ? out.slice(0, -2) + "र" + H + out.at(-2) + H : out + H; continue; }
    if (ch === "'" && /\d$/.test(out)) { out += "%"; continue; } // 44' is printed as 44%.
    if (ch === "%" && !/[\d%]$/.test(out) && text.length > 1) { out += "त्न"; continue; }
    out += LETTERS[ch] ?? (KEEP.test(ch) ? ch : UNKNOWN);
  }
  return out
    .replace(/([ा-ौ])्र/g, "्र$1").replace(/क(?=क्क)/g, "").replace(/्\?(?=[क-ह])/g, "्")
    // A dot typed before its vowel sign belongs after it.
    .replace(/([ंँ]+)([ा-ौ\u0001]+)/g, "$2$1")
    // Vowels that are drawn in two parts.
    .replace(/इ\u0001/g, "ई").replace(/एे/g, "ऐ").replace(/ए\u0945/g, "ऍ")
    .replace(/अा\u0945/g, "ऑ").replace(/अाे|अो/g, "ओ").replace(/अाै|अौ/g, "औ").replace(/अा/g, "आ")
    .replace(/ा\u0945|\u0945ा/g, "ॉ").replace(/ाे|ेा/g, "ो").replace(/ाै|ैा/g, "ौ")
    // The dot under a letter belongs right after it, and only under some letters.
    .replace(new RegExp(`([डढ])([^डढ]{1,2})${NUKTA}`, "g"), (all, a, b) => (/[कखगजफ]/.test(b.slice(-1)) ? all : `${a}${NUKTA}${b}`))
    .replace(new RegExp(`([ा-ौंँ]+)${NUKTA}`, "g"), `${NUKTA}$1`).replace(new RegExp(`([^कखगजडढफ])${NUKTA}`, "g"), "$1").replace(new RegExp(`${NUKTA}{2,}`, "g"), NUKTA)
    // The short i is drawn before its letters and spoken after them.
    .replace(new RegExp(`${SHORT_I}(${CLUSTER}(?:${H}र)?)`, "g"), "$1ि").replaceAll(SHORT_I, "ि")
    // Typed one letter late (शक्षिा): the short i goes to the letter before.
    .replace(new RegExp(`(${CONSONANT})(${CLUSTER})ि(?=[ाुूेैोौ])`, "g"), "$1ि$2").replace(/([ीेैोौ])ि/g, "$1")
    // The hook above a letter is an r spoken before it.
    .replace(new RegExp(`(${CLUSTER}${SIGNS})${REPH}([ंँ]?)`, "g"), `र${H}$1$2`).replaceAll(REPH, `र${H}`)
    .replace(/हृ(?=[ा-ौ])/g, "ह्र").replace(new RegExp(`${H}{2,}`, "g"), H).replace(new RegExp(`${H}(?=[ा-ौ])`, "g"), "").replace(/([ा-ौ])\1+/g, "$1").replace(/([ंँ])\1+/g, "$1");
}

/** True when the text looks like one of these old fonts, not like Hindi or English. */
export function isOldFont(text: string): boolean {
  const letters = text.replace(/[\s\d.,\-–—/()?%'"!:;+=&*|<>“”‘’•…]/g, "");
  if (!letters || /[\u0900-\u097f]/.test(letters)) return false;
  const odd = [...letters].filter((ch) => ch > "\x7e").length;
  return odd / letters.length > 0.3;
}

export function convertOldFont(text: string, mac = ONLY_MAC.test(text)): string {
  const same = mac ? [...text].map((ch) => fromMac.get(ch) ?? ch).join("") : text;
  return same.split(/(\s+)/).map((w) => (/^\s*$/.test(w) ? w : word(w))).join("").replace(/ +([।,?])/g, "$1");
}
export const usesMacCoding = (text: string) => ONLY_MAC.test(text);
