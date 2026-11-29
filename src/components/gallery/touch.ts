import * as THREE from "three";

// Things in a room give a little when the visitor's cursor brushes them: a frame swings
// on its nail, a drawer slides open, a lamp sways on its cord. Some keep a trace of it,
// as real things do. A drawer stays ajar and a frame hangs a touch crooked until the room
// is next built. The work itself never moves, and nothing on the wall behind it does.

export interface Give {
  /** Turn about this axis through the pivot, or slide toward the visitor. */
  axis: "x" | "y" | "z" | "slide";
  /** How far a full brush moves it, in radians or units. */
  kick: number;
  /** Where it stops, however hard it is pushed. */
  reach: number;
  /** Natural swing, in cycles a second. Zero for things that only slide or spin. */
  freq: number;
  /** Friction, per second. */
  drag: number;
  /** How readily it stays where it was left, 0 to 1. */
  keep: number;
  /** "across" follows the cursor's sideways motion, "press" always pushes one way. */
  push: "across" | "press";
  /** -1 for things pivoted at the bottom, whose tops should follow the cursor. */
  sign?: 1 | -1;
}

const swing = (freq: number) => 2 * Math.PI * freq;

export const gives = {
  /** A picture on a nail. */
  frame: { axis: "z", kick: 0.05, reach: 0.09, freq: 1.05, drag: 1.1, keep: 0.3, push: "across" },
  /** A note pinned at its top edge. */
  note: { axis: "z", kick: 0.09, reach: 0.16, freq: 1.5, drag: 2.2, keep: 0.35, push: "across" },
  /** A lamp or bulb hanging from the ceiling. */
  pendant: { axis: "z", kick: 0.07, reach: 0.12, freq: 0.42, drag: 0.42, keep: 0, push: "across" },
  /** Lights strung on a line, pushed back and swinging forward again. */
  string: { axis: "x", kick: 0.045, reach: 0.08, freq: 0.55, drag: 0.6, keep: 0, push: "press" },
  /** A curtain stirred at its hem. */
  curtain: { axis: "x", kick: 0.05, reach: 0.09, freq: 0.9, drag: 2.2, keep: 0, push: "press" },
  /** A drawer that slides out an inch and stays there. */
  drawer: { axis: "slide", kick: 0.07, reach: 0.12, freq: 2.6, drag: 15, keep: 0.85, push: "press" },
  /** A locked door, rattled in its frame. */
  door: { axis: "slide", kick: 0.009, reach: 0.016, freq: 8, drag: 9, keep: 0, push: "press" },
  /** A chair turned a little where it stands. */
  chair: { axis: "y", kick: 0.12, reach: 0.3, freq: 2.2, drag: 12, keep: 0.9, push: "across" },
  /** A plant, a flame, or an instrument on a stand, rocking from its base. */
  rock: { axis: "z", kick: 0.05, reach: 0.09, freq: 1.4, drag: 1.6, keep: 0, push: "across", sign: -1 },
  flame: { axis: "z", kick: 0.4, reach: 0.7, freq: 2.4, drag: 4.5, keep: 0, push: "across", sign: -1 },
  /** A boom arm swung about its stand. */
  boom: { axis: "y", kick: 0.08, reach: 0.18, freq: 0.9, drag: 1.8, keep: 0.25, push: "across" },
  /** A brass ring that spins freely and slows to a stop wherever it ends up. */
  spin: { axis: "y", kick: 0.6, reach: Infinity, freq: 0, drag: 1.1, keep: 1, push: "across" },
} satisfies Record<string, Give>;

export class Touchable {
  x = 0;
  v = 0;
  rest = 0;
  readonly holder: THREE.Group;
  readonly give: Give;
  readonly pivot: THREE.Vector3;
  /** A light that hangs from it, relative to the pivot, and the light itself. */
  carry: { offset: THREE.Vector3; light: THREE.Light } | null = null;

  constructor(holder: THREE.Group, give: Give, pivot: THREE.Vector3) {
    this.holder = holder;
    this.give = give;
    this.pivot = pivot;
  }

  get moving() {
    const { kick, freq, drag } = this.give;
    const scale = kick * Math.max(swing(freq), drag);
    return Math.abs(this.v) > scale * 0.004 || Math.abs(this.x - this.rest) > kick * 0.004;
  }

  /** Brush it at this sideways speed, in stage widths a second. */
  push(speed: number, share: number) {
    const g = this.give;
    const dir = g.push === "press" ? 1 : (Math.sign(speed) || 1) * (g.sign ?? 1);
    const strength = Math.min(1, Math.max(0.2, Math.abs(speed) / 1.6));
    const rate = g.freq ? swing(g.freq) : g.drag;
    const top = g.kick * rate * 1.15;
    const next = this.v + dir * strength * g.kick * rate * share;
    // Repeated brushing keeps it moving; it never builds past one firm push.
    if (Math.abs(next) <= top || Math.abs(next) < Math.abs(this.v)) this.v = next;
    else if (Math.abs(this.v) < top) this.v = Math.sign(next) * top;
  }

  step(dt: number) {
    const g = this.give;
    const w = swing(g.freq);
    const n = Math.max(1, Math.ceil(dt * 240)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-w * w * (this.x - this.rest) - g.drag * this.v) * h;
      this.x += this.v * h;
      if (Math.abs(this.x) > g.reach) {
        this.x = Math.sign(this.x) * g.reach;
        this.v *= -0.15;
      }
    }
    if (g.keep) {
      this.rest += (this.x - this.rest) * Math.min(1, g.keep * 5 * dt);
      const most = g.reach * 0.7;
      this.rest = Math.max(g.push === "press" ? 0 : -most, Math.min(most, this.rest));
    }
    if (!this.moving) {
      this.x = this.rest;
      this.v = 0;
    }
    this.apply();
  }

  apply() {
    const { holder, pivot } = this;
    if (this.give.axis === "slide") holder.position.set(pivot.x, pivot.y, pivot.z + this.x);
    else holder.rotation[this.give.axis] = this.x;
    if (this.carry)
      this.carry.light.position
        .copy(this.carry.offset)
        .applyEuler(holder.rotation)
        .add(holder.position);
  }
}
