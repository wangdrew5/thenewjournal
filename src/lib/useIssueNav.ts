import { useRouteNavigation } from "./routeNavigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import type { PieceType, Publication } from "../data/publications";
import { magazinePages, pageFromQuery } from "./magazine";
import { rememberReadingPosition } from "./readingPosition";
import { readerPath, workSlug } from "./publicPages";

export function useIssueNav(publication: Publication, { animateArrowKeys = false } = {}) {
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const { slug } = useParams();
  const view = query.get("view") === "gallery" ? "?view=gallery" : "";
  const pages = useMemo(() => magazinePages(publication), [publication]);
  const pieceId = slug ? publication.pieces.find(p => workSlug(publication, p) === slug)?.id : query.get("piece");
  const index = pageFromQuery(pages, pieceId ?? null);
  const requested = useRef(index);
  const location = useLocation();
  const navigationType = useRouteNavigation();
  // Repeated taps may arrive before a route render commits. Keep the latest
  // request until it lands; browser Back/Forward and link navigation still win.
  useLayoutEffect(() => {
    if (navigationType !== "REPLACE" || index === requested.current)
      requested.current = index;
  }, [index, navigationType, location.key]);
  useEffect(() => {
    const page = pages[index];
    if (!page.piece) return;
    rememberReadingPosition(publication.id, page.piece.id, Boolean(view));
  }, [pages, index, publication.id, view]);
  const goTo = useCallback(
    (target: number, turnPage = false) => {
      const next = Math.min(pages.length - 1, Math.max(0, target));
      if (next === requested.current && (turnPage || !location.state?.turnPage)) return;
      requested.current = next;
      const page = pages[next];
      navigate(readerPath(publication, page.piece) + view, { replace: true, state: { turnPage } });
    },
    [pages, publication, navigate, view, location.state],
  );
  const step = useCallback((offset: number, turnPage = true) => goTo(requested.current + offset, turnPage), [goTo]);
  const goToPiece = useCallback(
    (pieceIndex: number) =>
      goTo(
        pages.findIndex(
          (page) => page.piece?.id === publication.pieces[pieceIndex]?.id,
        ),
      ),
    [goTo, pages, publication.pieces],
  );
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if ((event.key === "Home" || event.key === "End") && event.target instanceof HTMLElement && event.target.closest("[role='region']")) return;
      if (
        event.target instanceof HTMLElement &&
        event.target.closest(
          "input, textarea, select, video, audio, dialog, [contenteditable], .song-player, .sr-read:has([aria-expanded=true])",
        )
      )
        return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
        return;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        step(event.key === "ArrowRight" ? 1 : -1, animateArrowKeys);
      } else if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goTo(pages.length - 1);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goTo, step, pages.length, animateArrowKeys]);
  const turnPage = navigationType === "REPLACE" && location.state?.turnPage === true;
  return { pages, index, page: pages[index], goTo, step, goToPiece, turnPage };
}

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (notify) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", notify);
      return () => list.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const pieceKind = { poem: "Poem", film: "Film", art: "Art", song: "Song" } as const satisfies Record<PieceType, string>;

export function pad(value: number) {
  return String(value).padStart(2, "0");
}

// Keep taps on controls separate from taps on the page.
export const CONTROLS =
  "a, button, video, audio, input, textarea, select, summary, [role='button'], .song-player";

// The zoom button covers the entire artwork. A tap opens it, but a finger
// sliding across the picture should turn the page just as it would on text.
export function blocksSwipe(target: Element, pointerType: string) {
  const control = target.closest(CONTROLS + ", label");
  return control && !(pointerType === "touch" && control.matches(".art-detail-trigger"));
}
