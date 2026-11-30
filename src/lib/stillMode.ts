import { useSyncExternalStore } from "react";

// Still mode for the revolving stage: scenes switch at once and nothing drifts. A visitor
// can choose it, and a device that asks for reduced motion always gets it. The choice is
// kept in this browser.
const KEY = "tnj-gallery-still";
const motionQuery = "(prefers-reduced-motion: reduce)";
const listeners = new Set<() => void>();

function readChoice() {
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}
let chosen = typeof window === "undefined" ? false : readChoice();

export function setStillMode(enabled: boolean) {
  chosen = enabled;
  try {
    window.localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    /* The choice lasts for this visit. */
  }
  listeners.forEach((listener) => listener());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  const query = window.matchMedia(motionQuery);
  query.addEventListener("change", notify);
  return () => {
    listeners.delete(notify);
    query.removeEventListener("change", notify);
  };
}

/** `still`: whether the stage holds still. `forced`: the device asks for reduced motion. */
export function useStillMode() {
  const forced = useSyncExternalStore(subscribe, () => window.matchMedia(motionQuery).matches, () => true);
  const picked = useSyncExternalStore(subscribe, () => chosen, () => false);
  return { still: forced || picked, forced };
}
