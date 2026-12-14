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
    // In single-page mode the whole leaf scrolls. Its edge stays put.
    const edge = panel.matches(".sr-single") ? panel.parentElement : panel.closest<HTMLElement>(".sr-paper");
    let depth = 0;
    const initial = restore.current?.pieceId === pieceId ? restore.current.depth : 0;
    if (initial > 0) panel.scrollTop = initial * (panel.scrollHeight - panel.clientHeight);

    const measure = () => {
      const range = panel.scrollHeight - panel.clientHeight;
      depth = range > 0 ? Math.max(0, Math.min(1, panel.scrollTop / range)) : 0;
      restore.current = { pieceId, depth };
      edge?.style.setProperty("--paper-depth", String(depth));
      panel.toggleAttribute("data-more", range - panel.scrollTop > 2);
    };
    const save = () => saveReadingDepth(publicationId, pieceId, depth);
    const onVisibility = () => { if (document.hidden) save(); };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(panel);
    for (const child of panel.children) resize.observe(child);
    panel.addEventListener("scroll", measure, { passive: true });
    panel.addEventListener("scrollend", save);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      save();
      resize.disconnect();
      edge?.style.removeProperty("--paper-depth");
      panel.removeAttribute("data-more");
      panel.removeEventListener("scroll", measure);
      panel.removeEventListener("scrollend", save);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [publicationId, pieceId, settled, spread]);
  return stage;
}
