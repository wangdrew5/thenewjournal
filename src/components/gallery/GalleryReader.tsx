import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { Publication } from "../../data/publications";
import { useIssueNav } from "../../lib/useIssueNav";
import { PREVIEW_ID } from "../../lib/preview";
import { useFinishEnterOnMount } from "../../lib/enterTransition";
import { setStillMode, useStillMode } from "../../lib/stillMode";
import IssueContents from "../pieces/IssueContents";
import ShareButton from "../pieces/ShareButton";
import IssueSubscription from "../IssueSubscription";
import ReadingControls from "../surreal/ReadingControls";
import ExhibitStage from "./ExhibitStage";
import { exhibitsFor } from "./exhibits";
import "../surreal/surreal.css";
import "./gallery.css";

// Still mode sits in the reading settings, beside text size and paper.
function StillRow() {
  const { still, forced } = useStillMode();
  return (
    <div className="sr-read-row">
      <span>Motion</span>
      <div>
        <button type="button" aria-pressed={!still} disabled={forced} onClick={() => setStillMode(false)}>
          Drift
        </button>
        <button type="button" aria-pressed={still} disabled={forced} onClick={() => setStillMode(true)}>
          Still
        </button>
      </div>
    </div>
  );
}

// The Dream rooms reader: the scenes revolve under the same controls as the Surreal
// edition's book, so both issues are read the same way.
export default function GalleryReader({
  publication,
}: {
  publication: Publication;
}) {
  useFinishEnterOnMount();
  const { index, goTo, step, goToPiece, turnPage } = useIssueNav(publication, { animateArrowKeys: true });
  const stops = useMemo(
    () => [{ publication, variant: 0 }, ...exhibitsFor(publication)],
    [publication],
  );
  const piece = stops[index]?.piece;
  const last = stops.length - 1;
  return (
    <div className="sr-reader dream-reader">
      <main className="gal-stage" aria-label={publication.caption}>
        <ExhibitStage stops={stops} index={index} turnPage={turnPage} onStep={step} onJump={goTo} />
      </main>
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
          <ReadingControls>
            <StillRow />
          </ReadingControls>
          <IssueContents
            pieces={publication.pieces}
            currentIndex={index - 1}
            onSelect={goToPiece}
            onCover={() => goTo(0)}
          />
          <ShareButton
            key={piece?.id ?? publication.id}
            publication={publication}
            piece={piece}
            gallery={(publication.theme ?? "surreal") === "surreal"}
          />
        </div>
      </div>
      <nav className="sr-chrome sr-bottom" aria-label="Pages">
        <button type="button" className="sr-round" aria-label="Previous page" disabled={index === 0} onClick={() => step(-1)}>
          ←
        </button>
        <div className="sr-progress">
          <span className="sr-position" aria-hidden="true">
            {index === 0 ? "Cover" : `${index} / ${last}`}
          </span>
          <span className="sr-stars" aria-hidden="true">
            {stops.length <= 24 &&
              stops.map((stop, i) => (
                <i key={stop.piece?.id ?? "cover"} className={i === index ? "is-on" : i < index ? "is-past" : ""} />
              ))}
          </span>
          <span className="sr-now" aria-live="polite" aria-atomic="true">{piece?.title ?? publication.caption}</span>
        </div>
        {piece && index === last && publication.id !== PREVIEW_ID ? <IssueSubscription /> : (
          <button type="button" className="sr-round" aria-label="Next page" disabled={index === last} onClick={() => step(1)}>
            →
          </button>
        )}
      </nav>
    </div>
  );
}
