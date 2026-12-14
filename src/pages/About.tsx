import { useStillMode } from "../lib/stillMode";
import { motion } from "framer-motion";

export default function About() {
  const { still } = useStillMode();
  return (
    <main id="journal-main" tabIndex={-1} className="mx-auto max-w-3xl px-6 pt-36 pb-24 sm:px-10">
      <motion.div
        className="paper-sheet"
        initial={still ? false : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: .36, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1>
          About
        </h1>
        <p>
          The New Journal is an online publication by and for incarcerated
          youth and adults.
        </p>
      </motion.div>
    </main>
  );
}
