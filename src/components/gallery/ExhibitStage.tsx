import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { animate, useMotionValue, useReducedMotion } from "framer-motion";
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
const ease = [0.36, 0.03, 0.18, 1] as const;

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
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const [location, setLocation] = useState({
    index,
    turn: 0,
    from: index,
    direction: 1,
  });
  const turn = useMotionValue(0);
  const animation = useRef<ReturnType<typeof animate<number>> | null>(null);
  const swipe = useRef<{
    id: number;
    x: number;
    y: number;
    moving: boolean;
  } | null>(null);
  if (location.index !== index) {
    const dir = index > location.index ? 1 : -1;
    setLocation({
      index,
      turn: location.turn + dir,
      from: location.index,
      direction: dir,
    });
  }
  const step = (dir: -1 | 1) => {
    if (index + dir < 0 || index + dir >= stops.length) return;
    onStep(dir);
  };
  const slots = [-1, 0, 1, 2].map((offset) => {
    const target = index + offset;
    const stop = stops[target];
    return {
      index: target,
      stop,
      position: location.turn + offset,
      slot: wrap(location.turn + offset, 4),
    };
  });
  // Keep the outgoing exhibit on its actual wall when Contents jumps over several works.
  if (location.from !== index && stops[location.from]) {
    const old = slots.find(
      (s) => s.position === location.turn - location.direction,
    )!;
    old.index = location.from;
    old.stop = stops[location.from];
  }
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
  const draw = useCallback((t: number) => {
    stage.current?.style.setProperty("--pivot", t * 90 + "deg");
    theatre.current?.draw(t);
  }, []);
  useLayoutEffect(() => turn.on("change", draw), [turn, draw]);
  useLayoutEffect(() => {
    theatre.current?.rooms(layoutRef.current);
    draw(turn.get());
    animation.current?.stop();
    function arrived() {
      setLocation((state) =>
        state.from === state.index ? state : { ...state, from: state.index },
      );
    }
    if (reduced || turn.get() === location.turn) {
      turn.set(location.turn);
      arrived();
    } else {
      // Queued input should not make the visitor wait through abandoned stops.
      if (Math.abs(turn.get() - location.turn) > 1.5)
        turn.set(location.turn - location.direction);
      animation.current = animate(turn, location.turn, {
        duration: 0.88,
        ease,
        onComplete: arrived,
      });
    }
    return () => animation.current?.stop();
  }, [location.turn, location.direction, layoutKey, reduced, turn, draw]);
  useEffect(() => {
    const el = stage.current!,
      surface = canvas.current!;
    let active = true;
    function size() {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      el.style.setProperty(
        "--lens",
        h / (2 * Math.tan((25 * Math.PI) / 180)) + "px",
      );
      theatre.current?.resize(w, h);
      theatre.current?.rooms(layoutRef.current);
      draw(turn.get());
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
  }, [draw, turn]);
  function settle() {
    animation.current?.stop();
    if (reduced) turn.set(location.turn);
    else
      animation.current = animate(turn, location.turn, {
        duration: 0.32,
        ease,
      });
  }
  return (
    <div
      ref={stage}
      className="ex-stage"
      data-rendered={ready}
      data-room={stops[index]?.piece?.type ?? "entrance"}
      onPointerDown={(e) => {
        if (
          !e.isPrimary ||
          e.button !== 0 ||
          (e.target as Element).closest(CONTROLS) ||
          (e.pointerType === "mouse" &&
            (e.target as Element).closest(".ex-scroll,.ex-credit"))
        )
          return;
        swipe.current = {
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          moving: false,
        };
      }}
      onPointerMove={(e) => {
        const d = swipe.current;
        if (!d || e.pointerId !== d.id) return;
        const dx = e.clientX - d.x,
          dy = e.clientY - d.y;
        if (!d.moving && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
          swipe.current = null;
          return;
        }
        if (!d.moving && Math.abs(dx) > 8) {
          d.moving = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          animation.current?.stop();
        }
        if (d.moving && !reduced) {
          const atEnd =
            (dx > 0 && index === 0) || (dx < 0 && index === stops.length - 1);
          turn.set(
            location.turn -
              Math.max(-0.7, Math.min(0.7, dx / e.currentTarget.clientWidth)) *
                (atEnd ? 0.17 : 1),
          );
        }
      }}
      onPointerUp={(e) => {
        const d = swipe.current;
        swipe.current = null;
        if (!d || e.pointerId !== d.id || !d.moving) return;
        const dx = e.clientX - d.x;
        if (Math.abs(dx) > Math.min(90, e.currentTarget.clientWidth * 0.12)) {
          const dir = dx < 0 ? 1 : -1;
          if (stops[index + dir]) {
            step(dir);
            return;
          }
        }
        settle();
      }}
      onPointerCancel={() => {
        if (swipe.current?.moving) settle();
        swipe.current = null;
      }}
    >
      <canvas ref={canvas} aria-hidden="true" />
      <div className="ex-axis">
        {slots
          .filter((s) => s.stop && Math.abs(s.position - location.turn) < 2)
          .map((s) => {
            const live = s.position === location.turn;
            return (
              <section
                key={s.position}
                style={{ "--wall": -s.position * 90 + "deg" } as CSSProperties}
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
                  onEnter={() => step(1)}
                />
              </section>
            );
          })}
      </div>
    </div>
  );
}
