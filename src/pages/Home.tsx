import { useEffect, useSyncExternalStore } from "react";
import { Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { useMediaQuery } from "../lib/useIssueNav";
import { useJournal } from "../lib/useJournal";
import CoverTable from "../components/table/CoverTable";
import { EmailSignup } from "../components/EmailSignup";
import { readerPath, mission } from "../lib/publicPages";
import { READING_KEY, readingPosition } from "../lib/readingPosition";
import { issueName } from "../lib/issueLabel";
import Lake from "../components/lake/Lake";
import "./home.css";

function listen(notify: () => void) {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
}
function bookmark() {
  try { return localStorage.getItem(READING_KEY); } catch { return null; }
}

function Arrow() {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M2 12h19m-7-7 7 7-7 7" />
  </svg>;
}

export default function Home() {
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const journal = useJournal();
  // In development the editor's draft is among these, in place of the issue it edits.
  const publications = journal.publications;
  // Gallery-edition issues live in the Gallery, as individual works; the table holds magazines.
  const magazines = publications.filter((p) => p.theme !== "museum");
  const latest = magazines[0];
  const { hash, key } = useLocation();
  useEffect(() => {
    if (hash === "#issues") {
      const frame = requestAnimationFrame(() => {
        const section = document.getElementById("issues");
        section?.scrollIntoView();
        section?.focus({ preventScroll: true });
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [hash, key]);
  const saved = readingPosition(useSyncExternalStore(listen, bookmark, () => null), publications);
  return (
    <main id="journal-main" tabIndex={-1} className="front-page">
      <section className="lake" aria-label="The New Journal">
        <Lake />
        <motion.header className="lake-title"
          initial={reduced ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }} transition={{ duration: .48, ease: "easeOut" }}>
          <h1>The <i>New</i> Journal<span aria-hidden="true">.</span></h1>
          <p>{mission}</p>
        </motion.header>
        <div className="lake-actions">
          {saved && <p className="saved-piece">{saved.page.piece?.title}</p>}
          <Link className="lake-open" state={saved ? { resumeReading: true } : null} to={saved?.to ?? (latest ? readerPath(latest) : "/gallery/")}>
            {saved ? "Continue reading" : latest ? "Read " + issueName(latest) : "Explore the gallery"}
            <Arrow />
          </Link>
        </div>
        <Link className="lake-down" to="/#issues"><Arrow /> All issues</Link>
      </section>
      <div className="front-inner">
        <CoverTable publications={magazines} showEmpty={publications.length === 0} />
        <section className="front-letter">
          <h2>Get new issues <i>by email.</i></h2>
          <EmailSignup />
        </section>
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
      </div>
    </main>
  );
}
