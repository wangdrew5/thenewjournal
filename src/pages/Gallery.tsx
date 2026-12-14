import { galleryPath, readerPath, workSlug, medium } from "../lib/publicPages";
import { useEffect, useMemo, useRef, useState } from "react";
import { verseLine } from "../lib/verse";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useMediaQuery } from "../lib/useIssueNav";
import { embeddedId } from "../lib/film";
import { wallPreview } from "../lib/wallPreview";
import FilmEmbed from "../components/pieces/FilmEmbed";
import { useJournal } from "../lib/useJournal";
import { issueName } from "../lib/issueLabel";
import type { Piece, Publication } from "../data/publications";
import ShareButton from "../components/pieces/ShareButton";
import { rememberReadingPosition } from "../lib/readingPosition";
import "../components/gallerywall/gallerywall.css";

interface Work {
  piece: Piece;
  publication: Publication;
}

// A few opening lines for the wall. Song lyrics run long, so fewer of them.
function snippet(piece: Piece) {
  const lines =
    piece.type === "poem" ? piece.lines : piece.type === "song" ? piece.transcript : [];
  return lines.filter((line) => line.trim()).slice(0, piece.type === "song" ? 2 : 4);
}

function WorkCard({ work, onOpen }: { work: Work; onOpen: (element: HTMLElement) => void }) {
  const { piece, publication } = work;
  const label = medium[piece.type];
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
              <img className="gw-poster" src={wallPreview(piece.videoSrc)} alt="" loading="lazy" />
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
            {label} · {publication.caption}
          </small>
        </span>
      </button>
    </li>
  );
}

const sourceVerb: Record<Piece["type"], string> = {
  poem: "Read",
  art: "See",
  film: "Watch",
  song: "Listen to",
};

// A work looked at closely. Every kind shares one column: its title and maker, then the work.
function Look({ piece }: { piece: Piece }) {
  const [audioFailed, setAudioFailed] = useState(false);
  return (
    <article className={`gw-look gw-look-${piece.type}`}>
      <header className="gw-look-head">
        <h2>{piece.title}</h2>
        <span>{piece.author}</span>
      </header>
      {piece.type === "art" &&
        (piece.imageSrc ? (
          <img className="gw-look-image" src={piece.imageSrc} alt={piece.imageAlt ?? `${piece.title} by ${piece.author}`} />
        ) : (
          <p className="gw-look-missing">Artwork not yet available.</p>
        ))}
      {piece.type === "poem" && (
        <div className="gw-look-lines">
          {piece.lines.map((line, index) => (
            <p key={index}>{verseLine(line)}</p>
          ))}
        </div>
      )}
      {piece.type === "film" && (
        <>
          {embeddedId(piece.videoSrc) ? (
            <FilmEmbed className="gw-look-video" src={piece.videoSrc!} title={piece.title} />
          ) : piece.videoSrc ? (
            <video className="gw-look-video" src={piece.videoSrc} controls preload="metadata" />
          ) : (
            <p className="gw-look-missing">Film not yet available.</p>
          )}
          {piece.logline && <p className="gw-look-note">{piece.logline}</p>}
        </>
      )}
      {piece.type === "song" && (
        <>
          {piece.audioSrc ? (
            <audio
              className="gw-look-audio"
              src={piece.audioSrc}
              controls
              preload="metadata"
              aria-label={`Play ${piece.title}`}
              onError={() => setAudioFailed(true)}
              onLoadedMetadata={() => setAudioFailed(false)}
            />
          ) : (
            <p className="gw-look-missing">Song not yet available.</p>
          )}
          {audioFailed && (
            <p role="alert" className="gw-look-note">
              This song could not play right now.
            </p>
          )}
          {piece.transcript.some((line) => line.trim()) && (
            <section className="gw-look-lines" aria-label={`Transcript of ${piece.title}`}>
              {piece.transcript.map((line, index) => (
                <p key={index}>{verseLine(line)}</p>
              ))}
            </section>
          )}
        </>
      )}
    </article>
  );
}

function WorkDialog({
  works,
  index,
  onClose,
  onStep,
}: {
  works: Work[];
  index: number;
  onClose: () => void;
  onStep: (offset: -1 | 1) => void;
}) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const { piece, publication } = works[index];
  useEffect(() => {
    rememberReadingPosition(publication.id, piece.id, "catalog");
  }, [publication.id, piece.id]);
  function dismiss() {
    dialog.current?.close();
    onClose();
  }
  useEffect(() => {
    dialog.current?.showModal();
    close.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);
  useEffect(() => {
    dialog.current?.scrollTo({ top: 0 });
  }, [index]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest("audio, video, input, textarea, select")) return;
      if (event.key === "ArrowRight") onStep(1);
      else if (event.key === "ArrowLeft") onStep(-1);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [onStep]);
  return (
    <motion.dialog
      ref={dialog}
      className="gw-dialog"
      role="dialog"
      aria-modal="true"
      aria-label={piece.title}
      initial={{ opacity: reduced ? 1 : 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: reduced ? 0 : 0.2 }}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => event.target === event.currentTarget && dismiss()}
    >
      <div className="gw-dialog-bar">
        <div>
          <span>
            {index + 1} of {works.length}
          </span>
          <ShareButton key={piece.id} publication={publication} piece={piece} />
          <button ref={close} type="button" onClick={dismiss}>
            Close
          </button>
        </div>
      </div>
      <div className="gw-dialog-body">
        <Look key={piece.id} piece={piece} />
        <Link
          className="gw-source"
          to={readerPath(publication, piece)}
        >
          {sourceVerb[piece.type]} it in {publication.caption}, {issueName(publication)}
        </Link>
      </div>
      {works.length > 1 && (
        <div className="gw-dialog-nav">
          <button type="button" onClick={() => onStep(-1)}>
            Previous work
          </button>
          <button type="button" onClick={() => onStep(1)}>
            Next work
          </button>
        </div>
      )}
    </motion.dialog>
  );
}

export default function Gallery() {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const journal = useJournal();
  const navigate = useNavigate();
  const [query] = useSearchParams();
  const opener = useRef<HTMLElement | null>(null);

  const all = useMemo<Work[]>(
    () =>
      journal.publications.flatMap((publication) =>
        publication.pieces.map((piece) => ({ piece, publication })),
      ),
    [journal.publications],
  );
  const types = Object.keys(medium) as Piece["type"][];
  const available = types.filter(type => all.some(work => work.piece.type === type));
  const filter = available.find(type => type === query.get("medium"));
  const works = filter ? all.filter(work => work.piece.type === filter) : all;
  // The open work lives in the address (/gallery/?issue=…&work=…), so it can be shared,
  // bookmarked and resumed.
  const found = works.findIndex(
    ({ publication, piece }) =>
      publication.id === query.get("issue") && workSlug(publication, piece) === query.get("work"),
  );
  const open = found < 0 ? null : found;
  function setOpen(index: number | null) {
    const work = index === null ? undefined : works[index];
    const path = work ? galleryPath(work.publication, work.piece) : "/gallery/";
    navigate(path + (filter ? (work ? "&" : "?") + "medium=" + filter : ""), { replace: true });
  }

  function step(offset: -1 | 1) {
    if (open !== null) setOpen((open + offset + works.length) % works.length);
  }
  function close() {
    setOpen(null);
    opener.current?.focus();
  }
  return (
    <main id="journal-main" tabIndex={-1} className="gw-page mx-auto max-w-6xl px-6 pb-24 sm:px-10">
      <motion.header
        className="gw-heading"
        initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.4 }}
      >
        <h1>Gallery</h1>
        {available.length > 1 && (
          <div className="gw-filters" role="group" aria-label="Filter by medium">
            {[undefined, ...available].map(type => (
              <button type="button" key={type ?? "all"} aria-pressed={type === filter}
                onClick={() => navigate(type ? "/gallery/?medium=" + type : "/gallery/", { replace: true })}>
                {type === "art" ? "Art" : type ? medium[type] + "s" : "All works"}
              </button>
            ))}
          </div>
        )}
        <span className="sr-only" role="status">{works.length} {works.length === 1 ? "work" : "works"}</span>
      </motion.header>
      {all.length === 0 ? (
        <p className="gw-empty">The first works are on their way.</p>
      ) : (
        <>
          <ul className="gw-wallgrid">
            {works.map((work, index) => (
              <WorkCard
                key={`${work.publication.id}:${work.piece.id}`}
                work={work}
                onOpen={(element) => {
                  opener.current = element;
                  setOpen(index);
                }}
              />
            ))}
          </ul>
        </>
      )}
      <AnimatePresence>
        {open !== null && works[open] && (
          <WorkDialog key="dialog" works={works} index={open} onClose={close} onStep={step} />
        )}
      </AnimatePresence>
    </main>
  );
}
