import { useStillMode } from "../../lib/stillMode";
import PageRail from "../pieces/PageRail";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
} from "framer-motion";
import type { Publication, SongPiece } from "../../data/publications";
import type { MagazinePage } from "../../lib/magazine";
import {
  blocksSwipe,
  CONTROLS,
  pad,
  useIssueNav,
  useMediaQuery,
} from "../../lib/useIssueNav";
import { useReadingDepth } from "../../lib/useReadingDepth";
import { useFinishEnterOnMount } from "../../lib/enterTransition";
import { PREVIEW_ID } from "../../lib/preview";
import { partnerById, partnerLogoUrl } from "../../data/partners";
import IssueContents from "../pieces/IssueContents";
import SongPlayer from "../pieces/SongPlayer";
import FilmEmbed from "../pieces/FilmEmbed";
import { embeddedId } from "../../lib/film";
import ReadingControls from "./ReadingControls";
import ShareButton from "../pieces/ShareButton";
import Signature from "../pieces/Signature";
import { useCurrentSong } from "../../lib/useSongAudio";
import DreamScape, { DreamScene } from "./DreamScape";
import { SCENE_COUNT } from "./scenes";
import { SceneClockContext, createSceneClock } from "./sceneClock";
import "./surreal.css";
import "./print.css";
import filmPlate from "../../assets/table/tide-door.svg";
import LanternPlate from "./LanternPlate";
import CassetteArt from "../pieces/CassetteArt";
import ArtworkDetail from "../pieces/ArtworkDetail";
import PrinterMark from "../pieces/PrinterMark";
import { coverArt } from "../table/coverArt";
import { medium } from "../../lib/publicPages";
import { issueName } from "../../lib/issueLabel";
import { songCredit, verseLine } from "../../lib/verse";

const FLIP_SECONDS = 0.64;
const sceneFor = (index: number) => index % SCENE_COUNT;

interface Flip {
  id: number;
  from: number;
  to: number;
}

/* ---------- Page faces ---------- */

// Plain on purpose: the turning leaf and the page beneath it each render their own copy of
// the text, and any per-copy reveal made them differ (and pop) at every handoff.
function Lines({ lines, dropCap }: { lines: string[]; dropCap: boolean }) {
  return (
    <div className={`sr-poem ${dropCap ? "has-dropcap" : ""}`}>
      {lines.map((line, i) => (
        <p key={i}>{verseLine(line)}</p>
      ))}
    </div>
  );
}

function Transcript({ song }: { song: SongPiece }) {
  return (
    <div className="sr-transcript">
      <p className="sr-transcript-label">Transcript</p>
      {song.transcript.length ? (
        <Lines lines={song.transcript} dropCap={false} />
      ) : (
        <p className="sr-transcript-empty">No transcript has been added for this song.</p>
      )}
    </div>
  );
}

function Folio({ publication, index }: { publication: Publication; index: number }) {
  return (
    <header className="sr-folio">
      <span>The New Journal</span>
      <PrinterMark />
      <span>
        {issueName(publication)} ·{" "}
        {pad(index)}
      </span>
    </header>
  );
}

function CoverFace({ publication, frozenAhead }: { publication: Publication; frozenAhead?: number }) {
  return (
    <div className="sr-cover">
      {publication.coverSrc ? (
        <img className="sr-cover-img" src={publication.coverSrc} alt={publication.coverAlt ?? ""} />
      ) : publication.id === "issue-01" ? (
        <img className="sr-cover-img" src={coverArt(publication)} alt="" />
      ) : (
        <DreamScene scene={0} className="sr-cover-art" frozenAhead={frozenAhead} clockKey="cover" />
      )}
      <div className="sr-cover-shade" />
      <div className="sr-cover-mast">
        <span className="sr-cover-brand">The New Journal</span>
        <span className="sr-cover-issue">
          {issueName(publication, "No.")}
        </span>
      </div>
      <div className="sr-cover-title">
        <h1>{publication.caption}</h1>
      </div>
      <div className="sr-cover-open">
        Open the issue <span aria-hidden="true">→</span>
      </div>
    </div>
  );
}

function PartnerTab({
  live,
  to,
  label,
  className,
  children,
}: {
  live: boolean;
  to: string;
  label: string;
  className: string;
  children: ReactNode;
}) {
  return live ? (
    <Link to={to} className={`${className} is-link`} aria-label={label} title="About our partners">
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}

// `live` is false for the copies of a page drawn on the turning leaf: they show the same
// song state but cannot be used, so the page at rest stays the only working player.
function PlateFace({
  page,
  index,
  live,
  frozenAhead,
}: {
  page: MagazinePage;
  index: number;
  live: boolean;
  frozenAhead?: number;
}) {
  const piece = page.piece!;
  const image =
    piece.type === "poem" ? piece.editorArtSrc : piece.type === "art" ? piece.imageSrc : undefined;
  const alt =
    piece.type === "poem"
      ? piece.editorArtAlt ?? piece.editorArtCaption
      : piece.type === "art"
        ? piece.imageAlt ?? `${piece.title} by ${piece.author}`
        : "";
  const isArt = piece.type === "art";
  const partner = partnerById(piece.partner);
  const scene = (sceneFor(index) + 2) % SCENE_COUNT;
  return (
    <div
      className={`sr-plate is-${piece.type} scene-${scene} crop-${index % 4}`}
      style={partner?.logoScale ? ({ "--logo-scale": partner.logoScale } as CSSProperties) : undefined}
    >
      {piece.type === "poem" && !image ? <LanternPlate /> :
        piece.type === "film" ? <img src={filmPlate} alt="" className="film-plate" /> : <DreamScene
        scene={scene}
        className="sr-plate-art"
        frozenAhead={frozenAhead}
        clockKey={`plate-${index}`}
      />}
      <div className="sr-plate-shade" />
      {partner && (
        // The logo opens this partner's write-up on Our partners. A copy on the turning leaf
        // is drawn as a plain tab, so it can't be clicked or focused mid-turn.
        <PartnerTab
          live={live}
          to={`/partners#${partner.id}`}
          label={`${partner.name}: read about our partners`}
          className={`sr-plate-partner ${partner.logoOnDark ? "has-dark-version" : ""}`}
        >
          <img className="for-light" src={partnerLogoUrl(partner)} alt={live ? "" : `With ${partner.name}`} decoding="async" />
          {partner.logoOnDark && (
            <img className="for-dark" src={partnerLogoUrl(partner, true)} alt={live ? "" : `With ${partner.name}`} decoding="async" />
          )}
        </PartnerTab>
      )}
      {isArt ? (
        <figure className="sr-hung">
          {image ? (
            <img src={image} alt={alt} />
          ) : (
            <div className="sr-hung-empty">
              <span>Artwork forthcoming</span>
            </div>
          )}
          {image && live && <ArtworkDetail piece={piece} />}
          {piece.imageCaption && <figcaption>{piece.imageCaption}</figcaption>}
        </figure>
      ) : (
        <>
          {image && (
            <figure className="sr-plate-figure">
              <img src={image} alt={alt} />
            </figure>
          )}
          {piece.type === "song" && <>
            <svg className="sound-lines" viewBox="0 0 500 180" preserveAspectRatio="none" aria-hidden="true">
              {Array.from({length:8},(_,i)=>
                <path key={i} className="sound-thread" style={{animationDelay:-i*.43+"s"}}
                  d={`M-10 ${30+i*15} Q86 ${200-i*25} 245 94 T510 ${70+i*8}`}/>)}
            </svg>
            <CassetteArt label={piece.title.length < 19 ? piece.title : "Songs, side A"} />
          </>}
          <div className="sr-plate-copy">
            <div className="plate-label">{medium[piece.type]} <b>✦</b> {pad(index)}</div>
            <h2>{piece.title}</h2>
            <p>{piece.type === "song" ? `produced by ${songCredit(piece.author)}` : `by ${piece.author}`}</p>
            {piece.type === "song" && <SongPlayer song={piece} live={live} tone="dark" />}
          </div>
        </>
      )}
      {piece.type === "film" && (
        <div className="sr-filmstrip" aria-hidden="true">
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} />
          ))}
        </div>
      )}
    </div>
  );
}

function TextFace({
  publication,
  page,
  index,
  last,
  startAt,
  scrolls,
  onRestart,
  live,
}: {
  publication: Publication;
  page: MagazinePage;
  index: number;
  last: boolean;
  startAt: number;
  scrolls: Map<string, number>;
  onRestart: () => void;
  live: boolean;
}) {
  const piece = page.piece!;
  const body = useRef<HTMLDivElement>(null);
  const firstStart = useRef(startAt);
  // Every copy of a page (the one at rest and the one on the turning leaf) is its own
  // element, so a copy begins where the reader says rather than wherever a scroll
  // container happened to be left, and records that start so the others can match it.
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    if (firstStart.current) el.scrollTop = firstStart.current;
    scrolls.set(page.id, el.scrollTop);
  }, [scrolls, page.id]);
  return (
    <div className={"sr-paper print-" + piece.type}>
      <Folio publication={publication} index={index} />
      <div
        ref={body}
        className="sr-body"
        tabIndex={0}
        role="region"
        aria-label={piece.type === "song" ? `Transcript of ${piece.title}, scroll to read` : `${piece.title}, scroll to read`}
        onScroll={(event) => scrolls.set(page.id, event.currentTarget.scrollTop)}
      >
        <h1 className="sr-title">{piece.title}</h1>
        {piece.type === "poem" && <div className="verse-rule" aria-hidden="true" />}
        {piece.type === "poem" && <Lines lines={piece.lines} dropCap />}
        {piece.type === "song" && <Transcript song={piece} />}
        {piece.type === "film" && (
          <div className="sr-film">
            {embeddedId(piece.videoSrc) ? (
              <FilmEmbed src={piece.videoSrc!} title={piece.title} live={live} className="sr-film-embed" />
            ) : piece.videoSrc ? (
              <video src={piece.videoSrc} controls preload="metadata" />
            ) : (
              <div className="sr-film-empty">
                <span>Film forthcoming</span>
              </div>
            )}
            <p>{piece.logline}</p>
          </div>
        )}
        {piece.type === "art" && (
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
          </div>
        )}
        {last && (
          <div className="sr-fin">
            <span aria-hidden="true">— fin —</span>
            <div>
              <button type="button" onClick={onRestart}>
                Back to the cover
              </button>
              <Link to="/">All issues</Link>
            </div>
          </div>
        )}
      </div>
      <footer className="sr-foot">
        {piece.pageCreator && <span className="sr-credit">Page created by {piece.pageCreator}</span>}
        <span className="sr-folio-no">{index}</span>
      </footer>
    </div>
  );
}

function BlankFace() {
  return <div className="sr-paper is-blank" />;
}

// A phone scrolls the illustration and paper together. Keep that scroll on the
// turning copy too, so swiping away from a long poem doesn't jump to its beginning.
function SinglePage({
  page,
  children,
  startAt,
  scrolls,
}: {
  page: MagazinePage;
  children: ReactNode;
  startAt: number;
  scrolls: Map<string, number>;
}) {
  const root = useRef<HTMLDivElement>(null);
  const initialScroll = useRef(startAt);
  useLayoutEffect(() => {
    if (!root.current) return;
    root.current.scrollTop = initialScroll.current;
    scrolls.set(page.id, root.current.scrollTop);
  }, [page.id, scrolls]);
  return (
    <div
      ref={root}
      className={`sr-single is-${page.piece!.type}`}
      onScroll={(event) => {
        if (event.target === event.currentTarget)
          scrolls.set(page.id, event.currentTarget.scrollTop);
      }}
    >
      {children}
    </div>
  );
}

/* ---------- Reader ---------- */

// The scene clock is shared by every copy of a page's scenery, so hand-overs between them
// continue at the exact same phase. One per visit to the reader.
export default function SurrealReader({ publication }: { publication: Publication }) {
  const [sceneClock] = useState(createSceneClock);
  return (
    <SceneClockContext.Provider value={sceneClock}>
      <SurrealBook publication={publication} />
    </SceneClockContext.Provider>
  );
}

function SurrealBook({ publication }: { publication: Publication }) {
  useFinishEnterOnMount();
  const { still: reduced } = useStillMode();
  const { pages, index, page, goTo, step, goToPiece, turnPage } = useIssueNav(publication, { animateArrowKeys: true });
  useCurrentSong(page.piece);
  // The cover only uses italic Cormorant. Fetch the faces the pages use as soon as the reader
  // opens; otherwise they load during the first turn and the text swaps font (and rewraps)
  // mid-flip on both copies of the page.
  useEffect(() => {
    for (const face of ['400 1em "Cormorant Garamond"', '600 1em "Cormorant Garamond"', '700 1em "Lato"'])
      document.fonts?.load(face).catch(() => {});
  }, []);
  // Likewise partner logos, so one never pops in on a page as it turns into view.
  useEffect(() => {
    for (const id of new Set(publication.pieces.map((piece) => piece.partner))) {
      const partner = partnerById(id);
      if (!partner) continue;
      new Image().src = partnerLogoUrl(partner);
      if (partner.logoOnDark) new Image().src = partnerLogoUrl(partner, true);
    }
  }, [publication]);
  const spread = useMediaQuery("(min-width: 900px) and (min-height: 521px)");
  const animateTurn = turnPage && !reduced;
  const flipSeconds = spread ? FLIP_SECONDS : 0.42;
  const last = pages.length - 1;

  // `shown` is the page at rest and the URL `index` is the latest page asked for. A flip
  // runs to completion untouched; whatever was asked for meanwhile is simply the newest
  // `index`, so any number of quick requests collapse into one follow-up flip. Replacing a
  // flip mid-turn made the leaf jump, and the faster you paged the worse it got.
  const [view, setView] = useState<{ shown: number; flip: Flip | null; n: number; spread: boolean }>(
    { shown: index, flip: null, n: 0, spread },
  );
  // A leaf cannot keep its geometry when a spread becomes a single page. Finish
  // on the latest request rather than restarting that turn in the other layout.
  if (view.spread !== spread || (!animateTurn && view.flip)) {
    setView({ shown: index, flip: null, n: view.n, spread });
  } else if (!view.flip && view.shown !== index) {
    setView(
      !animateTurn
        ? { shown: index, flip: null, n: view.n, spread }
        : { shown: view.shown, flip: { id: view.n + 1, from: view.shown, to: index }, n: view.n + 1, spread },
    );
  }
  const { shown, flip } = view;
  const stage = useReadingDepth(publication.id, page.piece?.id, !flip && shown === index, spread);

  useLayoutEffect(() => {
    function finishForResize() {
      setView((v) => v.flip ? { ...v, shown: index, flip: null } : v);
    }
    window.addEventListener("resize", finishForResize);
    return () => window.removeEventListener("resize", finishForResize);
  }, [index]);

  const [scrolls] = useState(() => new Map<string, number>());
  const rot = useMotionValue(0);
  const forward = flip ? flip.to > flip.from : true;
  // Layout effect, not useEffect: the new leaf mounts in this commit, and `rot` still holds
  // the last flip's end angle. Resetting after paint showed it backwards for one frame.
  useLayoutEffect(() => {
    if (!flip) return;
    const fwd = flip.to > flip.from;
    const singleBack = !spread && !fwd;
    rot.set(singleBack ? -180 : 0);
    const controls = animate(rot, singleBack ? 0 : fwd ? -180 : 180, {
      duration: flipSeconds,
      ease: [0.45, 0.05, 0.2, 1],
      onComplete: () =>
        setView((v) => (v.flip?.id === flip.id ? { ...v, shown: flip.to, flip: null } : v)),
    });
    return () => controls.stop();
  }, [flip, rot, spread, flipSeconds]);

  const abs = useTransform(rot, (r) => Math.abs(r));
  // Reflected light travels toward the spine as the leaf rises. The shadow
  // falls across the opposite sheet as it lands, even when turning backwards.
  const leafShade = useTransform(abs, (a) => Math.sin((a * Math.PI) / 180) * 0.53);
  const sheen = useTransform(abs, [0,90,180], ["58%","-28%","58%"]);
  const shadowWidth = useTransform(abs, [0,80,100,180], [1,.26,.26,1]);
  const revealShade = useTransform(abs, (a) => (a < 90 ? (1 - a / 90) * 0.55 : 0));
  const coverShade = useTransform(abs, (a) => (a > 90 ? ((a - 90) / 90) * 0.35 : 0));
  const leafLift = useTransform(abs, (a) => Math.sin((a * Math.PI) / 180) * 32);
  const bend = useTransform(abs, (angle) => Math.sin(angle * Math.PI / 180) * (forward ? -1.5 : 1.5));

  const settledIndex = flip ? flip.to : shown;
  const closed = spread && settledIndex === 0;

  const restart = () => goTo(0);
  // `copy` marks faces drawn on the turning leaf rather than the page at rest: "start" for
  // the page seen as the turn begins, "end" for the one seen as it lands. Their scenes hold
  // still at that moment (see DreamScene's frozenAhead).
  type Copy = false | "start" | "end";
  const frozen = (copy: Copy) => (copy === "start" ? 0 : copy === "end" ? flipSeconds * 1000 : undefined);
  const face = (i: number, side: "L" | "R" | "P", copy: Copy = false): ReactNode => {
    const p = pages[i];
    if (!p) return <BlankFace />;
    if (!p.piece) return side === "L" ? null : <CoverFace publication={publication} frozenAhead={frozen(copy)} />;
    // A new page needs its own scene mount: reusing the previous plate also
    // reused its birth time, making the incoming artwork jump ahead on landing.
    if (side === "L") return <PlateFace key={p.id} page={p} index={i} live={!copy && i === index && !flip} frozenAhead={frozen(copy)} />;
    return (
      <TextFace
        key={p.id}
        publication={publication}
        page={p}
        index={i}
        last={i === last}
        // Only the page being turned away carries its scroll onto the turning leaf;
        // an arriving page always opens at the top, on the leaf and once landed.
        startAt={flip && i === flip.from ? scrolls.get(p.id) ?? 0 : 0}
        scrolls={scrolls}
        onRestart={restart}
        live={!copy && i === index && !flip}
      />
    );
  };

  // Static halves and the turning leaf for the current state.
  let left: ReactNode = null;
  let right: ReactNode = null;
  let leaf: { side: "left" | "right" | "single"; front: ReactNode; back: ReactNode } | null = null;
  if (spread) {
    if (!flip) {
      left = face(shown, "L");
      right = face(shown, "R");
    } else if (forward) {
      left = face(flip.from, "L");
      right = face(flip.to, "R");
      leaf = { side: "right", front: face(flip.from, "R", "start"), back: face(flip.to, "L", "end") };
    } else {
      left = face(flip.to, "L");
      right = face(flip.from, "R");
      leaf = { side: "left", front: face(flip.from, "L", "start"), back: face(flip.to, "R", "end") };
    }
  } else {
    const single = (i: number, copy: Copy = false) =>
      pages[i]?.piece ? (
        <SinglePage
          key={pages[i].id}
          page={pages[i]}
          startAt={flip && i === flip.from ? scrolls.get(pages[i].id) ?? 0 : 0}
          scrolls={scrolls}
        >
          <div className="sr-single-plate">{face(i, "L", copy)}</div>
          {face(i, "R", copy)}
        </SinglePage>
      ) : (
        face(i, "R", copy)
      );
    if (!flip) right = single(shown);
    else if (forward) {
      right = single(flip.to);
      leaf = { side: "single", front: single(flip.from, "start"), back: <BlankFace /> };
    } else {
      right = single(flip.from);
      leaf = { side: "single", front: single(flip.to, "end"), back: <BlankFace /> };
    }
  }

  const touch = useRef<{ id: number; x: number; y: number; at: number } | null>(null);
  const skipTouchClick = useRef(false);
  function onClick(event: React.MouseEvent<HTMLDivElement>) {
    if (skipTouchClick.current) { skipTouchClick.current = false; return; }
    if (
      // Element, not HTMLElement: a click on an icon inside a control targets the SVG.
      (event.target instanceof Element && event.target.closest(`${CONTROLS}, .sr-body`)) ||
      window.getSelection()?.toString()
    )
      return;
    // Reading and text selection on a phone never turn the page. Use a swipe,
    // the arrows, or Contents; tapping the front cover still opens the issue.
    if (!spread && pages[index]?.piece) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = (event.clientX - rect.left) / rect.width;
    if (closed) return step(1);
    step(ratio < (spread ? 0.5 : 0.3) ? -1 : 1);
  }

  const piece = page.piece;
  return (
    // The backdrop changes once a turn has landed, so its crossfade never competes with the turn.
    <div className="sr-reader" data-scene={sceneFor(shown)}>
      <DreamScape scene={sceneFor(shown)} paused={flip !== null} instant={!turnPage} />
      <div className="sr-chrome sr-top">
        <Link to="/" className="sr-pill sr-back">
          <span aria-hidden="true">←</span> All issues
        </Link>
        <p className="sr-edition">
          <Link to="/" aria-label="The New Journal, back to the home page">
            The New Journal
          </Link>
        </p>
        <div className="sr-actions reader-actions">
          {import.meta.env.DEV && publication.id === PREVIEW_ID && (
            <Link className="contents-trigger micro-button sr-pill" to="/preview">
              Edit issue
            </Link>
          )}
          <ReadingControls />
          <IssueContents
            pieces={publication.pieces}
            currentIndex={publication.pieces.findIndex((p) => p.id === piece?.id)}
            onSelect={goToPiece}
            onCover={() => goTo(0)}
          />
          <ShareButton key={piece?.id ?? publication.id} publication={publication} piece={piece} />
        </div>
      </div>

      <main ref={stage} className="sr-stage" inert={flip !== null} aria-busy={flip !== null}>
        <motion.div
          className={`sr-book ${spread ? "is-spread" : "is-single"} ${closed ? "is-closed" : ""}`}
          initial={false}
          animate={{ x: closed ? "-25%" : "0%" }}
          transition={{ duration: animateTurn ? flipSeconds : 0, ease: [0.45, 0.05, 0.2, 1] }}
          onClick={onClick}
          onPointerDown={(e) => {
            skipTouchClick.current = false;
            if (!e.isPrimary) { touch.current = null; return; }
            if (e.pointerType === "touch" && !blocksSwipe(e.target as Element, e.pointerType))
              touch.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
          }}
          onPointerUp={(e) => {
            const start = touch.current;
            touch.current = null;
            if (!start || e.pointerId !== start.id || e.pointerType !== "touch") return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            const threshold = Math.min(72, e.currentTarget.getBoundingClientRect().width * 0.18);
            if (Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.5 && e.timeStamp - start.at < 1200) {
              skipTouchClick.current = true;
              step(dx < 0 ? 1 : -1);
            }
          }}
          onPointerCancel={() => { touch.current = null; }}
        >
          {spread && (
            <div className={`sr-half sr-left ${left ? "" : "is-empty"}`}>
              {left}
              {leaf && left && (
                <motion.div
                  className="sr-shade from-right"
                  style={{ opacity: leaf.side === "right" ? coverShade : revealShade, scaleX:shadowWidth, transformOrigin:"right" }}
                />
              )}
            </div>
          )}
          <div className={`sr-half sr-right ${spread ? "" : "is-single"}`}>
            {right}
            {leaf && (
              <motion.div
                className="sr-shade"
                style={{ opacity: leaf.side === "left" ? coverShade : revealShade, scaleX:shadowWidth, transformOrigin:"left" }}
              />
            )}
          </div>
          {spread && <div className="sr-gutter" aria-hidden="true" />}
          {leaf && (
            <motion.div
              key={flip!.id}
              className={`sr-leaf on-${leaf.side}`}
              style={{ rotateY: rot, z: leafLift, skewY: bend }}
              aria-hidden="true"
              inert
            >
              <div className="sr-face sr-face-front">
                {leaf.front}
                <motion.div className="sr-leaf-shade" style={{ opacity: leafShade }}>
                  <motion.i style={{x:sheen}} />
                </motion.div>
              </div>
              <div className="sr-face sr-face-back">
                {leaf.back}
                <motion.div className="sr-leaf-shade is-back" style={{ opacity: leafShade }}>
                  <motion.i style={{x:sheen}} />
                </motion.div>
              </div>
            </motion.div>
          )}
        </motion.div>
      </main>

      <PageRail publication={publication} index={index} step={step} goTo={goTo} />
    </div>
  );
}
