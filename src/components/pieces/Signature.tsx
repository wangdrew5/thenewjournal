import { useEffect, useState } from "react";

// Signature files differ in how much empty margin surrounds the strokes, so the same box
// made some look larger than others. The drawing is measured once (rendered off screen to a
// canvas, never inserted into the page) and cropped to its strokes, so every signature's
// ink stands the same height: that of the first signature published.
const INK_HEIGHT = 40;
const MAX_WIDTH = 200;

interface Ink {
  /** The strokes' bounds, as fractions of the whole image. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** The whole image's width over its height. */
  aspect: number;
}

const measured = new Map<string, Ink | null>();

async function measure(src: string): Promise<Ink | null> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const aspect = img.naturalWidth && img.naturalHeight ? img.naturalWidth / img.naturalHeight : 2;
  const w = 600,
    h = Math.max(1, Math.round(w / aspect));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(img, 0, 0, w, h);
  const pixels = context.getImageData(0, 0, w, h).data;
  let top = h,
    bottom = -1,
    left = w,
    right = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (pixels[(y * w + x) * 4 + 3] > 24) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
        if (x < left) left = x;
        if (x > right) right = x;
      }
  if (bottom < 0) return null;
  return { left: left / w, top: top / h, width: (right - left + 1) / w, height: (bottom - top + 1) / h, aspect };
}

export default function Signature({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [ink, setInk] = useState(() => measured.get(src));
  useEffect(() => {
    if (measured.has(src)) return;
    let live = true;
    measure(src)
      .catch(() => null)
      .then((result) => {
        measured.set(src, result);
        if (live) setInk(result);
      });
    return () => {
      live = false;
    };
  }, [src]);
  // Until it is measured (or if it can't be), it shows as before, whole.
  if (!ink) return <img className={className} src={src} alt={alt} />;
  let inkHeight = INK_HEIGHT;
  const inkAspect = (ink.width * ink.aspect) / ink.height;
  if (inkHeight * inkAspect > MAX_WIDTH) inkHeight = MAX_WIDTH / inkAspect;
  const fullHeight = inkHeight / ink.height;
  const fullWidth = fullHeight * ink.aspect;
  return (
    <span
      className={className + " is-cropped"}
      role="img"
      aria-label={alt}
      style={{
        position: "relative",
        display: "block",
        overflow: "hidden",
        width: fullWidth * ink.width,
        height: inkHeight,
        maxWidth: "none",
      }}
    >
      <img
        src={src}
        alt=""
        style={{
          position: "absolute",
          left: -fullWidth * ink.left,
          top: -fullHeight * ink.top,
          width: fullWidth,
          height: fullHeight,
          maxWidth: "none",
        }}
      />
    </span>
  );
}
