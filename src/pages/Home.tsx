import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useMediaQuery } from "../lib/useIssueNav";
import { useJournal } from "../lib/useJournal";
import CoverTable from "../components/table/CoverTable";
import { matchesPublished } from "../data/publishedIssues";
import { PREVIEW_ID } from "../lib/preview";
import { mission } from "../lib/publicPages";
import { TableSignup } from "../components/EmailSignup";
import IssueIndex from "../components/table/IssueIndex";
import ContinueReading from "../components/ContinueReading";

export default function Home() {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const journal = useJournal();
  // In development the local draft has its own tile, unless it is exactly what is published.
  const publications = journal.publications.filter(
    (p) => p.id !== PREVIEW_ID || !journal.draft || !matchesPublished(journal.draft),
  );
  // Gallery-edition issues live in the Gallery, as individual works; the table holds magazines.
  const magazines = publications.filter((p) => p.theme !== "museum");
  return (
    <main id="journal-main" tabIndex={-1} className="home-page journal-home mx-auto max-w-6xl px-6 pb-24 sm:px-10">
      <motion.header
        className="journal-masthead"
        initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.4 }}
      >
        <div className="masthead-type">
          <h1>The <i>New</i> Journal<span aria-hidden="true">.</span></h1>
          <p className="journal-mission">{mission}</p>
        </div>
        <ContinueReading publications={publications} />
      </motion.header>
      <CoverTable publications={magazines} showEmpty={publications.length === 0} />
      {publications.length > 0 && (
        <nav className="home-issue-index" aria-label="Issue contents">
          {publications.map(publication => (
            <details key={publication.id}>
              <summary>Inside {publication.caption}<span className="contents-fold" aria-hidden="true" /></summary>
              <IssueIndex publication={publication} />
            </details>
          ))}
        </nav>
      )}
      <div className="journal-colophon">
        <Link className="home-gallery-link" to="/gallery/">Visit the gallery <span aria-hidden="true">→</span></Link>
        <TableSignup />
      </div>
      {import.meta.env.DEV && <motion.section className="journal-desk" aria-labelledby="try-heading" initial={{ opacity: reduced ? 1 : 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }}>
        <div className="desk-paper" aria-hidden="true"><span>The New Journal / Your issue</span><i>It starts<br />with a page.</i><div className="desk-lines"><b /><b /><b /><b /></div><span>01</span></div>
        <div className="desk-copy">
          <span className="desk-kicker">The editor’s desk</span>
          <h2 id="try-heading" className="font-display">
            Make something<br /><i>of your own.</i>
          </h2>
          <p>Add writing, artwork, film, and songs, choose an edition, then publish the issue to this site from the editor.</p>
          <Link to="/preview" className="desk-link">Open the editor <span aria-hidden="true">↗</span></Link>
          <small>Drafts save in this browser. Publish writes the issue into the project; Commit and push puts it online.</small>
        </div>
      </motion.section>}
      <small className="site-credit">Special thanks to Ethan Birchenall for helping design the website</small>
    </main>
  );
}
