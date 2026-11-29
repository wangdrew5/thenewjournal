import { Link } from "react-router-dom";
import type { Publication } from "../../data/publications";
import { medium, readerPath } from "../../lib/publicPages";

export default function IssueIndex({ publication }: { publication: Publication }) {
  return (
    <ol className="issue-index-list">
      {publication.pieces.map((piece, i) => (
        <li key={piece.id}>
          <Link to={readerPath(publication, piece)}>
            <span className="index-folio" aria-hidden="true">{String(i + 1).padStart(2, "0")}</span>
            <span className="index-work"><strong>{piece.title}</strong><span>{piece.author}</span></span>
            <span className="index-medium">{medium[piece.type]}
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2 8h11m-5-5 5 5-5 5" /></svg>
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
