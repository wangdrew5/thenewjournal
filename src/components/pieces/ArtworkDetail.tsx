import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ArtPiece } from "../../data/publications";

// Keep the dialog out of the flipping leaf and the rotating room's transform.
export default function ArtworkDetail({ piece }: { piece: ArtPiece }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(false);
  const title = piece.title;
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
          <button type="button" onClick={()=>setZoom(!zoom)}>{zoom ? "Fit" : "Zoom in"}</button>
          <button type="button" onClick={()=>dialog.current?.close()}>Close</button>
        </header>
        <div className="art-scroll" key={String(zoom)} tabIndex={0} role="region" aria-label={title}>
          <img className={zoom ? "magnified" : ""} src={piece.imageSrc} alt={piece.imageAlt || title} />
        </div>
      </dialog>, document.body)}
  </>;
}
