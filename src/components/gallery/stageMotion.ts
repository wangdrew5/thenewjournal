// Pointer events update a target. One clock moves and paints the stage, even on
// high-polling mice.
//
// While a visitor drags, the hall follows the pointer closely. Every other move (a step,
// a release, a reversal) follows a quintic curve that starts from the
// current speed, so a caught or reversed turn never jerks, and eases to a stop with no
// acceleration left at either end. The camera and wall labels follow the same turn.
type Draw = (position: number) => void;

/** Seconds to move to the neighboring work; shorter distances take proportionally less. */
export const TURN_SECONDS = 0.84;
/** Seconds per room while more steps are already waiting. */
export const HURRIED_TURN_SECONDS = 0.68;

export function createStageMotion() {
  let draw: Draw | undefined;
  let position = 0,
    target = 0,
    velocity = 0,
    frame = 0,
    previousTime = 0;
  let held = false;
  let glide: {
    from: number;
    speed: number;
    to: number;
    start: number;
    seconds: number;
    pace: number;
    /** Speed to leave at, when the hall keeps turning into another room. */
    end: number;
  } | null = null;
  let restedAt = 0;
  const dragSpeed = 2.4;
  let onRest: (() => void) | undefined;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    onRest = undefined;
  }
  function rest() {
    position = target;
    velocity = glide?.end ?? 0;
    glide = null;
    restedAt = performance.now();
    const finished = onRest;
    stop();
    draw?.(position);
    finished?.();
  }
  function tick(time: number) {
    const dt = Math.max(0, Math.min((time - previousTime) / 1000, 1 / 30));
    previousTime = time;
    if (held) {
      // Follow the pointer with a stiff, critically damped spring.
      const rate = 34;
      const delta = position - target;
      const impulse = velocity + rate * delta;
      const decay = Math.exp(-rate * dt);
      const next = target + (delta + impulse * dt) * decay;
      const step = Math.max(-dragSpeed * dt, Math.min(dragSpeed * dt, next - position));
      velocity = dt ? step / dt : 0;
      position += step;
    } else if (glide) {
      const T = glide.seconds;
      const u = Math.min(1, (time - glide.start) / 1000 / T);
      const u2 = u * u,
        u3 = u2 * u,
        u4 = u3 * u,
        u5 = u4 * u;
      // Quintic Hermite: leave `from` at `speed`, reach `to` at `end`, with no
      // acceleration at either end.
      const h0 = 1 - 10 * u3 + 15 * u4 - 6 * u5,
        h1 = u - 6 * u3 + 8 * u4 - 3 * u5,
        h2 = 10 * u3 - 15 * u4 + 6 * u5,
        h3 = -4 * u3 + 7 * u4 - 3 * u5;
      const d0 = -30 * u2 + 60 * u3 - 30 * u4,
        d1 = 1 - 18 * u2 + 32 * u3 - 15 * u4,
        d2 = 30 * u2 - 60 * u3 + 30 * u4,
        d3 = -12 * u2 + 28 * u3 - 15 * u4;
      const { from, speed, to, end } = glide;
      position = from * h0 + speed * T * h1 + to * h2 + end * T * h3;
      velocity = (from * d0 + speed * T * d1 + to * d2 + end * T * d3) / T;
      if (u >= 1) {
        if (!end) return rest();
        // Turning on into another room: keep the same speed through the arrival, with
        // no stalled frame, and let the next glide take over from here. Should none
        // come, this short one settles back on the room just reached.
        // Suspended tabs may miss minutes of frames. Carry at most one frame's travel.
        const overtime = Math.min(dt, (time - glide.start) / 1000 - T);
        position = to + end * overtime;
        velocity = end;
        const arrived = onRest;
        onRest = undefined;
        glide = { from: position, speed: end, to, start: time, seconds: 0.45, pace: NaN, end: 0 };
        draw?.(position);
        frame = requestAnimationFrame(tick);
        arrived?.();
        return;
      }
    }
    if (!glide && Math.abs(position - target) < 0.0008 && Math.abs(velocity) < 0.02)
      return rest();
    draw?.(position);
    frame = requestAnimationFrame(tick);
  }
  return {
    get position() {
      return position;
    },
    move(
      value: number,
      dragging: boolean,
      paint: Draw,
      done?: () => void,
      seconds = TURN_SECONDS,
      onward = false,
    ) {
      draw = paint;
      onRest = done;
      held = dragging;
      if (dragging) {
        glide = null;
      } else if (
        !glide ||
        glide.to !== value ||
        glide.pace !== seconds ||
        (glide.end !== 0) !== onward
      ) {
        const distance = Math.abs(value - position);
        // Speed handed on by a turn that just ended counts only if this one follows
        // straight on from it.
        if (!frame && performance.now() - restedAt > 120) velocity = 0;
        // Carry the current speed in full, and shorten the glide when that speed would
        // otherwise carry it past the room.
        const speed = velocity;
        const toward = speed * Math.sign(value - position);
        // With more rooms to pass, keep going at the pace of an even glide.
        const end =
          onward && distance > 0.05 ? Math.sign(value - position) / seconds : 0;
        glide = {
          from: position,
          speed,
          to: value,
          start: performance.now(),
          seconds: Math.max(
            0.3,
            Math.min(
              seconds * Math.min(1, Math.sqrt(distance)),
              toward > 0 ? (2.2 * distance) / toward : Infinity,
            ),
          ),
          pace: seconds,
          end,
        };
      }
      target = value;
      if (!frame) {
        previousTime = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    snap(value: number, paint: Draw) {
      stop();
      glide = null;
      position = target = value;
      velocity = 0;
      paint(position);
    },
    stop,
  };
}
