import { useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import type { Publication } from "../data/publications";
import { READING_KEY, readingPosition } from "../lib/readingPosition";
import "./continue-reading.css";

function readBookmark() {
  try { return localStorage.getItem(READING_KEY); }
  catch { return null; }
}

function watchBookmark(notify: () => void) {
  const changed = (event: StorageEvent) => {
    if (event.key === READING_KEY || event.key === null) notify();
  };
  window.addEventListener("storage", changed);
  return () => window.removeEventListener("storage", changed);
}

export default function ContinueReading({ publications }: { publications: Publication[] }) {
  const lastRead = useSyncExternalStore(watchBookmark, readBookmark, () => null);
  const position = readingPosition(lastRead, publications);
  if (!position) return null;
  const piece = position.page.piece!;
  const action = position.catalog ? "Resume gallery visit" : "Continue reading";
  return (
    <Link
      to={position.to}
      state={position.catalog ? undefined : { resumeReading: true }}
      className="reading-bookmark"
      aria-label={`${action}, ${piece.title}`}
    >
      <svg className="reading-bookmark-mark" viewBox="0 0 24 28" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
        <path d="M5 3h14v22l-7-5-7 5V3Z" />
      </svg>
      <span className="reading-bookmark-copy">
        <span>{action}</span>
        <strong>{piece.title}</strong>
        <small>{position.publication.caption}{!position.catalog && ` · Page ${position.index} of ${position.total}`}</small>
      </span>
      <svg className="reading-bookmark-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        <path d="M4 12h15m-6-6 6 6-6 6" />
      </svg>
    </Link>
  );
}
