import { useEffect, useSyncExternalStore } from "react";
import type { IssueTheme } from "../data/publications";

// Opening an issue: the book's cover grows to fill the screen in the issue's
// own palette, then hands off to the reader. Leaving an issue runs it in
// reverse: the screen shrinks back onto the book, which then slides back into
// the shelf. The overlay lives outside the routes so it survives route changes.
export interface Rect {
  art?: string;
  top: number;
  left: number;
  width: number;
  height: number;
}
export interface EnterState {
  sequence: number;
  kind: "enter";
  rect: Rect;
  theme: IssueTheme;
  /** The cover has filled the screen / the reader has mounted behind it. */
  grown: boolean;
  ready: boolean;
}
export interface ReturnState {
  sequence: number;
  kind: "return";
  art: string;
  id: string;
  theme: IssueTheme;
  /** The book cover to shrink onto, once the shelf has measured it. */
  target: Rect | null;
}
type State = EnterState | ReturnState | null;

let state: State = null;
const listeners = new Set<() => void>();
let token = 0;
function emit(next: State) {
  state = next;
  listeners.forEach((listener) => listener());
}
function measure(element: Element): Rect {
  const { top, left, width, height } = element.getBoundingClientRect();
  const art = element.querySelector<HTMLImageElement>(".tc-art")?.currentSrc;
  return { top, left, width, height, art };
}
// Clears the overlay if nothing else does (e.g. a bad link or a missing book).
function begin(next: EnterState | ReturnState) {
  emit(next);
  window.setTimeout(() => finishTransition(next.sequence), 2600);
}

export function startEnter(element: Element, theme: IssueTheme) {
  begin({ sequence: ++token, kind: "enter", rect: measure(element), theme, grown: false, ready: false });
}
export function finishTransition(sequence: number) {
  if (state?.sequence === sequence) emit(null);
}
export function markGrown(sequence: number) {
  if (state?.sequence !== sequence || state.kind !== "enter") return;
  if (state.ready) emit(null);
  else state = { ...state, grown: true };
}
function markReady() {
  if (state?.kind !== "enter") return;
  if (state.grown) emit(null);
  else state = { ...state, ready: true };
}

export function startReturn(id: string, theme: IssueTheme, art: string) {
  begin({ sequence: ++token, kind: "return", id, theme, art, target: null });
}
export function setReturnTarget(element: Element) {
  if (state?.kind === "return" && !state.target)
    emit({ ...state, target: measure(element) });
}
export function finishReturn() {
  if (state?.kind === "return") emit(null);
}

export function useEnterState() {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => state,
    () => null,
  );
}
export function useFinishEnterOnMount() {
  useEffect(() => {
    markReady();
  }, []);
}
