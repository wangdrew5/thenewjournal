import { useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useLocation } from "react-router-dom";
import {
  finishTransition, startReturn, markGrown, useEnterState, type Rect,
} from "../lib/enterTransition";
import { useStillMode } from "../lib/stillMode";
import { coverArt } from "./table/coverArt";
import { coverLook } from "../lib/magazine";
import { useJournal } from "../lib/useJournal";

const EASE = [0.32, 0.02, 0.18, 1] as const;
const GROW_EASE = [0.42, 0.04, 0.22, 1] as const;
const FULL = "inset(0% 0% 0% 0%)";

function coverMask(rect: Rect) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  return `inset(${100 * rect.top / h}% ${100 * (1 - (rect.left + rect.width) / w)}% ${100 * (1 - (rect.top + rect.height) / h)}% ${100 * rect.left / w}%)`;
}

// Shrinks the full-screen cover image back onto the cover on the table.
function CoverArt({ rect }: { rect: Rect }) {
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
      initial={fullSize} animate={onTable}
      transition={{ duration: 0.28, ease: EASE }}
    />
  );
}

export default function EnterOverlay() {
  const { pathname } = useLocation();
  const { publications } = useJournal();
  const { still: reduced } = useStillMode();
  const current = useEnterState();
  const previous = useRef(pathname);
  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    if (reduced || pathname !== "/" || !from.startsWith("/publication/")) return;
    const id = decodeURIComponent(from.split("/")[2] ?? "");
    const publication = publications.find((p) => p.id === id);
    if (publication && publication.theme !== "museum")
      startReturn(id, coverLook(publication.theme), coverArt(publication));
  }, [pathname, publications, reduced]);
  useLayoutEffect(() => {
    if (reduced && current) finishTransition(current.sequence);
  }, [reduced, current]);

  if (reduced) return null;
  const source = current?.kind === "enter" ? current.rect : null;
  const target = current?.kind === "return" ? current.target : null;
  const mask = target ? coverMask(target) : FULL;
  return (
    <AnimatePresence>
      {/* Keep the printed image at its own aspect ratio. Reveal it through an
          expanding mask so there is no blank interstitial or reflow mid-flight. */}
      {current?.kind === "enter" && source && (
        <motion.div
          key={current.sequence}
          className={`enter-overlay enter-${current.theme}`}
          aria-hidden="true"
          initial={{ clipPath:coverMask(source) }}
          animate={{ clipPath:FULL }}
          exit={{ opacity:0, transition:{ duration:.22 } }}
          transition={{ duration:.48, ease:GROW_EASE }}
          onAnimationComplete={() => markGrown(current.sequence)}
        >
          {source.art ? (
            <motion.img src={source.art} alt="" className="enter-cover-art"
              style={{ top:source.top, left:source.left, width:source.width, height:source.height }}
              initial={{ x:0,y:0,scale:1,opacity:1 }}
              animate={{
                x:(window.innerWidth-source.width)/2-source.left,
                y:(window.innerHeight-source.height)/2-source.top,
                scale:Math.max(window.innerWidth/source.width,window.innerHeight/source.height),
                opacity:.54,
              }}
              transition={{duration:.48,ease:GROW_EASE}}
            />
          ) : <span className="enter-overlay-mark">The New Journal</span>}
        </motion.div>
      )}
      {/* Returning to the table: the mask closes like the edge of the print onto the cover,
          and the cover image scales uniformly behind it. */}
      {current?.kind === "return" && (
        <motion.div
          key={current.sequence}
          className={`enter-overlay enter-${current.theme}`}
          aria-hidden="true"
          initial={{ clipPath: FULL, opacity: 0 }}
          animate={{ clipPath: mask, opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
          transition={{ clipPath: { duration: 0.28, ease: EASE }, opacity: { duration: 0.08 } }}
          onAnimationComplete={() => {
            if (target) finishTransition(current.sequence);
          }}
        >
          {!target && <img src={current.art} alt="" className="enter-cover-full" />}
          {target?.art && <CoverArt rect={target} />}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
