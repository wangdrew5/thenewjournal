import type { Publication } from "../../data/publications";
import { medium } from "../../lib/publicPages";

type Props = {
  publication: Publication;
  index: number;
  step: (offset: number, turn?: boolean) => void;
  goTo: (page: number, turn?: boolean) => void;
};

function Arrow({ back = false }) {
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path transform={back ? "rotate(180 12 12)" : undefined} d="M4 12h15m-6-6 6 6-6 6"/>
  </svg>;
}

// The dots double as a small index. Longer editions use the full contents
// instead of shrinking the targets or pushing either arrow offscreen.
export default function PageRail({publication, index, step, goTo}: Props) {
  const last = publication.pieces.length;
  const current = publication.pieces[index-1];
  return <nav className="sr-chrome sr-bottom" aria-label="Pages">
    <button type="button" className="sr-round" aria-label="Previous page" disabled={index === 0}
      onClick={event => step(-1, event.detail !== 0)}><Arrow back/></button>
    <div className="sr-progress">
      <span className="sr-position" aria-hidden="true">
        {index === 0 ? "Cover" : `${index} / ${last}`}
      </span>
      {last <= 9 && <div className="page-rail">
        {[undefined,...publication.pieces].map((work, n) => {
          const label = work ? medium[work.type] + " · " + work.title : "Front cover";
          return <button type="button" key={work?.id ?? "cover"} aria-label={label}
            aria-current={n===index ? "page" : undefined}
            className={n<index ? "was-read" : ""}
            onClick={e => { if (index !== n) goTo(n, e.detail !== 0 && Math.abs(n-index)===1); }}>
            <i aria-hidden="true"/>
            <span aria-hidden="true">{label}</span>
          </button>;
        })}
      </div>}
      <span className="sr-now" aria-live="polite" aria-atomic="true">
        <span key={current?.id ?? "cover"}>{current?.title ?? publication.caption}</span>
      </span>
    </div>
    <button type="button" className="sr-round" aria-label="Next page" disabled={index === last}
      onClick={event => step(1, event.detail !== 0)}><Arrow/></button>
  </nav>;
}
