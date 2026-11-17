import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createStageMotion } from "./stageMotion";
import type { Exhibit, Room } from "./exhibits";
import type { Piece } from "../../data/publications";
import { verseLine, songCredit } from "../../lib/verse";
import { useCurrentSong } from "../../lib/useSongAudio";
import { wallPreview } from "../../lib/wallPreview";
import { CONTROLS } from "../../lib/useIssueNav";
import SongPlayer from "../pieces/SongPlayer";
import "./exhibits.css";

const rooms: Record<Room, string> = {
  entrance: "Entrance",
  poem: "Reading room",
  art: "Art gallery",
  film: "Screening room",
  song: "Listening room",
};
const wrap = (n: number, length: number) => ((n % length) + length) % length;
const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
function devicePrefersStill() {
  return window.matchMedia(motionQuery).matches;
}
const stillKey = "tnj-gallery-still";

function Lines({ lines }: { lines: string[] }) {
  return (
    <div className="ex-lines">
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
  onEnter,
}: {
  stop: Exhibit;
  live: boolean;
  onEnter: () => void;
}) {
  const { publication, piece } = stop;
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
        <p>The New Journal</p>
        <h1>{stop.catalogSize ? "Gallery" : publication.caption}</h1>
        <p>
          {stop.catalogSize ?? publication.pieces.length}{" "}
          {(stop.catalogSize ?? publication.pieces.length) === 1
            ? "work"
            : "works"}{" "}
          in the exhibition
          {publication.id === "comedy-example" &&
            " · A fictional comedy example"}
        </p>
        <button className="ex-enter" onClick={onEnter}>
          Begin the exhibition <span aria-hidden="true">→</span>
        </button>
      </div>
    );
  const title = (
    <header className="ex-credit">
      <p>{rooms[piece.type]}</p>
      <h2>{piece.title}</h2>
      <span>
        {piece.type === "song"
          ? "Produced by " + songCredit(piece.author)
          : piece.author}
      </span>
    </header>
  );
  if (piece.type === "poem")
    return (
      <article className="ex-writing">
        {title}
        <div
          className="ex-manuscript ex-scroll"
          role="region"
          tabIndex={0}
          aria-label={piece.title + ", scroll to read"}
        >
          <Lines lines={piece.lines} />
        </div>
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
        </figure>
        <div
          className="ex-art-label ex-scroll"
          role="region"
          tabIndex={0}
          aria-label={"Wall label for " + piece.title}
        >
          {title}
          {piece.imageCaption && <p>{piece.imageCaption}</p>}
          {piece.pageText && piece.pageText !== piece.imageCaption && (
            <p>{piece.pageText}</p>
          )}
          {piece.editorNote &&
            piece.editorNote !== piece.pageText &&
            piece.editorNote !== piece.imageCaption && (
              <p>{piece.editorNote}</p>
            )}
        </div>
      </article>
    );
  if (piece.type === "film")
    return (
      <article className="ex-screening">
        <div className="ex-screen">
          <Film piece={piece} live={live} />
        </div>
        <div className="ex-program ex-scroll">
          {title}
          {piece.logline && <p>{piece.logline}</p>}
        </div>
      </article>
    );
  return (
    <article className="ex-listening">
      {title}
      <div className="ex-console">
        <SongPlayer song={piece} live={live} tone="dark" />
        {piece.transcript.length ? (
          <div
            className="ex-scroll ex-lyrics"
            tabIndex={0}
            role="region"
            aria-label={"Transcript of " + piece.title}
          >
            <Lines lines={piece.transcript} />
          </div>
        ) : (
          <p>No transcript has been added for this song.</p>
        )}
      </div>
    </article>
  );
}

type Theatre = ReturnType<typeof import("./exhibitionModel").createTheatre>;

export default function ExhibitStage({
  stops,
  index,
  onStep,
}: {
  stops: Exhibit[];
  index: number;
  onStep: (direction: -1 | 1) => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const theatre = useRef<Theatre | null>(null);
  const axis = useRef<HTMLDivElement>(null);
  const prefersStill = useSyncExternalStore(
    subscribeMotion,
    devicePrefersStill,
    () => true,
  );
  const [manualStill, setManualStill] = useState(() => {
    try {
      return window.localStorage.getItem(stillKey) === "on";
    } catch {
      return false;
    }
  });
  const still = prefersStill || manualStill;
  const [ready, setReady] = useState(false);
  const animate = ready && !still;
  const [location, setLocation] = useState({
    index,
    from: index,
  });
  const paint = useCallback((position: number) => {
    if (axis.current)
      for (const child of axis.current.children) {
        const panel = child as HTMLElement;
        const d = Math.abs(position - Number(panel.dataset.position));
        // Only one work is legible at a time. Type stays square to the visitor.
        const t = Math.max(0, Math.min(1, (0.53 - d) / 0.37));
        panel.style.opacity = String(t * t * (3 - 2 * t));
        panel.style.visibility = t === 0 ? "hidden" : "visible";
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
  if (
    index !== location.index &&
    (!animate || !turning || index === location.from)
  ) {
    setLocation({
      index,
      // A Contents jump opens the chosen set directly. Its neighbors must be
      // the actual previous and next works as soon as a visitor starts dragging.
      from:
        animate && Math.abs(index - location.index) === 1
          ? location.index
          : index,
    });
  } else if (!animate && turning) {
    setLocation({ ...location, from: location.index });
  }
  const slots = [-1, 0, 1, 2].map((offset) => {
    const target = location.index + offset;
    const stop = stops[target];
    return {
      stop,
      position: target,
      slot: wrap(target, 4),
    };
  });
  const layout = slots.map((s) => ({
    slot: s.slot,
    room: s.stop?.piece?.type ?? ("entrance" as Room),
    variant: s.stop?.variant ?? 0,
  }));
  const layoutRef = useRef(layout);
  useLayoutEffect(() => {
    layoutRef.current = layout;
  });
  const layoutKey = layout.map((s) => s.slot + s.room + s.variant).join("-");
  useCurrentSong(stops[index]?.piece);
  useLayoutEffect(() => {
    theatre.current?.rooms(layoutRef.current);
    if (!animate || location.from === location.index) {
      motion.snap(location.index, paint);
    } else {
      paint(motion.position);
      motion.move(location.index, false, paint, arrive);
    }
  }, [
    location.from,
    location.index,
    layoutKey,
    animate,
    motion,
    paint,
    arrive,
  ]);
  useEffect(() => () => motion.stop(), [motion]);
  useEffect(() => {
    const el = stage.current!,
      surface = canvas.current!;
    let active = true;
    function size() {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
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
  function cancelDrag() {
    const d = swipe.current;
    swipe.current = null;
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
        if (
          e.button !== 0 ||
          (e.target as Element).closest(CONTROLS + ", label") ||
          (e.pointerType === "mouse" &&
            (e.target as Element).closest(".ex-scroll,.ex-credit"))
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
      onPointerCancel={cancelDrag}
      onLostPointerCapture={cancelDrag}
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
                inert={!live}
                aria-hidden={!live || undefined}
              >
                <Installation
                  key={
                    s.stop!.publication.id +
                    ":" +
                    (s.stop!.piece?.id ?? "cover")
                  }
                  stop={s.stop!}
                  live={live}
                  onEnter={() => onStep(1)}
                />
              </section>
            );
          })}
      </div>
      <label className="ex-still">
        <input
          type="checkbox"
          checked={still}
          disabled={prefersStill}
          onChange={(e) => {
            const enabled = e.currentTarget.checked;
            setManualStill(enabled);
            try {
              window.localStorage.setItem(stillKey, enabled ? "on" : "off");
            } catch {
              /* Session preference still applies. */
            }
          }}
        />
        Still mode
      </label>
    </div>
  );
}
