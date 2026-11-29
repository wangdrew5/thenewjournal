import { useState } from "react";
import { embeddedId, youtubePoster } from "../../lib/film";
import "./film-embed.css";

/**
 * A YouTube film behind a still and a play button. The player loads only when a visitor
 * asks for it, and unloads when the page is left (`live` false), which also stops it.
 * Copies of a page drawn during a turn are never live, so they stay a picture.
 */
export default function FilmEmbed({
  src,
  title,
  live = true,
  className,
}: {
  src: string;
  title: string;
  live?: boolean;
  className?: string;
}) {
  const id = embeddedId(src);
  const [playing, setPlaying] = useState(false);
  // Leaving the page resets the player, so coming back shows the still, not a restart.
  const [wasLive, setWasLive] = useState(live);
  if (live !== wasLive) {
    setWasLive(live);
    if (!live) setPlaying(false);
  }
  if (!id) return null;
  return (
    <div className={"film-embed " + (className ?? "")}>
      {playing && live ? (
        <iframe
          src={`${src}?autoplay=1&rel=0&modestbranding=1&playsinline=1`}
          title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          className="film-embed-start"
          onClick={() => setPlaying(true)}
          disabled={!live}
          aria-label={`Play ${title}`}
        >
          <img src={youtubePoster(src)} alt="" draggable={false} />
          <span className="film-embed-play" aria-hidden="true" />
          <small>Plays from YouTube</small>
        </button>
      )}
    </div>
  );
}
