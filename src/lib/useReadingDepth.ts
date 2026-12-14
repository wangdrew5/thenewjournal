import { useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { savedReadingDepth, saveReadingDepth } from "./readingPosition";

// Only the explicit bookmark reopens a work partway down. Covers, contents, and
// shared links still start at the beginning, even for a previously read piece.
export function useReadingDepth<T extends HTMLElement = HTMLElement>(publicationId: string, pieceId: string | undefined, settled: boolean, spread: boolean) {
  const stage = useRef<T>(null);
  const { state } = useLocation();
  const [bookmark] = useState(() => state?.resumeReading && pieceId
    ? { pieceId, depth: savedReadingDepth(publicationId, pieceId) }
    : null);
  const restore = useRef(bookmark);
  useLayoutEffect(() => {
    if (!settled || !pieceId || !stage.current) {
      restore.current = null;
      return;
    }
    const candidates = stage.current.querySelectorAll<HTMLElement>(".sr-single, .sr-body");
    const panel = Array.from(candidates).find(el => /^(auto|scroll)$/.test(getComputedStyle(el).overflowY));
    if (!panel) return;
    let depth = 0;
    const initial = restore.current?.pieceId === pieceId ? restore.current.depth : 0;
    if (initial > 0) panel.scrollTop = initial * (panel.scrollHeight - panel.clientHeight);

    const measure = () => {
      const range = panel.scrollHeight - panel.clientHeight;
      depth = range > 0 ? Math.max(0, Math.min(1, panel.scrollTop / range)) : 0;
      restore.current = { pieceId, depth };
    };
    const save = () => saveReadingDepth(publicationId, pieceId, depth);
    const onVisibility = () => { if (document.hidden) save(); };
    measure();
    panel.addEventListener("scroll", measure, { passive: true });
    panel.addEventListener("scrollend", save);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      save();
      panel.removeEventListener("scroll", measure);
      panel.removeEventListener("scrollend", save);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [publicationId, pieceId, settled, spread]);
  return stage;
}
