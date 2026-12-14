import { useEffect, useId, useRef, useState } from "react";
import { setStillMode, useStillMode } from "../../lib/stillMode";
import { READ_SIZES, setReadingPrefs, useReadingPrefs } from "../../lib/readingPrefs";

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

export default function ReadingControls() {
  const prefs = useReadingPrefs();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const last = READ_SIZES.length - 1;
  return (
    <div className="sr-read" ref={root} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        type="button"
        className="contents-trigger micro-button sr-pill sr-read-trigger"
        ref={trigger}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label="Reading settings"
        onClick={() => setOpen((value) => !value)}
      >
        <span aria-hidden="true">
          A<small>a</small>
        </span>
      </button>
      {open && (
        <div className="sr-read-panel" id={panelId} role="group" aria-label="Reading settings">
          <div className="sr-read-row">
            <span>Text size</span>
            <div>
              <button
                type="button"
                aria-label="Smaller text"
                disabled={prefs.size === 0}
                onClick={() => setReadingPrefs({ size: prefs.size - 1 })}
              >
                A<small>−</small>
              </button>
              <button
                type="button"
                aria-label="Larger text"
                disabled={prefs.size === last}
                onClick={() => setReadingPrefs({ size: prefs.size + 1 })}
              >
                A<small>+</small>
              </button>
            </div>
          </div>
          <div className="sr-read-row">
            <span>Paper</span>
            <div>
              <button
                type="button"
                aria-pressed={prefs.tone === "paper"}
                onClick={() => setReadingPrefs({ tone: "paper" })}
              >
                Day
              </button>
              <button
                type="button"
                aria-pressed={prefs.tone === "night"}
                onClick={() => setReadingPrefs({ tone: "night" })}
              >
                Night
              </button>
            </div>
          </div>
          <StillRow />
        </div>
      )}
    </div>
  );
}
