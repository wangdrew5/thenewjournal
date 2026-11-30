import { useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import {
  finishTransition, startReturn, markGrown, useEnterState, type Rect,
} from "../lib/enterTransition";
import { useMediaQuery } from "../lib/useIssueNav";
import { coverArt } from "./table/coverArt";
import { useJournal } from "../lib/useJournal";

const EASE = [0.32, 0.02, 0.18, 1] as const;
const FULL = "inset(0% 0% 0% 0%)";

function coverMask(rect: Rect) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return `inset(${100 * rect.top / h}% ${100 * (1 - (rect.left + rect.width) / w)}% ${100 * (1 - (rect.top + rect.height) / h)}% ${100 * rect.left / w}%)`;
}

function CoverArt({ rect, entering }: { rect: Rect; entering: boolean }) {
  const scale = Math.max(window.innerWidth / rect.width, window.innerHeight / rect.height);
  const onTable = { x: 0, y: 0, scale: 1, opacity: 1 };
  const fullSize = {
    x: (window.innerWidth - rect.width) / 2 - rect.left,
    y: (window.innerHeight - rect.height) / 2 - rect.top,
    scale,
    opacity: 0.78,
  };
  return (
    <motion.img src={rect.art} alt="" className="enter-cover-art"
      style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height }}
      initial={entering ? onTable : fullSize} animate={entering ? fullSize : onTable}
      transition={{ duration: 0.28, ease: EASE }}
    />
  );
}

export default function EnterOverlay() {
  const { pathname } = useLocation();
  const { publications } = useJournal();
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const current = useEnterState();
  const previous = useRef(pathname);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    if (reduced || pathname !== "/" || !from.startsWith("/publication/")) return;
    const id = decodeURIComponent(from.split("/")[2] ?? "");
    const publication = publications.find((p) => p.id === id);
    if (publication && publication.theme !== "museum")
      startReturn(id, publication.theme ?? "surreal", coverArt(publication));
  }, [pathname, publications, reduced]);
  useLayoutEffect(() => {
    if (reduced && current) finishTransition(current.sequence);
  }, [reduced, current]);

  // The mask opens like the edge of the print. The image scales uniformly behind it.
  if (reduced) return null;
  const entering = current?.kind === "enter";
  const rect = entering ? current.rect : current?.target;
  const mask = rect ? coverMask(rect) : FULL;
  return (
    <AnimatePresence>
      {current && (
        <motion.div
          key={current.sequence}
          className={`enter-overlay enter-${current.theme}`}
          aria-hidden="true"
          initial={{ clipPath: entering ? mask : FULL, opacity: 0 }}
          animate={{ clipPath: entering ? FULL : mask, opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ clipPath: { duration: entering ? 0.4 : 0.28, ease: EASE }, opacity: { duration: 0.08 } }}
          onAnimationComplete={() => {
            if (entering) markGrown(current.sequence);
            else if (rect) finishTransition(current.sequence);
          }}
        >
          {/* Opening an issue: the issue's colour grows from the cover with the journal's name. */}
          {entering && <span className="enter-overlay-mark">The New Journal</span>}
          {current.kind === "return" && !rect && (
            <img src={current.art} alt="" className="enter-cover-full" />
          )}
          {!entering && rect?.art && <CoverArt rect={rect} entering={false} />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
