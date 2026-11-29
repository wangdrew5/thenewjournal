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
  turnPage: boolean;
  goTo: (index: number) => void;
  step: (dir: -1 | 1) => void;
  children: ReactNode;
  catalog?: boolean;
};

export function GalleryWalk({
  stops,
  index,
  turnPage,
  goTo,
  step,
  children,
  catalog = false,
}: Props) {
  const { publication, piece, threshold } = stops[index];
  const last = stops.length - 1;
  const works = stops.filter((s) => s.piece);
  const divided = stops.some((s) => s.threshold);
  // Past a dozen stops the ticks no longer fit; an issue-divided walk keeps one mark per issue.
  const compact = stops.length > 12;
  let issueAt = 0;
  for (let n = 0; n <= index; n++) if (stops[n].threshold) issueAt = n;
  const where = piece
    ? pad(works.indexOf(stops[index]) + 1) + " / " + pad(works.length) + " · " + piece.title
    : threshold
      ? issueName(publication) + " · " + publication.caption
      : "Entrance";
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
              catalog={catalog}
              gallery={publication.theme !== "museum"}
            />
          )}
        </div>
      </header>
      <main className="gal-stage" aria-label="Gallery walk">
        <ExhibitStage stops={stops} index={index} turnPage={turnPage} onStep={step} onJump={goTo} />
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
            {where}
          </span>
          {(!compact || divided) && (
            <div className="gal-ticks">
              {stops.map((s, n) =>
                s.threshold ? (
                  <button
                    key={n}
                    className="gal-tick-issue"
                    aria-label={issueName(s.publication) + ", " + s.publication.caption}
                    aria-current={index === n ? "step" : undefined}
                    data-within={n === issueAt && index !== n ? "" : undefined}
                    onClick={() => goTo(n)}
                  >
                    {s.publication.issueNumber ?? "•"}
                  </button>
                ) : compact && s.piece ? null : (
                  <button
                    key={n}
                    aria-label={s.piece?.title ?? "Entrance"}
                    aria-current={index === n ? "step" : undefined}
                    onClick={() => goTo(n)}
                  />
                ),
              )}
            </div>
          )}
        </div>
        {index === last && catalog ? (
          <button
            type="button"
            className="gal-step"
            aria-label="Back to the entrance"
            onClick={() => goTo(0)}
          >
            <span className="gal-step-label">Entrance</span>
            <span aria-hidden="true">↻</span>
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
  const { index, goTo, step, goToPiece, turnPage } = useIssueNav(publication, { animateArrowKeys: true });
  const stops = useMemo(
    () => [{ publication, variant: 0 }, ...exhibitsFor(publication)],
    [publication],
  );
  return (
    <GalleryWalk stops={stops} index={index} turnPage={turnPage} goTo={goTo} step={step}>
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
