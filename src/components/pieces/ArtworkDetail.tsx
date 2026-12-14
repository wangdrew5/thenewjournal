import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import { useStillMode } from "../../lib/stillMode";
import type { ArtPiece } from "../../data/publications";

// Keep the dialog out of the flipping leaf and the rotating room's transform.
export default function ArtworkDetail({ piece }: { piece: ArtPiece }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  const title = piece.title;
  const viewer = useRef<HTMLDivElement>(null);
  const artwork = useRef<HTMLImageElement>(null);
  const focus = useRef({x:.5,y:.5});
  const before = useRef<DOMRect | null>(null);
  const drag = useRef<{x:number; y:number; moved:boolean} | null>(null);
  const { still } = useStillMode();

  function magnify(e?: MouseEvent<HTMLImageElement>) {
    const rect = artwork.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    before.current = rect;
    focus.current = e
      ? {x:(e.clientX-rect.left)/rect.width, y:(e.clientY-rect.top)/rect.height}
      : {x:.5,y:.5};
    setZoom(!zoom);
  }

  useLayoutEffect(() => {
    const panel = viewer.current, img = artwork.current, start = before.current;
    if (!panel || !img || !start) return;
    before.current = null;
    panel.scrollLeft = img.clientWidth*focus.current.x-panel.clientWidth/2;
    panel.scrollTop = img.clientHeight*focus.current.y-panel.clientHeight/2;
    const end = img.getBoundingClientRect();
    if (still || !end.width) return;
    const dx = start.left-end.left, dy = start.top-end.top;
    const animation = img.animate([
      { transform: `translate(${dx}px,${dy}px) scale(${start.width/end.width})` },
      { transform:"none" },
    ], { duration:260, easing:"cubic-bezier(.22,1,.36,1)" });
    return () => animation.cancel();
  }, [zoom,still]);
  return <>
    <button type="button" className="art-detail-trigger" aria-label={"Enlarge " + title}
      onClick={() => dialog.current?.showModal()}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <circle cx="10" cy="10" r="7"/><path d="M15 15l7 7M6 10h8M10 6v8"/>
      </svg>
    </button>
    {typeof document !== "undefined" && createPortal(
      <dialog className="art-detail" ref={dialog} aria-label={title} onClose={() => setZoom(false)}
        onClick={event => event.stopPropagation()}
        onPointerDown={event => event.stopPropagation()}
        onTouchStart={event => event.stopPropagation()}>
        <header>
          <span>{title} <i>by {piece.author}</i></span>
          <button type="button" onClick={()=>magnify()}>{zoom ? "Fit" : "Zoom in"}</button>
          <button type="button" onClick={()=>dialog.current?.close()}>Close</button>
        </header>
        <div className="art-scroll" ref={viewer} tabIndex={0} role="region" aria-label={title}>
          <img ref={artwork} draggable={false} className={zoom ? "magnified" : ""} src={piece.imageSrc}
            alt={piece.imageAlt || title}
            onPointerDown={event => {
              drag.current = null;
              if (!zoom || event.pointerType !== "mouse" || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              drag.current = {x:event.clientX, y:event.clientY, moved:false};
            }}
            onPointerMove={event => {
              const start = drag.current, panel = viewer.current;
              if (!start || !panel || !event.buttons) return;
              const dx = start.x-event.clientX, dy = start.y-event.clientY;
              if (!start.moved && Math.hypot(dx,dy)<4) return;
              panel.scrollBy(dx,dy);
              drag.current={x:event.clientX,y:event.clientY,moved:true};
            }}
            onPointerCancel={()=>{drag.current=null;}}
            onClick={e=>{ if (!drag.current?.moved) magnify(e); }}
          />
        </div>
      </dialog>, document.body)}
  </>;
}
