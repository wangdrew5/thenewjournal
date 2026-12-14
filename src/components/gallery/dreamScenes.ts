import * as THREE from "three";
import type { Room } from "./exhibits";
import { gives, type Give, type Touchable } from "./touch";

// The Dream rooms: calm, surreal places, one for each kind of work. Each sits in the same
// polygonal hall as its neighbours (the back wall 6.18 in front of the visitor, the floor
// at -2.05), so the corner columns still join, but it opens onto its own sky. The work's
// text and media float over the middle, so a scene keeps its detail to the sides, the
// floor ahead, and the sky above. Things that drift do so slowly, and stand still in
// Still mode.
//
//   entrance: a door standing in a tide at blue hour, with stairs climbing into the sky
//   poem:     a library on a sea of night cloud, its books drifting overhead like birds
//   art:      a gallery standing in still water at dusk, empty frames afloat; a second
//             work of art hangs instead in a roofless hall under the night sky
//   film:     an open-air theatre in the dunes under the moon, lanterns rising
//   song:     a moonlit lake of lily pads, a gramophone flower and fireflies
//
// The light is that of late evening and night: calm, but never bright or sweet, since
// the work shown here is often about hard things. A second work of the same kind in one
// issue gets a different sky (or, for art, a different scene), so no two works in an
// issue share a background.

type Shape = (
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  rx?: number,
  ry?: number,
  rz?: number,
  order?: THREE.EulerOrder,
) => void;
type Color = THREE.ColorRepresentation;

/** A slow, endless movement for something floating. Distances in units, times in seconds. */
export interface Drift {
  /** Up and down. */
  bob?: number;
  /** Side to side. */
  sway?: number;
  /** Rocking about the vertical, in radians. */
  turn?: number;
  /** Leaning side to side, in radians. */
  tilt?: number;
  /** Turning steadily about the vertical, in radians a second. */
  spin?: number;
  /**
   * Rising (or, below zero, falling) steadily, in units a second, through `span` units above
   * the pivot and round again. The loop's ends should be out of sight.
   */
  rise?: number;
  span?: number;
  period: number;
  phase?: number;
}

export interface Kit {
  shape: Shape;
  /** Ground and sky, which end at the shared corner between two scenes. */
  surface: Shape;
  paint: (color: string, map?: THREE.Texture) => THREE.MeshStandardMaterial;
  glow: (color: string, strength?: number) => THREE.MeshStandardMaterial;
  basic: (
    color: string,
    options?: { map?: THREE.Texture; inside?: boolean; light?: number },
  ) => THREE.MeshBasicMaterial;
  /** Surfaces too large or too flat to throw a useful shadow. */
  flat: (...mats: THREE.Material[]) => void;
  /**
   * Shapes drawn in `parts` belong to one thing that gives when the cursor brushes it,
   * moving about `pivot`. `area` is an invisible box that catches the cursor for it.
   */
  touch: (
    give: Give,
    pivot: [number, number, number],
    parts: () => void,
    area?: [number, number, number, number, number, number],
  ) => Touchable;
  /** Shapes drawn in `parts` float about `pivot` as one thing. They cast no shadow. */
  drift: (pivot: [number, number, number], parts: () => void, motion: Drift) => void;
  /** A texture that slides slowly across its surface (water, stars), in repeats a second. */
  flow: (texture: THREE.Texture, u: number, v?: number) => void;
  /** A light that slowly brightens and dims by `amount` (0 to 1) every `period` seconds. */
  pulse: (material: THREE.Material, amount: number, period: number) => void;
  tex: DreamTextures;
  geo: Record<"box" | "round" | "sphere" | "patch" | "cone", THREE.BufferGeometry>;
  mats: Record<
    "wood" | "brass" | "iron" | "stone" | "shade" | "floorLine",
    THREE.Material
  > & { timber: THREE.Texture };
  dims: {
    floor: number;
    ceiling: number;
    back: number;
    edge: number;
    narrow: boolean;
    shellWidth: number;
    cornerX: number;
    /** Half the height the visitor can see at this depth (z, negative ahead). */
    view: (z: number) => number;
  };
  lights: (o: {
    lamp?: [Color, number, [number, number, number]?];
    key?: [Color, number];
    hemi?: [Color, Color, number];
  }) => void;
}

// ---------------------------------------------------------------- textures

function canvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!] as const;
}
function random(seed: number) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function done(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
type Stops = [number, string][];

export function createDreamTextures() {
  const made = new Map<string, THREE.Texture>();
  function once(key: string, make: () => THREE.Texture) {
    if (!made.has(key)) made.set(key, make());
    return made.get(key)!;
  }
  const tex = {
    /**
     * A sky for the inside of a sphere: the zenith at the top of the image, the horizon
     * halfway down, and below it the haze where the ground meets the sky.
     */
    sky: (stops: Stops, haze: string, stars = 0) =>
      once(`sky${JSON.stringify(stops)}${haze}${stars}`, () => {
        // The upper part of the dome is rarely visible. Keep the horizon
        // detailed, with a second row of ridges beneath it to soften the seam.
        const [c, ctx] = canvas(2048, 1024);
        ctx.scale(2, 2);
        const g = ctx.createLinearGradient(0, 0, 0, 256);
        for (const [at, color] of stops) g.addColorStop(at, color);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 1024, 256);
        ctx.fillStyle = haze;
        ctx.fillRect(0, 256, 1024, 256);
        const r = random(29);
        const veil = ctx.createLinearGradient(0, 180, 0, 274);
        veil.addColorStop(0, "#06123800");
        veil.addColorStop(.78, "#0912314a");
        veil.addColorStop(1, "#16244a00");
        ctx.fillStyle = veil;
        ctx.fillRect(0, 180, 1024, 94);
        for (let j = 0; j < 6; j++) {
          const x = r()*910, y = 190+r()*36;
          ctx.strokeStyle = "#ffdda952";
          ctx.fillStyle = "#ffe6c5";
          ctx.lineWidth = .22;
          ctx.beginPath();
          for (let i = 0; i < 7; i++) {
            const a = x+i*9, b = y+r()*19;
            ctx.lineTo(a,b);
            ctx.fillRect(a-.45,b-.45,.9,.9);
          }
          ctx.stroke();
        }
        for (let j = 0; j < 3; j++) {
          ctx.fillStyle = ["#38315842","#19233e5e","#131c3682"][j];
          ctx.beginPath();
          ctx.moveTo(0,296);
          for (let x = 0; x <= 1024; x+=4) {
            const phase = Math.PI*x/512;
            const y = 254+j*4+Math.sin(phase*16+j)*5+Math.sin(phase*31)*2;
            ctx.lineTo(x,y+(x===0 || x===1024 ? 0 : r()*4));
          }
          ctx.lineTo(1024,296);
          ctx.fill();
        }
        const mist = ctx.createLinearGradient(0, 267, 0, 298);
        mist.addColorStop(0, haze+"00");
        mist.addColorStop(1, haze);
        ctx.fillStyle=mist;
        ctx.fillRect(0,267,1024,31);
        for (let i = 0; i < stars; i++) {
          const y = 92 + Math.sqrt(r())*157;
          ctx.globalAlpha = (0.35 + r() * 0.65) * Math.min(1, (254-y)/35);
          ctx.fillStyle = "#fff8ea";
          const s = r() < .06 ? .81 : .44;
          ctx.beginPath();
          ctx.arc(r()*1024,y,s*.4,0,Math.PI*2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        return done(c);
      }),
    // A second sky seen through the open door, as on the printed cover.
    doorway: () => once("doorway", () => {
      const [c, ctx] = canvas(256, 560);
      const dusk = ctx.createLinearGradient(0, 0, 0, 560);
      dusk.addColorStop(0, "#040a25");
      dusk.addColorStop(.68, "#203070");
      dusk.addColorStop(1, "#b6848e");
      ctx.fillStyle = dusk;
      ctx.fillRect(0, 0, 256, 560);
      const r = random(47);
      ctx.fillStyle = "#fff3c4";
      for (let i = 0; i < 130; i++) {
        const radius = r() ** 4 * 2 + .7;
        ctx.beginPath();
        ctx.arc(r() * 256, r() * 560, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(118, 161, 54, .25, 4.5);
      ctx.bezierCurveTo(98, 161, 144, 182, 171, 174);
      ctx.shadowColor = "#ffcb75";
      ctx.shadowBlur = 20;
      ctx.fill();
      return done(c);
    }),
    /** Still water seen from just above: bright toward the horizon, faint ripples. */
    water: (far: string, near: string, glint: string) =>
      once(`water${far}${near}${glint}`, () => {
        const [c, ctx] = canvas(512, 1024);
        const g = ctx.createLinearGradient(0, 0, 0, 1024);
        g.addColorStop(0, far);
        g.addColorStop(1, near);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 1024);
        const r = random(5);
        ctx.strokeStyle = glint;
        for (let i = 0; i < 720; i++) {
          const y = r() ** 1.8 * 1024;
          ctx.globalAlpha = 0.05 + r() * 0.12 * (1 - y / 1100);
          ctx.lineWidth = 1 + y / 500;
          const x = r() * 512,
            w = 3 + r() * 33;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.quadraticCurveTo(x+w*.45,y+r()*3,x+w,y);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        return done(c);
      }),
    // A widening shaft of dust below each light. Additive, feathered
    // on both sides so it can sway with the shade without a hard edge.
    shaft: () => once("shaft", () => {
      const [c, ctx] = canvas(128,256);
      for (let y=0; y<256; y++) {
        const width = 8+y*.215;
        const row = ctx.createLinearGradient(64-width,0,64+width,0);
        row.addColorStop(0,"#fff0");
        row.addColorStop(.5,"#fff");
        row.addColorStop(1,"#fff0");
        ctx.fillStyle=row;
        ctx.globalAlpha=(1-y/256)**1.7;
        ctx.fillRect(0,y,128,1);
      }
      return done(c);
    }),
    /** A soft round glow, for halos and reflections. */
    halo: () =>
      once("halo", () => {
        const [c, ctx] = canvas(256, 256);
        const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.25, "rgba(255,255,255,.45)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
        return done(c);
      }),
    /** A long, broken streak of light lying on water under the moon or sun. */
    path: () =>
      once("path", () => {
        const [c, ctx] = canvas(128, 512);
        const r = random(71);
        for (let y = 0; y < 512; y += 3) {
          const w = 18 + 46 * (y / 512) * (0.5 + r());
          ctx.globalAlpha = (0.12 + r() * 0.5) * Math.sin((Math.PI * y) / 512);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(64 - w / 2 + (r() - 0.5) * 10, y, w, 2);
        }
        return done(c);
      }),
    /** Rippled sand or dune ground, in two tones. */
    sand: (dark: string, light: string) =>
      once(`sand${dark}${light}`, () => {
        const [c, ctx] = canvas(512, 512);
        ctx.fillStyle = dark;
        ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = light;
        const r = random(13);
        for (let y = 0; y < 512; y += 6) {
          ctx.globalAlpha = 0.15 + r() * 0.2;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          for (let x = 0; x <= 512; x += 16)
            ctx.lineTo(x, y + 3 * Math.sin(x / 40 + y / 17));
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        const t = done(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(6, 6);
        return t;
      }),
    /** Book spines on a shelf, in faded cloth colours. */
    spines: () =>
      once("spines", () => {
        const [c, ctx] = canvas(512, 128);
        const colors = ["#6f3f35", "#223846", "#c5874d", "#50625a", "#753839", "#35365b", "#ccab80"];
        const r = random(41);
        let x = 0;
        while (x < 512) {
          const w = 10 + r() * 16,
            h = 92 + r() * 36;
          ctx.fillStyle = colors[Math.floor(r() * colors.length)];
          ctx.fillRect(x, 128 - h, w - 1.5, h);
          ctx.fillStyle = "rgba(255,248,230,.45)";
          ctx.fillRect(x + 2, 128 - h + 12, w - 5.5, 2);
          ctx.fillStyle = "#e8be75";
          for (const y of [128 - h + 6, 115, 120]) ctx.fillRect(x + 1, y, w - 3, 1.5);
          if (w > 15) {
            ctx.fillRect(x + 3, 128 - h + 21, w - 7, 9);
            ctx.fillRect(x + w / 2 - 2, 86, 3, 4);
          }
          ctx.fillStyle = "#160c1644";
          ctx.fillRect(x + w - 5, 128 - h, 5, h);
          x += w;
        }
        return done(c);
      }),
    /** Folds of velvet, light along each crest. */
    velvet: (dark: string, light: string) =>
      once(`velvet${dark}${light}`, () => {
        const [c, ctx] = canvas(512, 64);
        const g = ctx.createLinearGradient(0, 0, 512, 0);
        for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, i % 2 ? light : dark);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 512, 64);
        return done(c);
      }),
  };
  return {
    tex,
    dispose() {
      made.forEach((t) => t.dispose());
      made.clear();
    },
  };
}
export type DreamTextures = ReturnType<typeof createDreamTextures>["tex"];

// ---------------------------------------------------------------- shared shapes

// A gramophone horn: a flared bell, drawn once and shared by every scene.
const horn = new THREE.LatheGeometry(
  Array.from({ length: 14 }, (_, i) => {
    const t = i / 13;
    return new THREE.Vector2(0.04 + 0.46 * t ** 3.2, t);
  }),
  32,
);
const thinRing = new THREE.TorusGeometry(0.5, 0.06, 8, 40);
// The bell is seen from its open mouth, so both of its faces are drawn.
const hornBrass = new THREE.MeshStandardMaterial({
  color: "#d2ac6c",
  roughness: 0.38,
  metalness: 0.35,
  emissive: "#3a2a12",
  side: THREE.DoubleSide,
});

/** The sky dome and, if given, still water out to the horizon. */
function world(k: Kit, sky: THREE.Texture, water?: THREE.Texture) {
  const { sphere, patch } = k.geo;
  k.surface(sphere, k.basic("#ffffff", { map: sky, inside: true }), 0, 0, 0, 56, 56, 56);
  // The stars wheel slowly overhead.
  k.flow(sky, 0.00036);
  if (water) {
    k.flow(water, 0.004);
    const sea = k.basic("#ffffff", { map: water });
    k.surface(patch, sea, 0, k.dims.floor - 0.02, -21, 64, 44, 1, -Math.PI / 2);
  }
}
/** A moon or sun: a disc, its halo, and (over water) its path of light toward the visitor. */
function orb(
  k: Kit,
  x: number,
  y: number,
  z: number,
  size: number,
  color: string,
  onWater: boolean,
) {
  const { sphere, patch } = k.geo;
  k.shape(sphere, k.basic(color), x, y, z, size, size, size * 0.2);
  const halo = k.basic(color, { map: k.tex.halo(), light: 0.55 });
  k.pulse(halo, 0.14, 11);
  k.shape(patch, halo, x, y, z + 0.5, size * 5, size * 5, 1);
  if (onWater) {
    const w = k.basic(color, { map: k.tex.path(), light: 0.45 });
    const near = -7.2;
    k.shape(patch, w, x * 0.55, k.dims.floor + 0.01, (z + near) / 2, size * 1.3, Math.abs(z - near), 1, -Math.PI / 2);
  }
}
/** A loose, soft cloud of a few overlapping puffs. */
function cloud(k: Kit, mat: THREE.Material, x: number, y: number, z: number, s: number, seed: number) {
  const r = random(seed);
  const { sphere } = k.geo;
  for (let i = 0; i < 6; i++) {
    const w = s * (0.7 + r() * 0.6);
    k.shape(sphere, mat, x + (i - 2.5) * s * 0.42 + (r() - 0.5) * s * 0.2, y + (r() - 0.3) * s * 0.22, z + (r() - 0.5) * s * 0.3, w, w * 0.62, w * 0.8);
  }
}
/**
 * Specks of light that rise (or, with a negative `rise`, sink) slowly through the air
 * around (x, z), looping through `span` units from `y`.
 */
function motes(
  k: Kit,
  count: number,
  seed: number,
  { x, z, spread, depth, y, span, rise, color, size = 0.03 }: {
    x: number;
    z: number;
    spread: number;
    depth: number;
    y: number;
    span: number;
    rise: number;
    color: string;
    size?: number;
  },
) {
  const r = random(seed);
  const speck = k.glow(color, 1.6);
  const shine = k.basic(color, { map: k.tex.halo(), light: 0.35 });
  k.pulse(shine, 0.35, 3.5);
  for (let i = 0; i < count; i++) {
    const px = x + (r() - 0.5) * spread,
      pz = z - r() * depth;
    k.drift([px, y, pz], () => {
      k.shape(k.geo.sphere, speck, px, y, pz, size, size, size);
      k.shape(k.geo.patch, shine, px, y, pz, size * 8, size * 8, 1);
    }, { rise: rise * (0.7 + r() * 0.6), span, sway: 0.15 + r() * 0.2, period: 5 + r() * 5, phase: i * 1.9 });
  }
  k.flat(speck);
}
/** A bird gliding on still wings, far off. */
function bird(k: Kit, mat: THREE.Material, x: number, y: number, z: number, s: number, seed: number) {
  k.drift([x, y, z], () => {
    for (const t of [-1, 1]) k.shape(k.geo.box, mat, x + t * 0.17 * s, y, z, 0.38 * s, 0.03, 0.03, 0, 0, t * 0.38);
  }, { sway: 2.6, bob: 0.35, tilt: 0.12, period: 46 + seed * 7, phase: seed });
}
/** A plain picture frame, gilt, with a pale sky inside it. */
function frame(k: Kit, x: number, y: number, z: number, w: number, h: number, inside: THREE.Material) {
  const { box, patch } = k.geo;
  const gilt = k.mats.brass;
  const t = 0.07;
  k.shape(box, gilt, x, y + h / 2, z, w + t, t, t);
  k.shape(box, gilt, x, y - h / 2, z, w + t, t, t);
  k.shape(box, gilt, x - w / 2, y, z, t, h, t);
  k.shape(box, gilt, x + w / 2, y, z, t, h, t);
  k.shape(patch, inside, x, y, z - 0.01, w, h, 1);
}


// The water gallery: a gallery's columns standing in still water at dusk, empty frames afloat.
function waterGallery(k: Kit) {
  const { box, round, sphere, patch } = k.geo;
  const { floor: F, edge: E, narrow: N } = k.dims;
  world(
    k,
    k.tex.sky([[0, "#0e1628"], [0.5, "#26344e"], [0.86, "#42486b"], [1, "#d08b7d"]], "#65546c", 700),
    k.tex.water("#79556e", "#081630", "#eab590"),
  );
  orb(k, E * 1.2, 5.6, -21, 1.5, "#e2d6c8", true);
  // A colonnade wading out to the horizon on either side.
  const marble = k.paint("#d1b69c");
  const gilding = k.glow("#c78d53",.44);
  const fire = k.glow("#ffd788",1.25);
  const nimbus = k.basic("#ffb865", {map:k.tex.halo(),light:.62});
  const track = k.basic("#ffd490", {map:k.tex.path(),light:.64});
  k.pulse(nimbus,.16,4.8);
  k.pulse(track,.24,5.2);
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = s * ((N ? E + 0.2 : E * 0.95) + i * 0.55),
        z = -5.4 - i * 2.4,
        h = 3.4 - i * 0.25;
      k.shape(round, marble, x, F + h / 2, z, 0.38, h, 0.38);
      k.shape(box, marble, x, F + h + 0.06, z, 0.56, 0.12, 0.56);
      k.shape(round, marble, x, F + 0.04, z, 0.56, 0.08, 0.56);
      for (const at of [.15,.26,h-.15,h-.06]) {
        k.shape(round, gilding,x,F+at,z,.44,.034,.44);
      }
      k.shape(round, marble,x,F+h-.06,z,.485,.08,.485);
      k.shape(round, gilding,x,F+h+.16,z,.29,.08,.29);
      k.shape(sphere, fire,x,F+h+.33,z,.245,.3,.245);
      k.shape(patch, nimbus,x,F+h+.33,z+.17,1.7,1.7,1);
      k.shape(patch, track,x,F+.008,z+.97,.57,1.85,1,-Math.PI/2);
      // Highlights on the fluting catch the passing camera.
      for (let n=-3;n<=3;n++) {
        const a=n*.41;
        k.shape(round,marble,x+.187*Math.sin(a),F+h/2,z+.187*Math.cos(a),.026,h-.4,.026);
      }
    }
  // A gallery bench, set in the shallows to sit and look.
  const bx = -(N ? 0.2 : E * 0.35);
  k.shape(box, k.paint("#7d7579"), bx, F + 0.44, -4.75, 1.5, 0.1, 0.45);
  for (const o of [-0.6, 0.6]) k.shape(box, k.paint("#5e585c"), bx + o, F + 0.2, -4.75, 0.1, 0.4, 0.38);
  // Rope stanchions, standing to attention in the water.
  for (const o of [-1, 1]) {
    const x = (N ? 0.9 : E * 0.6) + o * 0.5;
    k.shape(round, k.mats.brass, x, F + 0.45, -4.9, 0.05, 0.9, 0.05);
    k.shape(round, k.mats.brass, x, F + 0.02, -4.9, 0.24, 0.04, 0.24);
  }
  const rope = k.paint("#923948");
  const post = N ? .9 : E*.6;
  for(let i=0; i<12;i++) {
    const x=(i+.5)/12-.5;
    k.shape(box,rope,post+x,F+.61+.7*x*x,-4.9,.11,.032,.032,0,0,Math.atan(1.4*x));
  }
  // Empty frames drift in the air, each holding a little of the last light.
  const inside = k.basic("#ffd695", { map: k.tex.halo(), light: 0.29 });
  const r = random(3);
  for (let i = 0; i < (N ? 3 : 5); i++) {
    const x = (i % 2 ? -1 : 1) * (E * (0.5 + r() * 0.8)),
      y = 2.1 + r() * 1.8,
      z = -8 - r() * 5,
      w = 0.8 + r() * 0.7,
      h = w * (0.75 + r() * 0.5);
    const picture = () => frame(k, x, y, z, w, h, inside);
    if (i%2) k.touch(gives.frame, [x,y+h/2,z],picture,[x,y,z,w,h,.1]);
    else k.drift([x,y,z],picture,{bob:.16,sway:.2,turn:.21,tilt:.05,period:12+r()*5,phase:i*2.1});
  }
  // The last light rises off the water in specks.
  motes(k, N ? 8 : 14, 29, { x: 0, z: -5.5, spread: E * 2.6, depth: 6, y: F - 0.1, span: 6.5, rise: 0.1, color: "#e8d6c4" });
  k.flat(marble);
  k.lights({ lamp: ["#e8cdb8", 8, [0, 1.4, -4]], key: ["#c8bcc8", 0.85], hemi: ["#7d88ae", "#5a4c54", 1.1] });
}

// The night hall: a long gallery with no roof, its walls of empty frames open to the stars,
// lit only by lamps that hang from nothing.
function nightHall(k: Kit) {
  const { box, round, sphere, patch } = k.geo;
  const { floor: F, edge: E, narrow: N } = k.dims;
  world(k, k.tex.sky([[0, "#070a16"], [0.55, "#141a30"], [0.9, "#30293f"], [1, "#4a3a4a"]], "#2a2436", 460));
  orb(k, -E * 0.9, 8.2, -24, 1, "#d9d6cc", false);
  // A floor of dark, polished stone that holds the sky's glow.
  const stone = k.basic("#ffffff", { map: k.tex.water("#4a3f52", "#0b0a12", "#8a7d94") });
  k.surface(patch, stone, 0, F - 0.02, -21, 64, 44, 1, -Math.PI / 2);
  for (let i = -3; i <= 3; i++) k.surface(box, k.mats.floorLine, i * 1.4, F + 0.002, -12, 0.012, 0.006, 16);
  // A runner leads down the middle of the hall.
  k.shape(patch, k.paint("#762939"), 0, F + 0.01, -11, 1.25, 14, 1, -Math.PI / 2);
  const braid = k.glow("#bd8855",.4);
  for(const x of [-.595,-.54,.54,.595])
    k.shape(patch,braid,x,F+.017,-11,.016,14,1,-Math.PI/2);
  // The two long walls, receding, hung with empty frames under small picture lights.
  const plaster = k.paint("#3a3542");
  const wx = N ? E + 0.45 : E * 1.08;
  const inside = k.basic("#c9a88a", { map: k.tex.halo(), light: 0.18 });
  const lamp = k.glow("#f2c890", 1.2);
  k.pulse(lamp, 0.12, 7);
  for (const s of [-1, 1]) {
    k.shape(box, plaster, s * wx, F + 1.7, -11, 0.22, 3.4, 13);
    k.shape(box, k.paint("#2a2632"), s * wx, F + 0.08, -11, 0.3, 0.16, 13);
    for (let i = 0; i < 4; i++) {
      const z = -5.6 - i * 2.6,
        h = 0.9 + (i % 2) * 0.35,
        w = 0.7 + ((i + (s > 0 ? 1 : 0)) % 2) * 0.4;
      const x = s * (wx - 0.14);
      const gilt = k.mats.brass;
      k.shape(box, gilt, x, F + 1.6 + h / 2, z, 0.05, 0.06, w + 0.06);
      k.shape(box, gilt, x, F + 1.6 - h / 2, z, 0.05, 0.06, w + 0.06);
      k.shape(box, gilt, x, F + 1.6, z - w / 2, 0.05, h, 0.06);
      k.shape(box, gilt, x, F + 1.6, z + w / 2, 0.05, h, 0.06);
      k.shape(patch, inside, x - s * 0.01, F + 1.6, z, w, h, 1, 0, -s * Math.PI / 2);
      k.shape(round, lamp, s * (wx - 0.22), F + 1.7 + h / 2 + 0.12, z, 0.05, 0.4, 0.05, Math.PI / 2);
    }
  }
  // Lamps hanging from nothing, swaying a little.
  const cord = k.paint("#1c1a20");
  const shine = k.basic("#f2c890", { map: k.tex.halo(), light: 0.53 });
  const beam = k.basic("#ffb876", {map:k.tex.shaft(),light:.25});
  k.pulse(shine,.15,5.8);
  for (const [x, z, y] of [
    [-E * .9, -6.4, 1.7],
    [E * 1.04, -7.6, 1.87],
    [0, -10.5, 2.6],
    [-E * 0.4, -13.5, 2.75],
    [E * 0.4, -15.5, 2.85],
  ]) {
    if (N && Math.abs(x) > 0.1 && z > -8) continue;
    k.drift([x, y + 1.2, z], () => {
      k.shape(round, cord, x, y + 0.7, z, 0.012, 1.4, 0.012);
      k.shape(k.geo.cone, k.mats.brass,x,y+.11,z,.39,.24,.39);
      k.shape(sphere, lamp, x, y, z, 0.19, 0.23, 0.19);
      k.shape(patch,beam,x,y-1.58,z+.05,2.5,3.12,1);
      k.shape(patch, shine, x, y, z + 0.1, 1.1, 1.1, 1);
    }, { tilt: 0.09, sway: 0.05, period: 9 + z * -0.2, phase: x });
  }
  // Dust turning slowly down through the lamplight.
  motes(k, N ? 8 : 16, 47, { x: 0, z: -6.5, spread: E * 1.8, depth: 7, y: F - 0.1, span: 6, rise: -0.06, color: "#f2d2a2", size: 0.02 });
  k.flat(stone, plaster);
  k.lights({ lamp: ["#f2c890", 10, [0, 1.6, -6]], key: ["#a8a6c8", 0.6], hemi: ["#5b6290", "#3a2c34", 0.95] });
}

// ---------------------------------------------------------------- scenes

const scenes: Record<Room, (k: Kit, variant: number) => void> = {
  // The door in the tide: dusk over a still sea, stepping stones, and a stair into the sky.
  entrance(k) {
    const { box, round, patch } = k.geo;
    const { floor: F, edge: E, narrow: N } = k.dims;
    world(
      k,
      k.tex.sky([[0, "#060d1c"], [0.62, "#102140"], [0.86, "#37476a"], [.97, "#ab6c71"], [1, "#ecac7a"]], "#bc8381", 1050),
      k.tex.water("#795570", "#091428", "#fcd5b6"),
    );
    orb(k, -E * 2.55, 5.2, -22, 3.2, "#ffe0ae", true);
    // Stepping stones lead out across the water toward the door.
    const pebble = k.paint("#8f8790");
    for (const [x, z, s] of [
      [0.2, -4.7, 0.7],
      [0.7, -5.6, 0.62],
      [1.4, -6.6, 0.55],
      [2.2, -7.7, 0.5],
    ])
      k.shape(round, pebble, (N ? 0.5 : 1) * x, F + 0.02, z, s, 0.06, s * 0.7);
    // The door stands in the shallows, ajar, warm light behind it.
    const dx = (N ? E + 0.16 : E * 0.81),
      dz = -6.6;
    const frameMat = k.glow("#ffc285", .67);
    k.shape(box, frameMat, dx - 0.55, F + 1.15, dz, 0.12, 2.3, 0.16);
    k.shape(box, frameMat, dx + 0.55, F + 1.15, dz, 0.12, 2.3, 0.16);
    k.shape(box, frameMat, dx, F + 2.35, dz, 1.26, 0.14, 0.16);
    const doorLight = k.basic("#ffffff", { map: k.tex.doorway() });
    k.shape(patch, doorLight, dx, F + 1.15, dz - 0.02, 0.98, 2.22, 1);
    // Rotate all the raised panels around one brass hinge on the right jamb.
    const wood = k.glow("#a44732", .46);
    const edge = k.glow("#ffbe75", .95);
    const yaw = -1.12;
    const panel = (material: THREE.Material, u: number, v: number, y: number, w: number, h: number, d: number) =>
      k.shape(box, material, dx + .51 + u * Math.cos(yaw) + v * Math.sin(yaw),
        F + y, dz + .08 - u * Math.sin(yaw) + v * Math.cos(yaw), w, h, d, 0, yaw);
    panel(wood, .5, 0, 1.14, 1, 2.28, .07);
    for (const y of [.57, 1.7]) {
      panel(edge, .5, .04, y, .82, .94, .018);
      panel(wood, .5, .052, y, .77, .89, .016);
    }
    panel(edge, .86, .095, 1.14, .08, .08, .09);
    const aura = k.basic("#ffc272", { map: k.tex.halo(), light: .22 });
    k.pulse(aura, .2, 6);
    k.shape(patch, aura, dx, F + 1.2, dz + .5, 4.4, 4.6, 1);
    k.shape(patch, k.basic("#ffd18d", { map: k.tex.path(), light: .9 }), dx, F + .02, dz + 1.75, 1.4, 3.5, 1, -Math.PI / 2);
    // A stair climbs out of the water and keeps going into the sky, its upper steps afloat.
    const step = k.glow("#bd7461", .37);
    const sx = -(N ? E + 0.1 : E * 0.86);
    for (let i = 0; i < 9; i++) {
      const x = sx - i * 0.086,
        y = F + 0.12 + i * 0.36,
        z = -5.2 - i * 0.42;
      const tread = () => {
        k.shape(box, step, x, y, z, .95, .12, .42);
        k.shape(box, edge, x, y + .06, z, .96, .018, .43);
      };
      if (i < 4) tread();
      else
        k.drift([x, y, z], tread, {
          bob: 0.05 + i * 0.008,
          tilt: 0.03,
          period: 7 + i * 0.6,
          phase: i,
        });
    }
    const wing = k.paint("#1a1c30");
    bird(k, wing, -E * 0.9, 4.6, -18, 0.9, 1);
    bird(k, wing, E * 0.3, 5.3, -21, 0.7, 2);
    bird(k, wing, E * 1.3, 4.1, -16, 0.8, 3);
    // Sparks of the door's light lift off the water.
    motes(k, N ? 9 : 20, 61, { x: dx, z: dz + 1.2, size: .015, spread: 2.1, depth: 1.4, y: F - 0.1, span: 5.5, rise: 0.12, color: "#f0c48e" });
    k.flat(frameMat, step, pebble, wood, edge);
    k.lights({ lamp: ["#f0c48e", 9, [E * 0.7, 0.6, -4.5]], key: ["#b9b2d6", 0.7], hemi: ["#7a80b0", "#5a4a5c", 1.05] });
  },

  // The cloud library: shelves standing on a sea of cloud, books drifting overhead.
  poem(k, variant) {
    const { box, sphere, patch } = k.geo;
    const { floor: F, edge: E, narrow: N } = k.dims;
    const side = variant ? -1 : 1;
    world(
      k,
      variant
        ? k.tex.sky([[0, "#151a26"], [0.55, "#282455"], [0.9, "#874a65"], [1, "#eba477"]], "#795069", 730)
        : k.tex.sky([[0, "#0d1428"], [0.55, "#11173e"], [0.9, "#263f67"], [1, "#86729c"]], "#475478", 940),
    );
    orb(k, side * E * 1.6, 7.4, -22, 1.1, "#e7e6dd", false);
    // A floor of cloud, lit by the moon.
    const deck = k.glow(variant ? "#785061" : "#44577f", 0.16);
    const r = random(17);
    for (let z = -3.8; z > -13; z -= 1.1)
      for (let x = -9; x <= 9; x += 1.5) {
        const s = 1.6 + r() * 1.2;
        k.surface(sphere, deck, x + (r() - 0.5) * 0.9, F - 0.35 + r() * 0.2, z + (r() - 0.5) * 0.6, s * 1.4, s * 0.55, s);
      }
    // Warm reading lamps, gilt edges and a cornice for the cloud library.
    const gilt = k.mats.brass;
    const glass = k.basic("#ffdd95");
    const pool = k.basic("#ffb154", { map: k.tex.halo(), light: .74 });
    k.pulse(pool, .12, 6);
    const beam = k.basic("#ffac59",{map:k.tex.shaft(),light:.38});
    motes(k, N ? 12 : 32, 31, {x:0, z:-4, spread:E*2.4, depth:2.2, y:F, span:4.8, rise:.056, color:"#ffdb8d", size:.014});
    // Two tall bookcases standing in the cloud.
    const oak = k.paint("#5a4438", k.mats.timber);
    const spines = k.paint("#ffffff", k.tex.spines());
    for (const s of [-1, 1]) {
      const x = s * (N ? E + 0.25 : E * 0.95),
        z = -5.6,
        w = N ? 1 : 1.35;
      for (const top of [3.2, 3.32]) {
        k.shape(box, oak, x, F + top, z, w + .22, .09, .62);
        k.shape(box, gilt, x, F + top + .052, z + .31, w + .22, .016, .018);
      }
      for (const dx of [-w/2,w/2]) {
        k.shape(box, gilt, x + dx, F + 1.55, z + .253, .016, 3.1, .01);
      }
      const lampX = x - s*w*.31;
      k.touch(gives.pendant,[lampX,F+4.67,z+.24],()=>{
        k.shape(box,gilt,lampX,F+4.18,z+.24,.018,1.05,.018);
        k.shape(k.geo.cone,gilt,lampX,F+3.78,z+.24,.36,.22,.36);
        k.shape(k.geo.round,gilt,lampX,F+3.67,z+.24,.39,.025,.39);
        k.shape(sphere,glass,lampX,F+3.67,z+.24,.17,.24,.17);
        k.shape(patch,pool,lampX,F+3.65,z+.41,1.2,1.2,1);
        k.shape(patch,beam,lampX,F+2.24,z+.42,2.05,2.74,1);
      }, [lampX,F+3.8,z+.25,.48,.6,.4]);
      k.shape(box, oak, x - w / 2, F + 1.6, z, 0.08, 3.4, 0.5);
      k.shape(box, oak, x + w / 2, F + 1.6, z, 0.08, 3.4, 0.5);
      k.shape(box, oak, x, F + 1.6, z - 0.24, w, 3.4, 0.04);
      for (let i = 0; i <= 5; i++) k.shape(box, oak, x, F + 0.05 + i * 0.62, z, w, 0.06, 0.5);
      for (let i = 0; i < 5; i++) k.shape(patch, spines, x, F + 0.34 + i * 0.62, z + 0.05, w - 0.1, 0.5, 1);
    }
    // Books flying overhead, open like wings.
    const page = k.glow("#f2c387", .56),
      cover = k.glow("#8e4945",.2);
    const flock = N ? 3 : 6;
    for (let i = 0; i < flock; i++) {
      const x = (i / (flock - 1) - 0.5) * E * 2.4 + (r() - 0.5) * 0.8,
        y = 2.1 + r() * 1.6,
        z = -7 - r() * 4,
        s = 0.45 + r() * 0.25,
        open = 0.55 + r() * 0.3;
      k.drift([x, y, z], () => {
        for (const w of [-1, 1]) {
          k.shape(box, cover, x + w * s * 0.25, y, z, s * 0.5, 0.02, s * 0.7, 0, 0, w * open);
          k.shape(box, page, x + w * s * 0.24, y + 0.02, z, s * 0.46, 0.02, s * 0.64, 0, 0, w * open);
        }
      }, { bob: 0.22, sway: 0.6, turn: 0.3, tilt: 0.12, period: 8 + r() * 6, phase: i * 1.7 });
    }
    // Loose pages fall slowly through the air, turning as they go.
    for (let i = 0; i < (N ? 5 : 9); i++) {
      const x = (r() - 0.5) * E * 2.6,
        z = -6 - r() * 5;
      k.drift([x, F - 0.2, z], () => k.shape(box, page, x, F - 0.2, z, 0.26, 0.01, 0.34, 0.6, 0, 0.3), {
        rise: -(0.14 + r() * 0.08),
        span: 6.5,
        sway: 0.5,
        tilt: 0.5,
        spin: 0.35,
        period: 7 + r() * 4,
        phase: i * 1.3,
      });
    }
    // Clouds drift by at the height of the shelves.
    const puff = k.glow(variant ? "#8c8b98" : "#7d86a6", 0.14);
    for (const [x, y, z, sc, seed] of [
      [-E * 1.6, 1.4, -11, 1.3, 4],
      [E * 1.4, 2.4, -14, 1.6, 9],
      [0, 3.6, -16, 1.1, 14],
    ])
      k.drift([x, y, z], () => cloud(k, puff, x, y, z, sc, seed), { sway: 2.2, bob: 0.15, period: 64, phase: seed });
    k.flat(deck, spines, page, cover, puff);
    k.lights({ lamp: ["#f2d3a2", 9, [side * E * 0.6, 1.2, -4.2]], key: ["#c9d0ec", 0.8], hemi: ["#8d98c4", "#4e4a5e", 1.1] });
  },

  // A work of art hangs in the water gallery (columns standing in still water at dusk,
  // empty frames afloat), or, for a second work in the issue, in the night hall.
  art(k, variant) {
    if (variant) nightHall(k);
    else waterGallery(k);
  },

  // The moon theatre: a proscenium standing alone in the dunes, seats in the sand.
  film(k, variant) {
    const { box, round, sphere, patch } = k.geo;
    const { floor: F, back: B, edge: E, narrow: N } = k.dims;
    world(
      k,
      variant
        ? k.tex.sky([[0, "#08151a"], [0.55, "#132a32"], [0.88, "#2d4448"], [1, "#4b5a58"]], "#243438", 380)
        : k.tex.sky([[0, "#0a0e22"], [0.55, "#181d40"], [0.88, "#352f56"], [1, "#55425e"]], "#2a2446", 420),
    );
    orb(k, E * 1.15, 7.2, -22, 1.4, "#e6e0cf", false);
    const sand = k.paint("#ffffff", variant ? k.tex.sand("#22343a", "#3f585c") : k.tex.sand("#2a2b4c", "#4a4a70"));
    k.surface(patch, sand, 0, F - 0.02, -21, 64, 44, 1, -Math.PI / 2);
    for (const [x, z, w, h] of [
      [-14, -24, 22, 5],
      [10, -26, 26, 6],
      [0, -20, 14, 3],
    ])
      k.surface(sphere, k.paint(variant ? "#1c2c30" : "#212140"), x, F - 0.4, z, w, h, 8);
    // The proscenium: velvet curtains drawn back, a valance, and gilt along its edge.
    const velvet = k.paint("#ffffff", k.tex.velvet("#3e1624", "#6e3244"));
    const gilt = k.mats.brass;
    const px = N ? E + 0.35 : E * 0.98;
    const bulbs = k.glow("#ffd79d",1.05);
    const footlight = k.basic("#f7b360",{map:k.tex.halo(),light:.52});
    k.pulse(footlight,.13,4.4);
    for (const s of [-1, 1]) {
      k.touch(gives.curtain,[s*px,2.9,B+.6],()=>{
        k.shape(box, velvet, s * px, (F + 2.9) / 2, B + 0.6, 1.0, 2.9 - F, 0.3, 0, 0, s * 0.03);
        k.shape(box, gilt, s*(px-.49), (F+2.9)/2, B+.77, .028, 2.9-F,.023,0,0,s*.03);
        k.shape(box, gilt, s*px, F+1.35, B+.77, 1,.06,.025);
      });
      for(let i=0;i<8;i++){
        const x=s*(px-.31), y=F+.58+i*.48;
        k.shape(sphere,bulbs,x,y,B+.87,.068,.068,.068);
        k.shape(patch,footlight,x,y,B+.96,.55,.55,1);
      }
      k.shape(round, gilt, s * (px - 0.55), F + 1.2, B + 0.8, 0.06, 0.06, 0.06);
      k.shape(round, k.paint("#3a1220"), s * (px + 0.6), (F + 2.9) / 2, B + 0.5, 0.5, 2.9 - F, 0.5);
    }
    k.shape(box, velvet, 0, 2.95, B + 0.62, px * 2 + 1.6, 0.7, 0.28);
    k.shape(box, gilt, 0, 2.58, B + 0.78, px * 2 + 1.6, 0.06, 0.04);
    k.shape(box, k.paint("#2b1a26"), 0, F + 0.14, B + 0.3, px * 2 + 1.4, 0.28, 0.5);
    k.shape(box, gilt, 0, F + 0.29, B + 0.56, px * 2 + 1.4, 0.03, 0.03);
    // Rows of seats in the sand, facing the screen.
    const seat = k.paint("#5e2a3a"),
      back = k.paint("#4c2232");
    const rows = N ? 1 : 2;
    for (let row = 0; row < rows; row++) {
      const z = -5.15 + row * 0.62,
        count = N ? 4 : 9;
      for (let i = 0; i < count; i++) {
        const x = (i - (count - 1) / 2) * 0.54 + (row % 2) * 0.27;
        if (Math.abs(x) > E * 1.25) continue;
        k.shape(box, seat, x, F + 0.3, z, 0.42, 0.11, 0.38);
        k.shape(box, back, x, F + 0.56, z + 0.2, 0.42, 0.46, 0.08, -0.12);
        k.shape(sphere,seat,x,F+.78,z+.175,.42,.13,.09);
        k.shape(box,gilt,x,F+.61,z+.245,.091,.034,.012);
      }
    }
    // A projector's beam, very faint, crossing the air to the screen.
    const beam = k.basic("#cfd8ff", { light: 0.05 });
    k.pulse(beam, 0.45, 2.3);
    k.shape(patch, beam, 0, 0.9, -3.4, 0.8, 5.6, 1, -Math.PI / 2 + 0.2);
    // Paper lanterns rising slowly from the dunes.
    const lantern = k.glow("#e8b070", 1);
    const shine = k.basic("#e8b070", { map: k.tex.halo(), light: 0.28 });
    const r = random(23);
    k.pulse(shine, 0.2, 4);
    // Lanterns rise from behind the dunes, climb out of sight, and rise again.
    for (let i = 0; i < (N ? 6 : 12); i++) {
      const x = (r() < 0.5 ? -1 : 1) * (E * (0.7 + r() * 1.4)),
        y = F - 0.5,
        z = -8 - r() * 9;
      k.drift([x, y, z], () => {
        k.shape(round, lantern, x, y, z, 0.26, 0.36, 0.26);
        k.shape(patch, shine, x, y, z + 0.2, 1.4, 1.4, 1);
      }, { rise: 0.14 + r() * 0.08, span: 9 + (-z - 8) * 0.6, sway: 0.35, tilt: 0.06, period: 11 + r() * 6, phase: i * 1.3 });
    }
    k.flat(sand, velvet, lantern);
    k.lights({ lamp: ["#e8c49a", 8, [0, 1.6, -3.8]], key: ["#aab2dc", 0.7], hemi: ["#5f6698", "#2e2232", 1.05] });
  },

  // The listening lake: lily pads, a gramophone opening like a flower, and fireflies.
  song(k, variant) {
    const { round, sphere, patch } = k.geo;
    const { floor: F, edge: E, narrow: N } = k.dims;
    const side = variant ? -1 : 1;
    world(
      k,
      variant
        ? k.tex.sky([[0, "#120c22"], [0.5, "#2a2040"], [0.85, "#4f3f5c"], [1, "#6e5a6a"]], "#4c3e58", 300)
        : k.tex.sky([[0, "#0a1630"], [0.5, "#1c3550"], [0.85, "#3d5e66"], [1, "#647e7a"]], "#4e6866", 300),
      variant ? k.tex.water("#4c3e58", "#0c0a18", "#cbbfd8") : k.tex.water("#4e6866", "#081626", "#c4dcd4"),
    );
    orb(k, -side * E * 1.3, 6.8, -22, 1.2, "#dde6d8", true);
    // Lily pads float on the still water, some of them flowering.
    const pad = k.paint("#3a5a44"),
      bloom = k.glow("#c9a2ae", 0.25);
    const r = random(37);
    for (let i = 0; i < 14; i++) {
      const x = (r() - 0.5) * E * 3.2,
        z = -4.6 - r() * 6,
        s = 0.5 + r() * 0.7;
      if (Math.abs(x) < E * 0.4 && z > -6.5) continue;
      k.drift([x, F + 0.02, z], () => {
        k.shape(round, pad, x, F + 0.02, z, s, 0.03, s * 0.85);
        if (i % 3 === 0) k.shape(sphere, bloom, x + 0.1, F + 0.12, z, 0.22, 0.16, 0.22);
      }, { spin: 0.02 * (i % 2 ? 1 : -1), sway: 0.05, period: 18 + r() * 10, phase: i });
    }
    // The gramophone: a horn that opens like a flower on a long stem.
    const gx = side * (N ? E + 0.1 : E * 0.82),
      gz = -5.4;
    k.shape(round, k.paint("#3f6b4c"), gx, F + 0.65, gz, 0.05, 1.3, 0.05);
    k.shape(round, pad, gx, F + 0.03, gz, 1.3, 0.04, 1.1);
    k.shape(round, k.paint("#2d2a2a"), gx, F + 1.32, gz, 0.6, 0.08, 0.6);
    k.shape(horn, hornBrass, gx - side * 0.08, F + 1.38, gz, 1.9, 1.5, 1.9, 0.35, 0, side * 0.8);
    // Fireflies.
    const fly = k.glow("#f6f2b0", 2);
    const glowFly = k.basic("#f6f2b0", { map: k.tex.halo(), light: 0.5 });
    k.pulse(glowFly, 0.6, 2.6);
    for (let i = 0; i < (N ? 10 : 22); i++) {
      const x = (r() - 0.5) * E * 3,
        y = F + 0.4 + r() * 2.6,
        z = -4.6 - r() * 5;
      if (Math.abs(x) < E * 0.6 && y > F + 0.9) continue;
      k.drift([x, y, z], () => {
        k.shape(sphere, fly, x, y, z, 0.035, 0.035, 0.035);
        k.shape(patch, glowFly, x, y, z, 0.28, 0.28, 1);
      }, { bob: 0.3, sway: 0.5, period: 6 + r() * 6, phase: i * 0.9 });
    }
    // A ring of reeds along the water's edge.
    const reed = k.paint("#365a47");
    for (let i = 0; i < 18; i++) {
      const x = side * (E * 1.05 + r() * 1.6) * (i % 3 ? 1 : -1),
        z = -5 - r() * 4,
        h = 0.8 + r() * 1.2;
      const lean = (r() - 0.5) * 0.2;
      k.drift([x, F, z], () => k.shape(round, reed, x, F + h / 2, z, 0.03, h, 0.03, 0, 0, lean), {
        tilt: 0.05,
        period: 5 + r() * 3,
        phase: i,
      });
    }
    k.shape(thinRing, k.basic("#d8f0e8", { light: 0.12 }), gx, F + 0.02, gz, 1.8, 1.8, 1.8, Math.PI / 2);
    k.flat(pad, bloom, reed);
    k.lights({ lamp: ["#d8e6f0", 7, [gx * 0.6, 1.2, -4]], key: ["#b4c8e0", 0.75], hemi: ["#6a86a8", "#2a3c36", 1.1] });
  },
};

export function buildScene(room: Room, variant: number, kit: Kit) {
  scenes[room](kit, variant);
}
