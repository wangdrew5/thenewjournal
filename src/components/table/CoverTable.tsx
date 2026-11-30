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
import { readerPath } from "../../lib/publicPages";
import { coverLook, themeNames } from "../../lib/magazine";
// Printed stills from the reader’s Tide Door, Night Whale, and Clock Desert illustrations.
import { coverArt } from "./coverArt";
import clockDesert from "../../assets/table/clock-desert.webp";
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
        <h2 className="tc-title">{publication.caption}</h2>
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
      <h2 className="tc-title">{publication.caption}</h2>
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
  // A Dream rooms issue opens at its cover, the entrance to its scenes; a magazine opens
  // at its first work.
  const to = theme === "dream" ? readerPath(publication) : readerPath(publication, publication.pieces[0]);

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

// A cup of coffee seen from above, left at the edge of the spread.
function Mug() {
  return (
    <svg className="table-mug" viewBox="0 0 220 180" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="mug-rim" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#fbf8f2" />
          <stop offset="1" stopColor="#ddd5c8" />
        </radialGradient>
        <radialGradient id="mug-coffee" cx="40%" cy="38%" r="65%">
          <stop offset="0" stopColor="#6b4022" />
          <stop offset="0.7" stopColor="#3d2312" />
          <stop offset="1" stopColor="#2a170b" />
        </radialGradient>
      </defs>
      <path d="M150 74c34-6 52 6 52 22s-18 28-52 22" fill="none" stroke="#e8e1d6" strokeWidth="16" strokeLinecap="round" />
      <circle cx="90" cy="90" r="78" fill="url(#mug-rim)" />
      <circle cx="90" cy="90" r="64" fill="url(#mug-coffee)" />
      <ellipse cx="70" cy="66" rx="22" ry="9" fill="#fff" opacity="0.16" transform="rotate(-30 70 66)" />
      <circle cx="90" cy="90" r="64" fill="none" stroke="#c9a27a" strokeOpacity="0.35" strokeWidth="2" />
    </svg>
  );
}

// Things that stand for what is inside the issues: writing, art, and songs.
function Polaroid() {
  return (
    <Link to="/gallery/" className="table-polaroid" aria-label="Visit the gallery">
      <img src={clockDesert} className="table-polaroid-art" width={360} height={360} alt="" />
      <span>Gallery <i aria-hidden="true">↗</i></span>
    </Link>
  );
}

function Cassette() {
  return (
    <svg className="table-cassette" viewBox="0 0 200 128" aria-hidden="true" focusable="false">
      <rect x="1" y="1" width="198" height="126" rx="8" fill="#26231f" />
      <rect x="14" y="12" width="172" height="74" rx="4" fill="#efe3c8" />
      <rect x="14" y="12" width="172" height="16" rx="4" fill="#c4553a" />
      <path d="M26 44h148" stroke="#b8a888" strokeWidth="1" />
      <text x="28" y="40" fontFamily="'Cormorant Garamond', Georgia, serif" fontStyle="italic" fontSize="13" fill="#3b2a1c">songs, side A</text>
      <rect x="50" y="50" width="100" height="30" rx="15" fill="#1a1815" />
      <circle cx="66" cy="65" r="11" fill="#efe3c8" />
      <circle cx="134" cy="65" r="11" fill="#efe3c8" />
      <circle cx="66" cy="65" r="5" fill="#1a1815" />
      <circle cx="134" cy="65" r="5" fill="#1a1815" />
      <path d="M44 126l10-26h92l10 26" fill="#34302a" />
      <circle cx="74" cy="114" r="4" fill="#1a1815" />
      <circle cx="126" cy="114" r="4" fill="#1a1815" />
    </svg>
  );
}

function Pencil() {
  return (
    <svg className="table-pencil" viewBox="0 0 300 16" aria-hidden="true" focusable="false">
      <path d="M0 8 22 2h232v12H22Z" fill="#d8b47a" />
      <path d="M0 8l22-6v12Z" fill="#e9cfa4" />
      <path d="M0 8l7-2v4Z" fill="#2b2622" />
      <path d="M22 2h232v4H22Z" fill="#e6be6e" />
      <path d="M22 10h232v4H22Z" fill="#b58a3f" />
      <path d="M254 1h22v14h-22Z" fill="#b9b4a8" />
      <path d="M276 1h22a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-22Z" fill="#d98d84" />
    </svg>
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
    if (rect.top < 0 || rect.bottom > window.innerHeight)
      cover.scrollIntoView({ block: "nearest", behavior: "instant" });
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

  if (!publications.length && !showEmpty) return null;
  return (
    <section className="cover-table" aria-label="Issues">
      <div className="table-spread">
        <Polaroid />
        <Mug />
        <Cassette />
        <Pencil />
        {publications.length ? (
          <div className="table-covers">
            {publications.map((publication, index) => (
              <TableCover
                key={publication.id}
                publication={publication}
                index={index}
                lifted={lifted === publication.id}
                onLift={setLifted}
                covers={covers}
                arriving={arriving && index === 0}
              />
            ))}
          </div>
        ) : <p className="table-note">The first issue is on its way.</p>}
      </div>
    </section>
  );
}
