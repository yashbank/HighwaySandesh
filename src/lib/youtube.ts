/** Finds the video number in any common YouTube link, or returns null. */
export function youtubeId(text: string): string | null {
  const value = text.trim();
  if (/^[\w-]{11}$/.test(value)) return value;
  let url: URL;
  try { url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`); } catch { return null; }
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, ""), path = url.pathname.split("/").filter(Boolean);
  const id = host === "youtu.be" ? path[0] : host === "youtube.com" || host === "youtube-nocookie.com" ? (["shorts", "live", "embed", "v"].includes(path[0]) ? path[1] : path[0] === "watch" ? url.searchParams.get("v") : null) : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
