import PageRail from "../pieces/PageRail";
import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { Publication } from "../../data/publications";
import { useIssueNav } from "../../lib/useIssueNav";
import { PREVIEW_ID } from "../../lib/preview";
import { useFinishEnterOnMount } from "../../lib/enterTransition";

import IssueContents from "../pieces/IssueContents";
import ShareButton from "../pieces/ShareButton";
import ReadingControls from "../surreal/ReadingControls";
import ExhibitStage from "./ExhibitStage";
import { exhibitsFor } from "./exhibits";
import "../surreal/surreal.css";
import "./gallery.css";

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
          <ReadingControls />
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
      <PageRail publication={publication} index={index} step={step} goTo={goTo} />
    </div>
  );
}
