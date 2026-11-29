const BASE = (25 * Math.PI) / 180;
const WIDEST = (41 * Math.PI) / 180;

/** Half the vertical field of view, in radians, for a stage of this aspect ratio. */
export function halfFov(aspect: number) {
  if (!(aspect > 0)) return BASE;
  return Math.min(BASE, Math.atan(Math.tan(WIDEST) / aspect));
}

// Use a polygonal hall. A wall fills the view when facing it, with its two
// corner posts just outside the frame. Narrow stages can use a gentler corner.
export function hallView(width: number, height: number) {
  const aspect = width / height;
  const halfVertical = halfFov(aspect);
  const halfHorizontal = Math.atan(aspect * Math.tan(halfVertical));
  const cornerMargin = Math.atan(1.1 * Math.tan(halfHorizontal));
  const sides = Math.max(4, Math.min(10, Math.floor(Math.PI / cornerMargin)));
  const wallAngle = 2 * Math.PI / sides;
  return {
    wallAngle,
    verticalFov: 2 * halfVertical,
    perspective: height / (2 * Math.tan(halfVertical)),
    visibleRange: 0.5 + halfHorizontal / wallAngle,
  };
}
