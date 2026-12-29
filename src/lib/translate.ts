// Free translation that runs inside Chrome on a computer. Nothing is sent to
// any company, and nothing is paid. Other browsers simply do not offer it.
type Pair = { sourceLanguage: string; targetLanguage: string };
type Engine = { translate(text: string): Promise<string>; destroy?(): void };
type Api = { availability(o: Pair): Promise<string>; create(o: Pair & { monitor?(m: EventTarget): void }): Promise<Engine> };
const QUIET = 25_000;
const api = () => (globalThis as unknown as { Translator?: Api }).Translator;

export const canTranslate = () => !!api();
/** Must be started by a click. The first use downloads the language, about once per computer. */
export async function translator(from: "hi" | "en", to: "hi" | "en", progress?: (share: number) => void) {
  const T = api(), pair = { sourceLanguage: from, targetLanguage: to };
  if (!T || (await T.availability(pair)) === "unavailable") return null;
  // Give up when the download does not move for a while, so saving never hangs.
  const engine = await new Promise<Engine | null>((done) => {
    let timer = setTimeout(() => done(null), QUIET);
    const alive = () => { clearTimeout(timer); timer = setTimeout(() => done(null), QUIET); };
    T.create({ ...pair, monitor: (m) => m.addEventListener("downloadprogress", (e) => { alive(); progress?.((e as ProgressEvent).loaded); }) }).then((e) => { clearTimeout(timer); done(e); }, () => { clearTimeout(timer); done(null); });
  });
  if (!engine) return null;
  return {
    /** Keeps paragraphs and small headings in place. */
    async text(all: string) {
      const out: string[] = [];
      for (const p of all.split(/\r?\n\s*\r?\n/)) { const head = p.startsWith("## "), t = p.replace(/^## /, "").trim(); if (t) out.push((head ? "## " : "") + (await engine.translate(t)).trim()); }
      return out.join("\n\n");
    },
    close: () => engine.destroy?.(),
  };
}
