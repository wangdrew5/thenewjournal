import { useEffect, useRef, useState } from "react";
import { useColorMode } from "../../lib/colorMode";
import { useMediaQuery } from "../../lib/useIssueNav";
import { paintLandscape, shore } from "./landscape";
import { makeWater } from "./water";

export function PaperBoat() {
  return (
    <svg viewBox="0 0 240 94" fill="currentColor" aria-hidden="true">
      <path d="M22 33 119 17 216 34 118 77Z" fill="#a83220" />
      <path d="M57 59 120 1 174 59Z" fill="#ffb15a" />
      <path d="M120 1 125 68 177 63Z" fill="#f66a33" />
      <path d="M0 21 201 94H42Z" />
      <path d="M240 21 42 94H201Z" fill="#df4223" />
      <path d="M42 94 120 65 201 94Z" fill="#b92e1b" />
      <path d="M0 21 119 63 240 21 119 66Z" fill="#ffc582" />
    </svg>
  );
}

export default function Lake() {
  const art = useRef<HTMLCanvasElement>(null);
  const lake = useRef<HTMLCanvasElement>(null);
  const mode = useColorMode();
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const [paused, setPaused] = useState(() => {
    try { return localStorage.getItem("tnj:lake:paused") === "yes"; } catch { return false; }
  });
  function toggle() {
    setPaused(!paused);
    try { localStorage.setItem("tnj:lake:paused", paused ? "no" : "yes"); } catch { /* Session only. */ }
  }
  const playback = useRef({ time: 0 });
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    const sky = art.current!, canvas = lake.current!;
    const water = reduced ? undefined : makeWater(canvas);
    setAvailable(Boolean(water));
    function lost() { setAvailable(false); }
    canvas.addEventListener("webglcontextlost", lost);
    const clock = playback.current;
    let previous = 0, frame = 0, inView = false, lastRipple = -1;
    function animate(now: number) {
      if (now - previous >= 32) {
        clock.time += Math.min(64, now - previous) / 1000;
        previous = now;
        water?.draw(clock.time);
      }
      frame = requestAnimationFrame(animate);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (water && !paused && inView && !document.hidden) frame = requestAnimationFrame(animate);
    }
    function ripple(event: PointerEvent) {
      if (!water || paused || (event.type === "pointermove" && (clock.time - lastRipple < 1.1 || event.pointerType !== "mouse"))) return;
      const rect = canvas.getBoundingClientRect();
      water.ripple((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height, clock.time);
      lastRipple = clock.time;
    }
    const resize = new ResizeObserver(() => {
      const { clientWidth: w, clientHeight: h } = sky;
      if (!w || !h) return;
      const ratio = Math.min(devicePixelRatio, 2, 2600 / Math.max(w, h));
      sky.width = Math.round(w * ratio);
      sky.height = Math.round(h * ratio);
      paintLandscape(sky, 1000 * w / h, mode === "light");
      if (!water) return;
      const scale = Math.min(1.5, ratio, 1640 / w);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * (1 - shore / 1000) * scale);
      water.resize(sky, 1000 * w / h);
      water.draw(clock.time);
    });
    const visible = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); });
    resize.observe(sky);
    visible.observe(canvas);
    document.addEventListener("visibilitychange", sync);
    canvas.addEventListener("pointerdown", ripple);
    canvas.addEventListener("pointermove", ripple);
    return () => {
      resize.disconnect();
      visible.disconnect();
      document.removeEventListener("visibilitychange", sync);
      canvas.removeEventListener("pointerdown", ripple);
      canvas.removeEventListener("pointermove", ripple);
      cancelAnimationFrame(frame);
      canvas.removeEventListener("webglcontextlost", lost);
      water?.dispose();
    };
  }, [mode, paused, reduced]);

  return <>
    <div className="lake-art" aria-hidden="true">
      <canvas className="lake-sky" ref={art} />
      <canvas className="lake-water" ref={lake} hidden={!available} />
      <div className="lake-boat" data-drift={available} style={{ animationPlayState: paused ? "paused" : "running" }}><PaperBoat /></div>
      <svg className="lake-grain" width="100%" height="100%">
        <filter id="paper-grain"><feTurbulence type="fractalNoise" baseFrequency=".74" numOctaves="3" stitchTiles="stitch" /></filter>
        <rect width="100%" height="100%" filter="url(#paper-grain)" />
      </svg>
    </div>
    {available && <button type="button" className="lake-pause" aria-label={paused ? "Play animation" : "Pause animation"} onClick={toggle}>
      <svg viewBox="0 0 20 20" width="18" fill="currentColor" aria-hidden="true">
        <path d={paused ? "M5 3 17 10 5 17Z" : "M5 4h3v12H5zm7 0h3v12h-3z"}/>
      </svg>
    </button>}
  </>;
}
