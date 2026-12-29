// Paper sounds are made in the browser, so there are no sound files to load.
let context: AudioContext | null = null;
const KEY = "hs-sound";

export const soundOn = () => {
  if (document.documentElement.dataset.sound !== "on") return false;
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
};
export const setSound = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch {} };

export function play(kind: "turn" | "unfold" | "tick") {
  if (!soundOn()) return;
  try {
    context ??= new AudioContext();
    const c = context;
    if (c.state === "suspended") void c.resume();
    const seconds = { turn: 0.72, unfold: 1.15, tick: 0.12 }[kind];
    const rate = c.sampleRate, n = Math.floor(seconds * rate), buffer = c.createBuffer(1, n, rate), out = buffer.getChannelData(0);
    let low = 0, band = 0, thud = 0, crackle = 0;
    for (let i = 0; i < n; i++) {
      const u = i / n, noise = Math.random() * 2 - 1;
      const level = kind === "tick" ? (1 - u) ** 4 : Math.sin(Math.PI * u ** 0.6) ** 1.5 * (0.75 + 0.25 * Math.sin(u * (kind === "unfold" ? 31 : 17)));
      const cutoff = kind === "tick" ? 3200 : 1300 + 3600 * Math.sin(Math.PI * Math.min(1, u * 1.15));
      const f = 2 * Math.sin((Math.PI * cutoff) / rate);
      low += f * band;
      band += f * (noise - low - 0.9 * band);
      if (Math.random() < ((kind === "unfold" ? 150 : 95) * level) / rate) crackle = 0.5 + Math.random() * 0.5;
      crackle *= 0.985;
      thud += 0.035 * (noise - thud);
      const land = kind !== "tick" && u > 0.8 ? Math.exp(-(u - 0.8) * 38) * Math.min(1, (u - 0.8) * 90) : 0;
      out[i] = band * 0.34 * level + noise * crackle * 0.34 + thud * 2.4 * land;
    }
    const source = c.createBufferSource(), gain = c.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 0.93 + Math.random() * 0.14;
    gain.gain.value = 0.6;
    source.connect(gain).connect(c.destination);
    source.start();
  } catch {
    // Sound is a bonus. The page works the same without it.
  }
}
