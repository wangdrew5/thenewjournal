import { useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Publication } from "../../data/publications";
import { issueName } from "../../lib/issueLabel";
import { useIssueNav, pad } from "../../lib/useIssueNav";
import { PREVIEW_ID } from "../../lib/preview";
import { readerPath } from "../../lib/publicPages";
import { useFinishEnterOnMount } from "../../lib/enterTransition";
import IssueContents from "../pieces/IssueContents";
import ShareButton from "../pieces/ShareButton";
import IssueSubscription from "../IssueSubscription";
import ExhibitStage from "./ExhibitStage";
import { exhibitsFor, type Exhibit } from "./exhibits";
import "./gallery.css";

type Props = {
  stops: Exhibit[];
  index: number;
  goTo: (index: number) => void;
  step: (dir: -1 | 1) => void;
  children: ReactNode;
  catalog?: boolean;
};

export function GalleryWalk({
  stops,
  index,
  goTo,
  step,
  children,
  catalog = false,
}: Props) {
  const { publication, piece } = stops[index];
  const last = stops.length - 1;
  return (
    <div className="gal-reader">
      <header className="gal-top">
        <Link to="/" className="gal-back">
          <span aria-hidden="true">←</span> All issues
        </Link>
        <p className="gal-title">
          {catalog ? "The New Journal Gallery" : publication.caption}
        </p>
        <div className="gal-actions reader-actions">
          {catalog && piece && (
            <Link className="gal-source" to={readerPath(publication, piece)}>
              Open in {issueName(publication)}
            </Link>
          )}
          {children}
          {(!catalog || piece) && (
            <ShareButton
              key={piece?.id ?? publication.id}
              publication={publication}
              piece={piece}
              gallery={publication.theme !== "museum"}
            />
          )}
        </div>
      </header>
      <main className="gal-stage" aria-label="Gallery walk">
        <ExhibitStage stops={stops} index={index} onStep={step} />
      </main>
      <nav className="gal-bottom" aria-label="Exhibition">
        <button
          className="gal-step"
          type="button"
          aria-label="Previous work"
          disabled={!index}
          onClick={() => step(-1)}
        >
          <span aria-hidden="true">←</span>
          <span className="gal-step-label">Previous</span>
        </button>
        <div className="gal-index">
          <span className="gal-count" aria-live="polite" aria-atomic="true">
            {index
              ? pad(index) + " / " + pad(last) + " · " + piece?.title
              : "Entrance"}
          </span>
          {stops.length <= 12 && (
            <div className="gal-ticks">
              {stops.map((s, n) => (
                <button
                  key={n}
                  aria-label={s.piece?.title ?? "Entrance"}
                  aria-current={index === n ? "step" : undefined}
                  onClick={() => goTo(n)}
                />
              ))}
            </div>
          )}
        </div>
        {index === last && catalog ? (
          <button type="button" className="gal-step" onClick={() => goTo(0)}>
            Entrance <span aria-hidden="true">↻</span>
          </button>
        ) : index === last && piece && publication.id !== PREVIEW_ID ? (
          <IssueSubscription />
        ) : (
          <button
            className="gal-step"
            type="button"
            aria-label="Next work"
            disabled={index === last}
            onClick={() => step(1)}
          >
            <span className="gal-step-label">Next</span>
            <span aria-hidden="true">→</span>
          </button>
        )}
      </nav>
    </div>
  );
}

export default function GalleryReader({
  publication,
}: {
  publication: Publication;
}) {
  useFinishEnterOnMount();
  const { index, goTo, step, goToPiece } = useIssueNav(publication);
  const stops = useMemo(
    () => [{ publication, variant: 0 }, ...exhibitsFor(publication)],
    [publication],
  );
  return (
    <GalleryWalk stops={stops} index={index} goTo={goTo} step={step}>
      {import.meta.env.DEV && publication.id === PREVIEW_ID && (
        <Link className="micro-button" to="/preview">
          Edit issue
        </Link>
      )}
      <IssueContents
        pieces={publication.pieces}
        currentIndex={index - 1}
        onSelect={goToPiece}
        onCover={() => goTo(0)}
      />
    </GalleryWalk>
  );
}
