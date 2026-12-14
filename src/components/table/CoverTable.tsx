import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMediaQuery } from "../../lib/useIssueNav";
import type { Publication } from "../../data/publications";
import {
  finishReturn,
  setReturnTarget,
  startEnter,
  useEnterState,
} from "../../lib/enterTransition";
import { issueName } from "../../lib/issueLabel";
import { readerPath, medium } from "../../lib/publicPages";
import { coverLook, themeNames } from "../../lib/magazine";
// Printed stills from the reader’s Tide Door, Night Whale, and Clock Desert illustrations.
import { coverArt } from "./coverArt";

import IssueArtwork from "../magazine/IssueArtwork";
import "./table.css";
import "./issue-spread.css";

function OpenRow({ label }: { label: string }) {
  return (
    <div className="tc-open">
      <span>{label}</span>
      <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
        <path d="M4 16 16 4M5 4h11v11" />
      </svg>
    </div>
  );
}

// The first visit to the table in a session: copies are set down one after another.
// Coming back from reading, or visiting again, finds them already there.
let arrived = false;

function Cover({ publication, featured }: { publication: Publication; featured: boolean }) {
  if (publication.theme === "museum")
    return (
      <>
        <div className="tc-mast">
          <span>The New Journal</span>
          <span>{publication.issueNumber ?? ""}</span>
        </div>
        <div className="tc-work">
          {publication.coverSrc ? <img src={publication.coverSrc} alt="" /> : <IssueArtwork />}
        </div>
        <div className="tc-title">{publication.caption}</div>
        <p className="tc-sub">The New Journal, {issueName(publication)}</p>
        <OpenRow label="Enter the gallery" />
      </>
    );
  return (
    <>
      <img className="tc-art" src={coverArt(publication)}
        width={640} height={854} alt="" loading={featured ? "eager" : "lazy"} fetchPriority={featured ? "high" : "auto"} />
      <div className="tc-shade" />
      <div className="tc-mast">
        <span>The New Journal</span>
        <span>{issueName(publication, "No.")}</span>
      </div>
      <div className="tc-title">{publication.caption}</div>
      <OpenRow label="Open the magazine" />
    </>
  );
}

function prepareReader() {
  void import("../../pages/PublicationViewer").catch(() => { /* Navigation retries the import. */ });
}

function TableCover({
  publication,
  index,
  lifted,
  onLift,
  covers,
  arriving,
}: {
  publication: Publication;
  index: number;
  lifted: boolean;
  onLift: (id: string | null) => void;
  covers: Map<string, Element>;
  arriving: boolean;
}) {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const navigate = useNavigate();
  const theme = publication.theme ?? "surreal";
  const cover = useRef<HTMLDivElement>(null);
  // Every issue opens at its cover.
  const to = readerPath(publication);

  // The table measures this cover when a reader comes back to it.
  useLayoutEffect(() => {
    if (cover.current) covers.set(publication.id, cover.current);
    return () => {
      covers.delete(publication.id);
    };
  }, [covers, publication.id]);

  function click(event: MouseEvent<HTMLAnchorElement>) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (event.detail === 0 || reduced || !cover.current) return;
    event.preventDefault();
    startEnter(cover.current, coverLook(theme));
    navigate(to);
  }
  return (
    <Link
      to={to}
      className={`tc tc-${coverLook(theme)} ${lifted ? "is-lifted" : ""} ${arriving ? "is-arriving" : ""}`}
      style={{ zIndex: lifted ? 2 : 1 }}
      aria-label={`Open ${publication.caption}, ${issueName(publication)}, ${themeNames[theme]} edition`}
      onClick={click}
      onFocus={prepareReader}
      onPointerDown={prepareReader}
      onPointerEnter={(event: PointerEvent) => {
        if (event.pointerType === "mouse") {
          prepareReader();
          onLift(publication.id);
        }
      }}
      onPointerLeave={(event: PointerEvent) => {
        if (event.pointerType === "mouse") onLift(null);
      }}
    >
      <div className="tc-copy" ref={cover}>
        <Cover publication={publication} featured={index === 0} />
      </div>
    </Link>
  );
}

export default function CoverTable({ publications, showEmpty }: { publications: Publication[]; showEmpty: boolean }) {
  const transition = useEnterState();
  const returning = transition?.kind === "return" ? transition.id : null;

  // The lifted copy: hovered, focused, or coming back from a read.
  const [lifted, setLifted] = useState<string | null>(returning);
  const [covers] = useState(() => new Map<string, Element>());

  // Coming back from an issue: hand the overlay the cover it shrinks onto.
  const returnId = useRef(returning);
  useLayoutEffect(() => {
    const id = returnId.current;
    if (!id) return;
    const cover = covers.get(id);
    if (!cover) return finishReturn();
    const rect = cover.getBoundingClientRect();
    if (rect.top < 90 || rect.bottom > window.innerHeight)
      cover.scrollIntoView({ block: "center", behavior: "instant" });
    setReturnTarget(cover);
  }, [covers]);
  // Once the overlay has gone, set the copy back down on the table.
  useEffect(() => {
    if (returning || !returnId.current) return;
    returnId.current = null;
    const timer = window.setTimeout(() => setLifted(null), 380);
    return () => window.clearTimeout(timer);
  }, [returning]);

  const [arriving] = useState(() => !arrived && !returning);
  useEffect(() => {
    arrived = true;
  }, []);

  return (
    <section id="issues" tabIndex={-1} className="cover-table" aria-labelledby="issues-heading">
      <div className="issues-head">
        <h2 id="issues-heading">All <i>issues</i></h2>
        <Link to="/gallery/">Visit the gallery <span aria-hidden="true">↗</span></Link>
      </div>
      {showEmpty && <p>The first issue is on its way.</p>}
      {publications.map((publication, index) => (
        <article className="issue-spread" key={publication.id}>
          <TableCover
            publication={publication}
            index={index}
            lifted={lifted === publication.id}
            onLift={setLifted}
            covers={covers}
            arriving={arriving && index === 0}
          />
          <div className="issue-index">
            <p>{issueName(publication)} <span aria-hidden="true">/</span> {themeNames[publication.theme ?? "surreal"]} edition</p>
            <h3><Link to={readerPath(publication)}>{publication.caption}</Link></h3>
            <ol>
              {publication.pieces.map(piece => (
                <li key={piece.id}>
                  <Link to={readerPath(publication, piece)}>
                    <span>{medium[piece.type]}</span>
                    <strong>{piece.title}</strong>
                    <span aria-hidden="true">↗</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </article>
      ))}
    </section>
  );
}
