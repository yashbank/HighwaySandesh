export type AdminLang = "hi" | "en";
/** Picks the text for the chosen language: say(lang)("हिंदी", "English"). */
export const say = (lang: AdminLang) => (hi: string, en: string) => (lang === "hi" ? hi : en);
export const roleName = (lang: AdminLang, role: string) =>
  ({ owner: say(lang)("मालिक", "Owner"), editor: say(lang)("संपादक", "Editor"), reporter: say(lang)("रिपोर्टर", "Reporter") })[role] ?? role;
export const when = (lang: AdminLang, date: string) =>
  new Date(date).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
