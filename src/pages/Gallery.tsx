import { useRouteNavigation } from "../lib/routeNavigation";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useCallback, useEffect, useMemo, useLayoutEffect, useRef } from "react";
import { useJournal } from "../lib/useJournal";
import { PREVIEW_ID } from "../lib/preview";
import { matchesPublished } from "../data/publishedIssues";
import { galleryPath, workSlug } from "../lib/publicPages";
import { rememberReadingPosition } from "../lib/readingPosition";
import { SongAudioProvider } from "../lib/SongAudioProvider";
import type { Piece, Publication } from "../data/publications";
import { GalleryWalk } from "../components/gallery/GalleryReader";
import { exhibitsFor, type Exhibit } from "../components/gallery/exhibits";
import { wallPreview } from "../lib/wallPreview";
import "../components/gallerywall/gallerywall.css";

interface Work {
  piece: Piece;
  publication: Publication;
}

// A few opening lines for the wall. Song lyrics run long, so fewer of them.
function snippet(piece: Piece) {
  const lines =
    piece.type === "poem"
      ? piece.lines
      : piece.type === "song"
        ? piece.transcript
        : [];
  return lines
    .filter((line) => line.trim())
    .slice(0, piece.type === "song" ? 2 : 4);
}

function WorkCard({
  work,
  onOpen,
}: {
  work: Work;
  onOpen: (element: HTMLElement) => void;
}) {
  const { piece, publication } = work;
  const label =
    piece.type === "poem"
      ? "Writing"
      : piece.type[0].toUpperCase() + piece.type.slice(1);
  return (
    <li className={`gw-item gw-${piece.type}`}>
      <button
        type="button"
        className="gw-card"
        onClick={(event) => onOpen(event.currentTarget)}
        aria-label={`Open ${piece.title} by ${piece.author}, ${label}`}
      >
        {piece.type === "art" && (
          <span className="gw-frame">
            {piece.imageSrc ? (
              <img src={piece.imageSrc} alt="" loading="lazy" />
            ) : (
              <span className="gw-blank">{piece.title}</span>
            )}
          </span>
        )}
        {piece.type === "poem" && (
          <span className="gw-sheet">
            {snippet(piece).map((line, index) => (
              <span key={index}>{line}</span>
            ))}
          </span>
        )}
        {piece.type === "film" && (
          <span className="gw-screen">
            {wallPreview(piece.videoSrc) && (
              <img
                className="gw-poster"
                src={wallPreview(piece.videoSrc)}
                alt=""
                loading="lazy"
              />
            )}
            <span className="gw-play" aria-hidden="true" />
          </span>
        )}
        {piece.type === "song" && (
          <span className="gw-tape">
            {snippet(piece).map((line, index) => (
              <span key={index}>{line}</span>
            ))}
          </span>
        )}
        <span className="gw-plate">
          <strong>{piece.title}</strong>
          <span>{piece.author}</span>
          <small>
            {label}, {publication.caption}
          </small>
        </span>
      </button>
    </li>
  );
}

export default function Gallery() {
  const journal = useJournal();
  const [query] = useSearchParams();
  const location = useLocation();
  const navigationType = useRouteNavigation();
  const navigate = useNavigate();
  const catalogButton = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDialogElement>(null);
  const groups = useMemo(
    () =>
      journal.publications
        .filter(
          (p) =>
            p.id !== PREVIEW_ID ||
            !journal.draft ||
            !matchesPublished(journal.draft),
        )
        .map(exhibitsFor)
        .filter((works) => works.length),
    [journal.publications, journal.draft],
  );
  const works = useMemo(() => groups.flat(), [groups]);
  // With more than one issue on show, each issue opens with a wall of its own, so
  // visitors can tell where one issue ends and the next begins.
  const stops = useMemo(() => {
    if (!works.length) return [];
    const divided = groups.length > 1;
    const walk: Exhibit[] = [];
    const issues: NonNullable<Exhibit["issues"]> = [];
    for (const group of groups) {
      if (divided) {
        const publication = group[0].publication;
        issues.push({ publication, works: group.length, at: walk.length + 1 });
        walk.push({ publication, variant: 1, threshold: true });
      }
      walk.push(...group);
    }
    return [
      {
        publication: works[0].publication,
        variant: 0,
        catalogSize: works.length,
        issues: divided ? issues : undefined,
      },
      ...walk,
    ];
  }, [groups, works]);
  const issueId = query.get("issue");
  const slug = query.get("work");
  const current = Math.max(0, stops.findIndex(stop =>
    stop.publication.id === issueId &&
    (stop.piece
      ? workSlug(stop.publication, stop.piece) === slug
      : !!stop.threshold && !slug),
  ));
  const requested = useRef(current);
  useLayoutEffect(() => { requested.current = current; }, [current]);
  const goTo = useCallback((index: number, turnPage = false) => {
    const stop = stops[index];
    if (!stop || (index === requested.current && (turnPage || !location.state?.turnPage))) return;
    requested.current = index;
    const path = stop.piece
      ? galleryPath(stop.publication, stop.piece)
      : stop.threshold
        ? "/gallery/?" + new URLSearchParams({ issue: stop.publication.id })
        : "/gallery/";
    navigate(path, { replace: true, state: { turnPage } });
  }, [navigate, stops, location.state]);
  const step = useCallback((dir: -1 | 1) => {
    goTo(requested.current + dir, true);
  }, [goTo]);
  useEffect(() => {
    const stop = stops[current];
    if (stop?.piece)
      rememberReadingPosition(stop.publication.id, stop.piece.id, "catalog");
  }, [stops, current]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        (e.target as Element)?.closest(
          "input, textarea, select, audio, video, dialog, .song-player, [contenteditable]",
        )
      )
        return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step]);
  if (!stops.length)
    return (
      <main className="gw-page">
        <Link to="/">← All issues</Link>
        <h1>Gallery</h1>
        <p>The first works are on their way.</p>
      </main>
    );
  return (
    <SongAudioProvider>
      <GalleryWalk
        stops={stops}
        index={current}
        turnPage={navigationType === "REPLACE" && location.state?.turnPage === true}
        goTo={goTo}
        step={step}
        catalog
      >
        <button
          ref={catalogButton}
          className="micro-button"
          onClick={() => list.current?.showModal()}
          aria-haspopup="dialog"
        >
          All works
        </button>
        <dialog ref={list} className="ex-catalog" aria-label="All works"
          onClose={() => catalogButton.current?.focus({ preventScroll: true })}>
          <header>
            <h2>All works</h2>
            <form method="dialog">
              <button className="micro-button">Close</button>
            </form>
          </header>
          <ul className="gw-wallgrid">
            {works.map(
              (work) =>
                work.piece && (
                  <WorkCard
                    key={work.publication.id + ":" + work.piece.id}
                    work={{ publication: work.publication, piece: work.piece }}
                    onOpen={() => {
                      list.current?.close();
                      goTo(stops.indexOf(work));
                    }}
                  />
                ),
            )}
          </ul>
        </dialog>
      </GalleryWalk>
    </SongAudioProvider>
  );
}
