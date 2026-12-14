import {
  type CSSProperties,
  type ReactNode,
  type PointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  createStageMotion,
  HURRIED_TURN_SECONDS,
  TURN_SECONDS,
} from "./stageMotion";
import { hallView } from "./hallCamera";
import type { Exhibit, Room } from "./exhibits";
import type { Piece } from "../../data/publications";
import { verseLine, songCredit } from "../../lib/verse";
import { useCurrentSong } from "../../lib/useSongAudio";
import { wallPreview } from "../../lib/wallPreview";
import { blocksSwipe, pad } from "../../lib/useIssueNav";
import SongPlayer from "../pieces/SongPlayer";
import Signature from "../pieces/Signature";
import FilmEmbed from "../pieces/FilmEmbed";
import { embeddedId } from "../../lib/film";
import { issueName } from "../../lib/issueLabel";
import { partnerById, partnerLogoUrl } from "../../data/partners";
import { Link } from "react-router-dom";
import { useReadingDepth } from "../../lib/useReadingDepth";
import { useStillMode } from "../../lib/stillMode";
import "./exhibits.css";
import ArtworkDetail from "../pieces/ArtworkDetail";
import PrinterMark from "../pieces/PrinterMark";

const mediums: Record<Piece["type"], string> = {
  poem: "writing",
  art: "art",
  film: "film",
  song: "song",
};
const wrap = (n: number, length: number) => ((n % length) + length) % length;

// The same markup and type as the Surreal edition's pages.
function Lines({ lines, dropCap = false }: { lines: string[]; dropCap?: boolean }) {
  return (
    <div className={`sr-poem ${dropCap ? "has-dropcap" : ""}`}>
      {lines.map((line, i) => (
        <p key={i}>{verseLine(line)}</p>
      ))}
    </div>
  );
}
function Film({
  piece,
  live,
}: {
  piece: Extract<Piece, { type: "film" }>;
  live: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (!live) video.current?.pause();
  }, [live]);
  if (embeddedId(piece.videoSrc))
    return <FilmEmbed src={piece.videoSrc!} title={piece.title} live={live} />;
  return piece.videoSrc ? (
    <video
      ref={video}
      controls={live}
      playsInline
      preload={live ? "metadata" : "none"}
      src={piece.videoSrc}
      poster={wallPreview(piece.videoSrc)}
      aria-label={piece.title}
    />
  ) : (
    <p>Screening forthcoming</p>
  );
}
function Installation({
  stop,
  live,
  number,
  last,
  onEnter,
  onJump,
}: {
  stop: Exhibit;
  live: boolean;
  /** This work's page number in the issue, as on the Surreal edition's pages. */
  number: number;
  last: boolean;
  onEnter: () => void;
  onJump?: (index: number) => void;
}) {
  const { publication, piece } = stop;
  // Neighboring rooms stay mounted during a turn. Only the active one owns the bookmark.
  const paperRef = useReadingDepth<HTMLDivElement>(publication.id, piece?.id, live, false);
  if (!piece && stop.threshold) {
    const kinds = [...new Set(publication.pieces.map((p) => mediums[p.type]))];
    const count = publication.pieces.length;
    return (
      <div className="ex-entrance ex-threshold">
        {publication.coverSrc && (
          <img className="ex-cover" src={publication.coverSrc} alt={publication.coverAlt ?? ""} />
        )}
        <p>{issueName(publication)}</p>
        <h2>{publication.caption}</h2>
        <p>
          {count} {count === 1 ? "work" : "works"}:{" "}
          {new Intl.ListFormat("en", { type: "conjunction" }).format(kinds)}
        </p>
        {count <= 6 && (
          <ol className="ex-issue-works">
            {publication.pieces.map((p) => (
              <li key={p.id}>{p.title}</li>
            ))}
          </ol>
        )}
        <button className="ex-enter" onClick={onEnter}>
          Enter {issueName(publication)} <span aria-hidden="true">→</span>
        </button>
      </div>
    );
  }
  if (!piece)
    return (
      <div className="ex-entrance">
        {!stop.catalogSize && publication.coverSrc && (
          <img
            className="ex-cover"
            src={publication.coverSrc}
            alt={publication.coverAlt ?? ""}
          />
        )}
        <p>{stop.catalogSize ? "The New Journal" : issueName(publication)}</p>
        <h1>{stop.catalogSize ? "Gallery" : publication.caption}</h1>
        <p>
          {stop.catalogSize ?? publication.pieces.length}{" "}
          {(stop.catalogSize ?? publication.pieces.length) === 1
            ? "work"
            : "works"}{" "}
          {stop.catalogSize ? "in the exhibition" : "in this issue"}
          {publication.id === "comedy-example" &&
            " · A fictional comedy example"}
        </p>
        {stop.issues && onJump && (
          <ul className="ex-issues" aria-label="Issues in the exhibition">
            {stop.issues.map((issue) => (
              <li key={issue.publication.id}>
                <button type="button" onClick={() => onJump(issue.at)}>
                  <span>{issueName(issue.publication)}</span>
                  <strong>{issue.publication.caption}</strong>
                  <small>
                    {issue.works} {issue.works === 1 ? "work" : "works"}
                  </small>
                </button>
              </li>
            ))}
          </ul>
        )}
        <button className="ex-enter" onClick={onEnter}>
          {stop.catalogSize ? "Begin the exhibition" : "Step inside"} <span aria-hidden="true">→</span>
        </button>
      </div>
    );
  const partner = partnerById(piece.partner);
  // Each work's words sit on a page of the Surreal edition's paper: its folio, the title
  // and byline, the work, and its footer, with the same type, spacing and margins.
  const paper = (content: ReactNode, label: string) => (
    <div ref={paperRef} className="sr-paper ex-paper">
      <header className="sr-folio">
        <span>The New Journal</span>
        <PrinterMark letter />
        <span>
          {issueName(publication)} · {pad(number)}
        </span>
      </header>
      <div className="sr-body ex-scroll" tabIndex={0} role="region" aria-label={label}>
        {partner && (
          // As on the Surreal edition's plates, the partner's logo heads the work and opens
          // its write-up on Our partners.
          <Link
            className="ex-partner-tab"
            to={`/partners#${partner.id}`}
            aria-label={`With ${partner.name}: read about our partners`}
            title="About our partners"
            style={partner.logoScale ? ({ "--logo-scale": partner.logoScale } as CSSProperties) : undefined}
          >
            <img src={partnerLogoUrl(partner)} alt="" decoding="async" />
          </Link>
        )}
        <h2 className="sr-title">{piece.title}</h2>
        <p className="ex-byline">
          {piece.type === "song" ? `produced by ${songCredit(piece.author)}` : `by ${piece.author}`}
        </p>
        {content}
        {last && (
          <div className="sr-fin">
            <span aria-hidden="true">— fin —</span>
            <div>
              <button type="button" onClick={() => onJump?.(0)}>
                Back to the cover
              </button>
              <Link to="/">All issues</Link>
            </div>
          </div>
        )}
      </div>
      <footer className="sr-foot">
        {piece.pageCreator && <span className="sr-credit">Page created by {piece.pageCreator}</span>}
        <span className="sr-folio-no">{number}</span>
      </footer>
    </div>
  );
  if (piece.type === "poem")
    return (
      <article className="ex-writing">
        {paper(<Lines lines={piece.lines} dropCap />, piece.title + ", scroll to read")}
      </article>
    );
  if (piece.type === "art")
    return (
      <article className="ex-painting">
        <figure>
          {piece.imageSrc ? (
            <img
              src={piece.imageSrc}
              alt={piece.imageAlt || piece.title + " by " + piece.author}
              draggable={false}
            />
          ) : (
            <span>Work forthcoming</span>
          )}
          {piece.imageSrc && live && <ArtworkDetail piece={piece} />}
        </figure>
        {paper(
          <div className="sr-art-notes">
            {(piece.pageText ?? piece.imageCaption) && (
              <p className="sr-caption">{piece.pageText ?? piece.imageCaption}</p>
            )}
            {piece.signatureSrc && (
              <Signature className="sr-signature" src={piece.signatureSrc} alt={`Signature of ${piece.author}`} />
            )}
            {piece.editorNote && (
              <blockquote>
                <span>Editor’s note</span>
                {piece.editorNote}
              </blockquote>
            )}
          </div>,
          "About " + piece.title,
        )}
      </article>
    );
  if (piece.type === "film")
    return (
      <article className="ex-screening">
        <div className="ex-screen">
          <Film piece={piece} live={live} />
        </div>
        {paper(
          <div className="sr-film">{piece.logline && <p>{piece.logline}</p>}</div>,
          "About " + piece.title,
        )}
      </article>
    );
  return (
    <article className="ex-listening">
      {paper(
        <>
          <SongPlayer song={piece} live={live} tone="light" />
          <div className="sr-transcript ex-transcript">
            <p className="sr-transcript-label">Transcript</p>
            {piece.transcript.length ? (
              <Lines lines={piece.transcript} />
            ) : (
              <p className="sr-transcript-empty">No transcript has been added for this song.</p>
            )}
          </div>
        </>,
        "Transcript of " + piece.title + ", scroll to read",
      )}
    </article>
  );
}

type Theatre = ReturnType<typeof import("./exhibitionModel").createTheatre>;

export default function ExhibitStage({
  stops,
  index,
  turnPage,
  onStep,
  onJump,
}: {
  stops: Exhibit[];
  index: number;
  turnPage: boolean;
  onStep: (direction: -1 | 1) => void;
  onJump?: (index: number) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const theatre = useRef<Theatre | null>(null);
  const axis = useRef<HTMLDivElement>(null);
  const view = useRef(hallView(1, 1));
  const { still } = useStillMode();
  const [ready, setReady] = useState(false);
  const animate = !still;
  const [location, setLocation] = useState({
    index,
    from: index,
  });
  const paint = useCallback((position: number) => {
    if (axis.current) {
      for (const child of axis.current.children) {
        const panel = child as HTMLElement;
        const offset = Number(panel.dataset.position) - position;
        const { perspective, wallAngle, visibleRange } = view.current;
        const visible = Math.abs(offset) < visibleRange;
        panel.style.visibility = visible ? "visible" : "hidden";
        // The wall centre sits one CSS focal length from the eye. Rotate its
        // reading surface about that same eye, exactly as the WebGL camera does.
        panel.style.transform = visible && offset !== 0
          ? `perspective(${perspective}px) translateZ(${perspective}px) rotateY(${-offset * wallAngle}rad) translateZ(${-perspective}px)`
          : "";
      }
    }
    theatre.current?.draw(position);
  }, []);
  const [motion] = useState(createStageMotion);
  const swipe = useRef<{
    id: number;
    x: number;
    y: number;
    start: number;
    moving: boolean;
  } | null>(null);
  const arrive = useCallback(() => {
    setLocation((s) => (s.from === s.index ? s : { ...s, from: s.index }));
  }, []);
  // Keep the visible pair until a handoff settles. Reversals can reuse it immediately.
  const turning = location.index !== location.from;
  if ((!turnPage || !animate) && (turning || index !== location.index)) {
    setLocation({ index, from: index });
  } else if (
    index !== location.index &&
    (!turning || index === location.from)
  ) {
    const gap = index - location.index;
    // Reverse or take an adjacent step in one turn. Once several taps have
    // overtaken the camera, show the chosen work as soon as this turn lands.
    setLocation({ index, from: Math.abs(gap) === 1 ? location.index : index });
  }
  const slots = [-2, -1, 0, 1, 2].map((offset) => {
    const target = location.index + offset;
    const stop = stops[target];
    return {
      stop,
      position: target,
      slot: wrap(target, 5),
    };
  });
  const layout = slots.filter((s) => s.stop).map((s) => ({
    position: s.position,
    slot: s.slot,
    room: s.stop?.piece?.type ?? ("entrance" as Room),
    variant: s.stop?.variant ?? 0,
  }));
  const layoutRef = useRef(layout);
  useLayoutEffect(() => {
    layoutRef.current = layout;
  });
  const layoutKey = layout
    .map((s) => s.position + s.room + s.variant)
    .join("-");
  useCurrentSong(stops[index]?.piece);
  // More steps are waiting: turn a little quicker, and straight on if they go the same way.
  const hurry = index !== location.index;
  const onward =
    hurry &&
    Math.sign(index - location.index) === Math.sign(location.index - location.from);
  useLayoutEffect(() => {
    theatre.current?.rooms(layoutRef.current);
    if (!animate || location.from === location.index) {
      motion.snap(location.index, paint);
    } else {
      paint(motion.position);
      motion.move(
        location.index,
        false,
        paint,
        arrive,
        hurry ? HURRIED_TURN_SECONDS : TURN_SECONDS,
        onward,
      );
    }
  }, [
    hurry,
    onward,
    location.from,
    location.index,
    layoutKey,
    animate,
    motion,
    paint,
    arrive,
  ]);
  useEffect(() => () => motion.stop(), [motion]);
  // Mark text panels that hold more than they show, so a fade at their foot says so.
  useEffect(() => {
    const root = axis.current;
    if (!root) return;
    const mark = (el: Element) => {
      const panel = el as HTMLElement;
      panel.toggleAttribute(
        "data-more",
        panel.scrollHeight - panel.scrollTop - panel.clientHeight > 4,
      );
    };
    const panels = () => root.querySelectorAll(".ex-scroll");
    const markAll = () => panels().forEach(mark);
    const onScroll = (e: Event) => {
      const target = e.target as Element;
      if (target.classList?.contains("ex-scroll")) mark(target);
    };
    root.addEventListener("scroll", onScroll, true);
    const ro = new ResizeObserver(markAll);
    panels().forEach((panel) => ro.observe(panel));
    markAll();
    return () => {
      root.removeEventListener("scroll", onScroll, true);
      ro.disconnect();
    };
  }, [location.index, layoutKey]);
  // Things in the room give to the cursor, unless the visitor asked for stillness.
  useEffect(() => {
    theatre.current?.setTouch(ready && animate);
    theatre.current?.setAmbient(ready && animate);
  }, [ready, animate]);
  const brush = useRef<{ x: number; y: number; t: number } | null>(null);
  /** The cursor is over the room itself, not over a work, its label or a control. */
  function overRoom(target: EventTarget | null) {
    const el = target as Element | null;
    return (
      !!el &&
      (el === stage.current ||
        el.classList.contains("ex-bay") ||
        !!el.parentElement?.classList.contains("ex-bay"))
    );
  }
  function feel(e: PointerEvent<HTMLDivElement>, poke = false) {
    const t = theatre.current;
    if (!t || !animate || swipe.current?.moving) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1,
      y = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    if (!overRoom(e.target)) {
      brush.current = null;
      t.leave();
      return;
    }
    if (poke) {
      t.poke(x, y);
      return;
    }
    const last = brush.current,
      now = e.timeStamp;
    brush.current = { x: e.clientX, y: e.clientY, t: now };
    const dt = last ? (now - last.t) / 1000 : 0;
    // Sideways speed in stage widths a second.
    const speed = dt > 0 && dt < 0.25 ? (e.clientX - last!.x) / rect.width / dt : 0;
    t.hover(x, y, speed);
  }
  useEffect(() => {
    const el = stage.current!,
      surface = canvas.current!;
    let active = true;
    function size() {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      view.current = hallView(w, h);
      const { perspective, wallAngle } = view.current;
      el.style.setProperty("--wall-width", `${2 * perspective * Math.tan(wallAngle / 2)}px`);
      theatre.current?.resize(w, h);
      theatre.current?.rooms(layoutRef.current);
      paint(motion.position);
    }
    const ro = new ResizeObserver(size);
    ro.observe(el);
    size();
    function lost(event: Event) {
      event.preventDefault();
      if (active) setReady(false);
    }
    function restore() {
      if (active) {
        size();
        setReady(true);
      }
    }
    surface.addEventListener("webglcontextlost", lost);
    surface.addEventListener("webglcontextrestored", restore);
    void import("./exhibitionModel")
      .then(({ createTheatre }) => {
        if (!active) return;
        try {
          theatre.current = createTheatre(surface);
          size();
          setReady(true);
        } catch {
          setReady(false);
        }
      })
      .catch(() => {
        if (active) setReady(false);
      });
    return () => {
      active = false;
      ro.disconnect();
      surface.removeEventListener("webglcontextlost", lost);
      surface.removeEventListener("webglcontextrestored", restore);
      theatre.current?.dispose();
      theatre.current = null;
    };
  }, [paint, motion]);
  function settle() {
    if (!animate) {
      motion.snap(location.index, paint);
      arrive();
    } else motion.move(location.index, false, paint, arrive);
  }
  function endDrag() {
    if (stage.current) delete stage.current.dataset.dragging;
  }
  function cancelDrag() {
    const d = swipe.current;
    swipe.current = null;
    endDrag();
    if (d?.moving) settle();
  }
  return (
    <div
      ref={stage}
      className="ex-stage"
      data-rendered={ready}
      data-room={stops[location.index]?.piece?.type ?? "entrance"}
      onPointerDown={(e) => {
        if (!e.isPrimary) {
          cancelDrag();
          return;
        }
        if (e.pointerType === "touch") feel(e, true);
        if (
          e.button !== 0 ||
          blocksSwipe(e.target as Element, e.pointerType) ||
          (e.pointerType === "mouse" &&
            (e.target as Element).closest(".ex-scroll"))
        )
          return;
        swipe.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          start: motion.position,
          moving: false,
        };
      }}
      onPointerMove={(e) => {
        if (e.pointerType !== "touch") feel(e);
        const d = swipe.current;
        if (!d || e.pointerId !== d.id) return;
        const dx = e.clientX - d.x,
          dy = e.clientY - d.y;
        if (!d.moving && Math.abs(dy) > 7 && Math.abs(dy) > Math.abs(dx)) {
          swipe.current = null;
          return;
        }
        if (!d.moving && Math.abs(dx) > 7) {
          d.start = motion.position;
          d.moving = true;
          // A drag turns the hall; it should never also select the labels' text.
          window.getSelection()?.removeAllRanges();
          e.currentTarget.dataset.dragging = "";
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        if (!d.moving) return;
        const min = location.index - (location.index > 0 ? 1 : 0);
        const max =
          location.index + (location.index < stops.length - 1 ? 1 : 0);
        const target = Math.max(
          min,
          Math.min(
            max,
            d.start - dx / Math.max(300, e.currentTarget.clientWidth * 0.82),
          ),
        );
        if (animate) motion.move(target, true, paint);
      }}
      onPointerUp={(e) => {
        const d = swipe.current;
        if (!d || e.pointerId !== d.id) return;
        swipe.current = null;
        endDrag();
        if (!d.moving) return;
        const dx = e.clientX - d.x;
        const direction = dx < 0 ? 1 : -1;
        const farEnough =
          Math.abs(dx) > Math.min(90, e.currentTarget.clientWidth * 0.16);
        if (farEnough && index === location.index && stops[index + direction]) {
          if (turning) {
            // A drag can interrupt the arrival callback that drains queued taps.
            if (
              (motion.position - location.index) *
                Math.sign(location.index - location.from) >=
              0
            )
              arrive();
            else settle();
          }
          onStep(direction);
        } else settle();
      }}
      onPointerLeave={() => {
        brush.current = null;
        theatre.current?.leave();
      }}
      onPointerCancel={cancelDrag}
      onLostPointerCapture={(e) => {
        // Touch implicitly captures on the child under the finger. When
        // the stage takes over, the child's loss bubbles up to us too.
        if (e.target === e.currentTarget) cancelDrag();
      }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div ref={axis} className="ex-axis">
        {slots
          .filter((s) => s.stop && Math.abs(s.position - location.index) < 2)
          .map((s) => {
            const live = s.position === location.index;
            return (
              <section
                key={s.position}
                data-position={s.position}
                className="ex-bay"
                data-room={s.stop!.piece?.type ?? "entrance"}
                data-threshold={s.stop!.threshold || undefined}
                inert={!live}
                aria-hidden={!live || undefined}
              >
                <Installation
                  key={
                    s.stop!.publication.id +
                    ":" +
                    (s.stop!.piece?.id ?? (s.stop!.threshold ? "wall" : "cover"))
                  }
                  stop={s.stop!}
                  live={live}
                  number={s.position}
                  last={s.position === stops.length - 1}
                  onEnter={() => onStep(1)}
                  onJump={onJump}
                />
              </section>
            );
          })}
      </div>
    </div>
  );
}
