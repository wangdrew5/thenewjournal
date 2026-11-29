// Films are either a direct MP4/WebM file or a YouTube video. A YouTube link is stored as
// its privacy-enhanced embed address, so nothing is requested from YouTube until a
// visitor presses play.
const EMBED = "https://www.youtube-nocookie.com/embed/";
const ID = /^[A-Za-z0-9_-]{11}$/;

/** The video id of any common YouTube link (watch, youtu.be, shorts, live, embed). */
export function youtubeId(value: string): string | undefined {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return undefined;
  }
  if (url.protocol !== "https:" || url.username || url.password) return undefined;
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id: string | null | undefined;
  if (host === "youtu.be") id = parts[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com")
    id =
      parts[0] === "watch" || parts.length === 0
        ? url.searchParams.get("v")
        : ["embed", "shorts", "live", "v"].includes(parts[0])
          ? parts[1]
          : undefined;
  return id && ID.test(id) ? id : undefined;
}

export const youtubeEmbed = (id: string) => EMBED + id;

/** The YouTube id of a stored film address, when the film is a YouTube video. */
export function embeddedId(src?: string) {
  if (!src?.startsWith(EMBED)) return undefined;
  const id = src.slice(EMBED.length);
  return ID.test(id) ? id : undefined;
}

/** A still for a YouTube film, shown before it plays. */
export function youtubePoster(src?: string) {
  const id = embeddedId(src);
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : undefined;
}
