// Pointer events update a target. One clock moves and paints the stage, even on
// high-polling mice. Keep the velocity when a turn is caught or reversed.
type Draw = (position: number) => void;
export function createStageMotion() {
  let draw: Draw | undefined;
  let position = 0,
    target = 0,
    velocity = 0,
    frame = 0,
    previousTime = 0;
  let held = false;
  const maxSpeed = 2.4;
  let onRest: (() => void) | undefined;

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    onRest = undefined;
  }
  function tick(time: number) {
    const dt = Math.max(0, Math.min((time - previousTime) / 1000, 1 / 30));
    previousTime = time;
    const rate = held ? 34 : 12;
    const delta = position - target;
    const impulse = velocity + rate * delta;
    const decay = Math.exp(-rate * dt);
    const next = target + (delta + impulse * dt) * decay;
    velocity = Math.max(
      -maxSpeed,
      Math.min(maxSpeed, (velocity - rate * impulse * dt) * decay),
    );
    // Limit travel per frame after a stalled frame or an unusually fast swipe.
    const step = Math.max(
      -maxSpeed * dt,
      Math.min(maxSpeed * dt, next - position),
    );
    if (delta !== 0 && delta * (delta + step) <= 0) {
      position = target;
      velocity = 0;
    } else {
      position += step;
    }
    if (Math.abs(position - target) < 0.0008 && Math.abs(velocity) < 0.02) {
      position = target;
      velocity = 0;
      const done = onRest;
      stop();
      draw?.(position);
      done?.();
      return;
    }
    draw?.(position);
    frame = requestAnimationFrame(tick);
  }
  return {
    get position() {
      return position;
    },
    move(value: number, dragging: boolean, paint: Draw, done?: () => void) {
      draw = paint;
      target = value;
      held = dragging;
      onRest = done;
      if (!frame) {
        previousTime = performance.now();
        frame = requestAnimationFrame(tick);
      }
    },
    snap(value: number, paint: Draw) {
      stop();
      position = target = value;
      velocity = 0;
      paint(position);
    },
    stop,
  };
}
