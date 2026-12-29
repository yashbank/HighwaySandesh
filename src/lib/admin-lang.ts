export type AdminLang = "hi" | "en";
/** Picks the text for the chosen language: say(lang)("हिंदी", "English"). */
export const say = (lang: AdminLang) => (hi: string, en: string) => (lang === "hi" ? hi : en);
export const roleName = (lang: AdminLang, role: string) =>
  ({ owner: say(lang)("मालिक", "Owner"), editor: say(lang)("संपादक", "Editor"), reporter: say(lang)("रिपोर्टर", "Reporter") })[role] ?? role;
export const when = (lang: AdminLang, date: string) =>
  new Date(date).toLocaleString(lang === "hi" ? "hi-IN" : "en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
export const fileSize = (bytes: number) => (bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(2)} GB` : bytes >= 1024 ** 2 ? `${(bytes / 1024 ** 2).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`);
