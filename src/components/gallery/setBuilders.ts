import * as THREE from "three";
import type { SetId } from "./exhibitSets";
import { gives, type Give, type Touchable } from "./touch";

// Rooms made for individual works. Each sits in the same polygonal hall as the standard
// rooms (back wall 6.18 in front of the visitor, floor -2.05, ceiling 2.65), so the
// corners still join, but its walls, furniture and light come from the work it holds.
// The work's text and media float over the middle of the back wall, so a set keeps its
// detail to the sides, the floor in front, and the band above.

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

export interface Kit {
  shape: Shape;
  /** Architecture that ends at the shared corner between two walls. */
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
  /** The room's lamp hangs from this, and swings with it. */
  hang: (t: Touchable) => void;
  tex: SetTextures;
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
function grain(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number, seed = 97) {
  const pixels = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (1664525 * seed + 1013904223) >>> 0;
    const g = (seed / 4294967296 - 0.5) * amount;
    pixels.data[i] += g;
    pixels.data[i + 1] += g;
    pixels.data[i + 2] += g;
  }
  ctx.putImageData(pixels, 0, 0);
}
function done(c: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createSetTextures() {
  const made = new Map<string, THREE.Texture>();
  function once(key: string, make: () => THREE.Texture) {
    if (!made.has(key)) made.set(key, make());
    return made.get(key)!;
  }
  const tex = {
    /** Painted block or dressed stone, laid in a running bond. */
    blocks: (face: string, mortar: string, cols: number, rows: number) =>
      once(`blocks${face}${mortar}${cols}${rows}`, () => {
        const [c, ctx] = canvas(1024, 512);
        ctx.fillStyle = mortar;
        ctx.fillRect(0, 0, 1024, 512);
        const bw = 1024 / cols,
          bh = 512 / rows;
        let seed = 11;
        for (let r = 0; r < rows; r++)
          for (let i = -1; i <= cols; i++) {
            seed = (1664525 * seed + 1013904223) >>> 0;
            const x = i * bw + (r % 2 ? bw / 2 : 0);
            ctx.fillStyle = face;
            ctx.globalAlpha = 1;
            ctx.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
            ctx.fillStyle = seed % 2 ? "#ffffff" : "#000000";
            ctx.globalAlpha = 0.015 + (seed % 7) * 0.006;
            ctx.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
          }
        ctx.globalAlpha = 1;
        grain(ctx, 1024, 512, 10);
        return done(c);
      }),
    /** Plaster or a floor finish: a flat colour with soft, broad variation. */
    finish: (dark: string, light: string) =>
      once(`finish${dark}${light}`, () => {
        const [c, ctx] = canvas(512, 256);
        ctx.fillStyle = dark;
        ctx.fillRect(0, 0, 512, 256);
        for (const [x, y, r] of [
          [90, 60, 190],
          [300, 140, 230],
          [470, 40, 160],
        ]) {
          const g = ctx.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, light);
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 512, 256);
        }
        grain(ctx, 512, 256, 8);
        return done(c);
      }),
    /** The intake height chart, four to seven feet. */
    chart: () =>
      once("chart", () => {
        const [c, ctx] = canvas(1024, 496);
        ctx.fillStyle = "#d9d5c7";
        ctx.fillRect(0, 0, 1024, 496);
        ctx.fillStyle = "#1d1c1a";
        const top = 30,
          bottom = 470,
          inches = 36;
        for (let i = 0; i <= inches; i++) {
          const y = bottom - ((bottom - top) * i) / inches;
          const major = i % 6 === 0;
          ctx.fillRect(0, y - (major ? 2 : 1), 1024, major ? 4 : 1.5);
          if (major) {
            const ft = 4 + Math.floor(i / 12);
            const label = `${ft}′${i % 12}″`;
            ctx.font = "bold 30px Georgia, serif";
            ctx.fillText(label, 14, y - 8);
            ctx.fillText(label, 1024 - 14 - ctx.measureText(label).width, y - 8);
          }
        }
        grain(ctx, 1024, 496, 16);
        return done(c);
      }),
    /** A chalkboard, cleaned many times: smudges and the ghosts of old lines. */
    chalk: () =>
      once("chalk", () => {
        const [c, ctx] = canvas(1024, 320);
        ctx.fillStyle = "#2c4438";
        ctx.fillRect(0, 0, 1024, 320);
        let seed = 5;
        const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
        for (let i = 0; i < 9; i++) {
          const g = ctx.createRadialGradient(rand() * 1024, rand() * 320, 0, rand() * 1024, rand() * 320, 160);
          g.addColorStop(0, "rgba(220,230,220,.09)");
          g.addColorStop(1, "transparent");
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, 1024, 320);
        }
        ctx.strokeStyle = "rgba(235,240,230,.22)";
        ctx.lineWidth = 3;
        for (let line = 0; line < 6; line++) {
          let x = 60 + rand() * 300;
          const y = 50 + line * 42;
          ctx.beginPath();
          ctx.moveTo(x, y);
          while (x < 380 + rand() * 560) {
            x += 6 + rand() * 14;
            ctx.lineTo(x, y + Math.sin(x * 0.21) * 6 + (rand() - 0.5) * 6);
          }
          ctx.stroke();
        }
        grain(ctx, 1024, 320, 12);
        return done(c);
      }),
    /** An evening sky, zenith at the top of the image, the horizon halfway down. */
    sky: () =>
      once("sky", () => {
        const [c, ctx] = canvas(64, 512);
        const g = ctx.createLinearGradient(0, 0, 0, 512);
        g.addColorStop(0, "#1c2550");
        g.addColorStop(0.28, "#40477e");
        g.addColorStop(0.42, "#7d6690");
        g.addColorStop(0.49, "#c98468");
        g.addColorStop(0.52, "#dba47c");
        g.addColorStop(0.56, "#4a3a4c");
        g.addColorStop(1, "#211a26");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 64, 512);
        return done(c);
      }),
    /** Old striped wallpaper with a small repeating flower. */
    wallpaper: () =>
      once("wallpaper", () => {
        const [c, ctx] = canvas(1024, 512);
        ctx.fillStyle = "#e6d3b2";
        ctx.fillRect(0, 0, 1024, 512);
        for (let x = 0; x < 1024; x += 64) {
          ctx.fillStyle = "#dcc39c";
          ctx.fillRect(x, 0, 22, 512);
          ctx.fillStyle = "#cfb187";
          ctx.fillRect(x + 22, 0, 2, 512);
        }
        ctx.fillStyle = "#b98f68";
        for (let x = 43; x < 1024; x += 64)
          for (let y = 18; y < 512; y += 48) {
            const yy = y + ((x / 64) % 2 ? 24 : 0);
            for (let p = 0; p < 4; p++) {
              ctx.beginPath();
              ctx.arc(x + Math.cos((p * Math.PI) / 2) * 3.4, yy + Math.sin((p * Math.PI) / 2) * 3.4, 2.4, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        grain(ctx, 1024, 512, 9);
        return done(c);
      }),
    /** Amplifier grille cloth. */
    grille: () =>
      once("grille", () => {
        const [c, ctx] = canvas(128, 128);
        ctx.fillStyle = "#3e3a35";
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = "#5c564d";
        ctx.lineWidth = 1.4;
        for (let i = -128; i < 256; i += 5) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + 128, 128);
          ctx.stroke();
        }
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
export type SetTextures = ReturnType<typeof createSetTextures>["tex"];

// ---------------------------------------------------------------- helpers

/** Place parts of one object relative to its own origin, turned `turn` about the vertical. */
function at(k: Kit, x: number, y: number, z: number, turn = 0): Shape {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return (geo, mat, ox, oy, oz, w, h, d, rx = 0, ry = 0, rz = 0) =>
    k.shape(geo, mat, x + ox * c + oz * s, y + oy, z - ox * s + oz * c, w, h, d, rx, turn + ry, rz, "YXZ");
}

function shell(
  k: Kit,
  wall: THREE.Material,
  deck: THREE.Material,
  roof: THREE.Material | null,
  skirting: THREE.Material,
) {
  const { box } = k.geo;
  const { floor, ceiling, back, shellWidth } = k.dims;
  k.surface(box, wall, 0, (ceiling + floor) / 2, back, shellWidth, ceiling - floor, 0.17);
  k.surface(box, deck, 0, floor - 0.065, -4, shellWidth, 0.13, 11);
  if (roof) k.surface(box, roof, 0, ceiling + 0.065, -4, shellWidth, 0.13, 11);
  for (const s of [-1, 1]) k.surface(box, wall, s * (shellWidth / 2 - 0.1), 0.3, -3.8, 0.22, 4.7, 6);
  k.surface(box, skirting, 0, floor + 0.075, back + 0.12, shellWidth, 0.15, 0.08);
  k.flat(wall, deck, ...(roof ? [roof] : []));
}

/** A contact shadow on the floor under furniture. */
function pool(k: Kit, x: number, z: number, w: number, d: number) {
  k.shape(k.geo.patch, k.mats.shade, x, k.dims.floor + 0.012, z, w, d, 1, -Math.PI / 2);
}

function floorGrid(k: Kit, step: number, mat = k.mats.floorLine) {
  const { box } = k.geo;
  const { floor, shellWidth } = k.dims;
  for (let x = -6; x <= 6; x += step) k.surface(box, mat, x, floor + 0.004, -3.8, 0.014, 0.008, 7);
  for (let z = -6; z <= -1; z += step) k.surface(box, mat, 0, floor + 0.005, z, shellWidth, 0.008, 0.014);
  k.flat(mat);
}

function ceilingLights(k: Kit, tube: THREE.Material) {
  const { box } = k.geo;
  const housing = k.paint("#c9cdcd");
  for (const z of [-5.1, -3.3]) {
    k.shape(box, housing, 0, k.dims.ceiling - 0.04, z, 2.4, 0.06, 0.5);
    k.shape(box, tube, 0, k.dims.ceiling - 0.08, z, 2.2, 0.03, 0.36);
  }
  k.flat(tube);
}

function clock(k: Kit, x: number, y: number) {
  const { round, box } = k.geo;
  const z = k.dims.back + 0.13;
  k.shape(round, k.paint("#2b2b2b"), x, y, z - 0.02, 0.58, 0.05, 0.58, Math.PI / 2);
  k.shape(round, k.paint("#f3efe4"), x, y, z + 0.01, 0.5, 0.03, 0.5, Math.PI / 2);
  const hand = k.paint("#1f1f1f");
  k.shape(box, hand, x + 0.05, y + 0.06, z + 0.04, 0.025, 0.17, 0.01, 0, 0, -0.7);
  k.shape(box, hand, x - 0.07, y + 0.02, z + 0.045, 0.02, 0.2, 0.01, 0, 0, 1.25);
}

function chair(k: Kit, x: number, z: number, turn: number, seat: THREE.Material, legs = k.mats.iron, fixed = false) {
  const p = at(k, x, k.dims.floor, z, turn);
  const { box } = k.geo;
  const parts = () => {
    p(box, seat, 0, 0.46, 0, 0.46, 0.05, 0.44);
    p(box, seat, 0, 0.76, -0.2, 0.44, 0.5, 0.045, -0.12);
    for (const lx of [-0.19, 0.19]) for (const lz of [-0.18, 0.18]) p(box, legs, lx, 0.22, lz, 0.035, 0.44, 0.035);
  };
  if (fixed) parts();
  else k.touch(gives.chair, [x, k.dims.floor, z], parts);
}

// ---------------------------------------------------------------- the rooms

const builders: Record<SetId, (k: Kit) => void> = {
  // "Being in Juvie": white block on every side, a bolted steel table, a high window.
  "white-room"(k) {
    const { box, round } = k.geo;
    const { floor: F, back: B, edge: E, narrow: N } = k.dims;
    shell(
      k,
      k.paint("#f6f8f8", k.tex.blocks("#eceeee", "#cfd4d4", 28, 18)),
      k.paint("#ffffff", k.tex.finish("#8e9494", "#b6bbbb")),
      k.paint("#dde1e1"),
      k.paint("#5b6264"),
    );
    ceilingLights(k, k.glow("#f2f8ff", 1.3));
    // A window too high to see out of, on the side of the table.
    const wx = E * (N ? 1.02 : 0.9),
      wy = Math.min(2.02, k.dims.view(B) - 0.42);
    const steel = k.paint("#aab1b3");
    k.shape(box, steel, wx, wy, B + 0.12, 1.2, 0.62, 0.12);
    k.shape(box, k.glow("#dcecf8", 1.05), wx, wy, B + 0.19, 1.02, 0.46, 0.02);
    for (let i = -2; i <= 2; i++) k.shape(box, k.mats.iron, wx + i * 0.2, wy, B + 0.22, 0.035, 0.5, 0.035);
    // The steel door. It is locked: touched, it only rattles in its frame. Everything
    // else here is bolted down.
    const dx = -E * (N ? 1.05 : 1.12);
    k.shape(box, k.paint("#959ea1"), dx, F + 1.22, B + 0.1, 1.24, 2.46, 0.05);
    k.touch(gives.door, [dx, F + 1.15, B + 0.14], () => {
      k.shape(box, k.paint("#c4cacc"), dx, F + 1.15, B + 0.14, 1.04, 2.3, 0.08);
      k.shape(box, k.paint("#2a3236"), dx, F + 1.72, B + 0.185, 0.12, 0.52, 0.01);
      k.shape(box, k.paint("#9aa2a5"), dx, F + 1.02, B + 0.185, 0.42, 0.1, 0.012);
    });
    // A round steel table with fixed stools.
    const tx = E * (N ? 0.7 : 0.8),
      tz = -4.45;
    pool(k, tx, tz, 2.2, 2.0);
    k.shape(round, steel, tx, F + 0.76, tz, 1.15, 0.05, 1.15);
    k.shape(round, steel, tx, F + 0.38, tz, 0.14, 0.76, 0.14);
    k.shape(round, steel, tx, F + 0.02, tz, 0.6, 0.04, 0.6);
    for (const a of [0.5, 2.6, 4.4]) {
      const sx = tx + Math.cos(a) * 0.86,
        sz = tz + Math.sin(a) * 0.86;
      k.shape(round, steel, sx, F + 0.46, sz, 0.38, 0.05, 0.38);
      k.shape(round, steel, sx, F + 0.23, sz, 0.07, 0.46, 0.07);
    }
    k.lights({ lamp: ["#e6efff", 17], key: ["#eaf3ff", 1.15], hemi: ["#eff5ff", "#98a1a6", 1.75] });
  },

  // "The Family That Pays Together": a prison visiting room.
  "visiting-room"(k) {
    const { box } = k.geo;
    const { floor: F, back: B, edge: E, narrow: N, shellWidth: S } = k.dims;
    shell(
      k,
      k.paint("#ffffff", k.tex.blocks("#d8d2b8", "#bdb69b", 28, 18)),
      k.paint("#ffffff", k.tex.finish("#a19a84", "#c6bfa7")),
      k.paint("#e2ded0"),
      k.paint("#4e5c56"),
    );
    const band = k.paint("#7b8e85");
    k.surface(box, band, 0, F + 0.6, B + 0.095, S, 1.2, 0.012);
    k.surface(box, k.paint("#55665e"), 0, F + 1.21, B + 0.1, S, 0.045, 0.02);
    k.flat(band);
    floorGrid(k, 1.2);
    const yellow = k.paint("#d6ae3a");
    k.surface(box, yellow, 0, F + 0.007, -5.45, S, 0.006, 0.09);
    k.flat(yellow);
    ceilingLights(k, k.glow("#fff8ea", 1.1));
    // Two visits: chairs facing across low tables.
    const blue = k.paint("#3f6a95"),
      laminate = k.paint("#cbb792");
    const groups: [number, number][] = N
      ? [[-E * 0.55, -4.4]]
      : [
          [-E * 0.78, -4.35],
          [E * 0.9, -5.05],
        ];
    for (const [x, z] of groups) {
      pool(k, x, z, 2.5, 1.2);
      k.shape(box, laminate, x, F + 0.4, z, 0.8, 0.05, 0.56);
      for (const lx of [-0.34, 0.34]) k.shape(box, k.mats.iron, x + lx, F + 0.19, z, 0.04, 0.38, 0.48);
      chair(k, x - 0.72, z, Math.PI / 2, blue);
      chair(k, x + 0.72, z, -Math.PI / 2, blue);
    }
    // A vending machine glowing at the far right, the way out at the far left.
    const vx = E * (N ? 1.1 : 1.13);
    const v = at(k, vx, F, B + 0.47, 0);
    v(box, k.paint("#7a2e30"), 0, 0.98, 0, 0.95, 1.96, 0.7);
    v(box, k.glow("#f1e2c1", 0.7), -0.12, 1.22, 0.36, 0.6, 1.2, 0.02);
    v(box, k.paint("#2a2324"), 0.33, 1.2, 0.36, 0.17, 0.9, 0.02);
    v(box, k.paint("#2a2324"), -0.12, 0.36, 0.36, 0.6, 0.2, 0.02);
    const dx = -E * (N ? 1.1 : 1.12);
    k.shape(box, k.paint("#6f7b7f"), dx, F + 1.22, B + 0.1, 1.2, 2.46, 0.05);
    k.touch(gives.door, [dx, F + 1.15, B + 0.14], () => {
      k.shape(box, k.paint("#93a0a4"), dx, F + 1.15, B + 0.14, 1.0, 2.3, 0.08);
      k.shape(box, k.glow("#cdd6d8", 0.3), dx, F + 1.65, B + 0.185, 0.42, 0.52, 0.01);
    });
    clock(k, E * (N ? 0 : 0.4), Math.min(2.12, k.dims.view(B) - 0.38));
    k.lights({ lamp: ["#fff4e2", 19], key: ["#fff0d4", 1.3], hemi: ["#fff7e8", "#a39b86", 1.6] });
  },

  // "Please Understand": a classroom, the film shown over the chalkboard.
  classroom(k) {
    const { box } = k.geo;
    const { floor: F, ceiling: C, back: B, edge: E, narrow: N, shellWidth: S } = k.dims;
    const { wood } = k.mats;
    shell(
      k,
      k.paint("#ffffff", k.tex.finish("#cdbf9f", "#ebe0c6")),
      k.paint("#ffffff", k.tex.finish("#9b917b", "#bcb29a")),
      k.paint("#e9e4d6"),
      wood,
    );
    k.surface(box, wood, 0, F + 0.55, B + 0.1, S, 1.1, 0.03);
    floorGrid(k, 0.9);
    const tile = k.paint("#cfc8b5");
    for (let x = -6; x <= 6; x += 1.2) k.surface(box, tile, x, C - 0.004, -3.8, 0.02, 0.01, 7);
    k.flat(tile);
    ceilingLights(k, k.glow("#fffaf0", 0.9));
    // The chalkboard, with its frame and ledge.
    const bw = Math.min(7.2, E * 1.8 + 0.7),
      bh = 2.15,
      by = 0.55;
    k.shape(box, k.paint("#ffffff", k.tex.chalk()), 0, by, B + 0.12, bw, bh, 0.05);
    for (const s of [-1, 1]) {
      k.shape(box, wood, 0, by + s * (bh / 2 + 0.04), B + 0.14, bw + 0.16, 0.08, 0.06);
      k.shape(box, wood, s * (bw / 2 + 0.04), by, B + 0.14, 0.08, bh + 0.16, 0.06);
    }
    k.shape(box, wood, 0, by - bh / 2 - 0.1, B + 0.22, bw, 0.05, 0.16);
    const chalk = k.paint("#f4f1e8");
    for (const x of [-1.6, -1.45, 0.9]) k.shape(box, chalk, x, by - bh / 2 - 0.06, B + 0.24, 0.12, 0.03, 0.03, 0, 0.3);
    if (k.dims.view(B) > 2.4) clock(k, 0, 2.18);
    // Tall windows on one side, a cork board on the other.
    const wx = E * (N ? 1.08 : 1.06);
    k.shape(box, wood, wx, 0.35, B + 0.11, 1.18, 2.72, 0.08);
    k.shape(box, k.glow("#e5eee3", 0.95), wx, 0.35, B + 0.16, 1.02, 2.56, 0.02);
    k.shape(box, wood, wx, 0.35, B + 0.18, 0.05, 2.56, 0.03);
    for (const y of [-0.45, 0.4, 1.2]) k.shape(box, wood, wx, y, B + 0.18, 1.02, 0.05, 0.03);
    const cx = -E * (N ? 1.08 : 1.06);
    k.shape(box, k.paint("#b6895a"), cx, 0.9, B + 0.2, 1.25, 1.05, 0.05);
    const notes = ["#f2e6a7", "#cfe2ec", "#f4d0c4", "#f8f4ea"].map((c) => k.paint(c));
    [
      [-0.32, 1.12, 0.32, 0.4, 0.06],
      [0.18, 1.08, 0.36, 0.3, -0.05],
      [-0.2, 0.66, 0.4, 0.3, 0.03],
      [0.3, 0.67, 0.3, 0.38, -0.08],
    ].forEach(([dx, y, w, h, r], i) =>
      k.touch(gives.note, [cx + dx, y + h / 2 - 0.03, B + 0.235], () =>
        k.shape(box, notes[i], cx + dx, y, B + 0.235, w, h, 0.01, 0, 0, r),
      ),
    );
    // Rows of student desks, facing the board.
    const desk = k.paint("#c9a374", k.mats.timber),
      seat = k.paint("#58717f");
    for (const [z, shift] of [
      [-3.55, 0],
      [-4.5, 0.48],
    ] as const)
      for (let i = -4; i <= 4; i++) {
        const x = i * 0.98 + shift;
        if (Math.abs(x) + 0.36 > k.dims.cornerX * (z + 0.5) / B) continue;
        k.shape(box, desk, x, F + 0.74, z, 0.72, 0.04, 0.48);
        for (const lx of [-0.32, 0.32]) for (const lz of [-0.2, 0.2]) k.shape(box, k.mats.iron, x + lx, F + 0.37, z + lz, 0.03, 0.74, 0.03);
        chair(k, x, z + 0.48, Math.PI, seat);
      }
    k.lights({ lamp: ["#fff2dc", 16], key: ["#fff1d6", 1.3], hemi: ["#f7f3e9", "#a59c88", 1.5] });
  },

  // "Fly": a roof terrace under an evening sky.
  "open-sky"(k) {
    const { box, round, sphere } = k.geo;
    const { floor: F, back: B, edge: E, narrow: N, shellWidth: S } = k.dims;
    k.surface(sphere, k.basic("#ffffff", { map: k.tex.sky(), inside: true }), 0, 0, 0, 56, 56, 56);
    const hills = k.basic("#3a3150");
    for (const [x, z, w, h] of [
      [-15, -25, 20, 5.2],
      [3, -27, 26, 6.6],
      [18, -23, 17, 4.6],
      [-4, -21, 12, 3.4],
    ])
      k.surface(sphere, hills, x, -3.6, z, w, h, 6);
    const birds = k.basic("#2a2233");
    for (const [x, y, z, s] of [
      [-3.2, 4.1, -15, 1],
      [-2.2, 4.6, -16, 0.8],
      [2.6, 5.2, -17, 0.9],
      [4.1, 4.5, -15, 0.7],
      [5.2, 5.6, -18, 0.8],
    ])
      for (const t of [-1, 1])
        k.surface(box, birds, x + t * 0.17 * s, y, z, 0.38 * s, 0.035, 0.03, 0, 0, t * 0.42);
    const parapet = k.paint("#ffffff", k.tex.finish("#9c7a63", "#c49d7e"));
    const top = -0.4;
    k.surface(box, parapet, 0, (top + F) / 2, B, S, top - F, 0.3);
    k.surface(box, k.mats.stone, 0, top + 0.05, B + 0.02, S, 0.1, 0.44);
    const deck = k.paint("#c9a684", k.mats.timber);
    k.surface(box, deck, 0, F - 0.065, -4, S, 0.13, 11);
    for (let z = -6; z <= -1; z += 0.55) k.surface(box, k.mats.floorLine, 0, F + 0.004, z, S, 0.008, 0.012);
    k.flat(parapet, deck, k.mats.floorLine);
    // A string of lights hung between the corner posts.
    const bulb = k.glow("#ffd99c", 1.8);
    // Span the physical posts and keep the bulbs evenly spaced across viewport sizes.
    const span = k.dims.cornerX * (B + 0.4) / B;
    const bulbs = Math.max(8, Math.round(span * 4));
    const hung = N ? 2.58 : 2.42,
      sag = N ? 0.16 : 0.62;
    k.touch(
      gives.string,
      [0, hung, B + 0.4],
      () => {
        let prev: [number, number] | null = null;
        for (let i = 0; i <= bulbs; i++) {
          const x = span * (2 * i / bulbs - 1);
          const y = hung - sag * (1 - (x / span) ** 2);
          k.shape(sphere, bulb, x, y - 0.07, B + 0.4, 0.085, 0.12, 0.085);
          if (prev) {
            const [px, py] = prev;
            k.shape(box, k.mats.iron, (x + px) / 2, (y + py) / 2, B + 0.4, Math.hypot(x - px, y - py), 0.012, 0.012, 0, 0, Math.atan2(y - py, x - px));
          }
          prev = [x, y];
        }
      },
      [0, hung - sag - 0.02, B + 0.4, 2 * span, 0.36, 0.2],
    );
    k.flat(bulb);
    // Speakers on the terrace, and planters along the wall.
    const cab = k.paint("#5e4430", k.mats.timber),
      cone = k.paint("#3a3a39");
    for (const s of [-1, 1]) {
      const x = s * E * 0.95,
        z = -5.2;
      pool(k, x, z, 1.4, 1.2);
      k.shape(box, cab, x, F + 0.8, z, 0.62, 1.6, 0.52);
      for (const [y, d] of [
        [0.55, 0.42],
        [1.15, 0.26],
        [1.42, 0.11],
      ])
        k.shape(round, cone, x, F + y, z + 0.27, d, 0.05, d, Math.PI / 2);
      const px = s * E * 0.5;
      k.shape(box, k.paint("#8c5a3c"), px, top + 0.33, B + 0.18, 0.9, 0.36, 0.34);
      k.touch(gives.rock, [px, top + 0.45, B + 0.18], () =>
        k.shape(sphere, k.paint("#4c6a45"), px, top + 0.62, B + 0.18, 0.95, 0.5, 0.42),
      );
    }
    k.lights({ lamp: ["#ffd3a4", 18], key: ["#ffb57e", 1.6], hemi: ["#a9b8e6", "#7a5c4c", 1.35] });
  },

  // "Sorry Mama": a kitchen table at home, one chair waiting.
  "kitchen-table"(k) {
    const { box, round, sphere, cone } = k.geo;
    const { floor: F, ceiling: C, back: B, edge: E, narrow: N, shellWidth: S } = k.dims;
    const { wood, iron, timber } = k.mats;
    shell(k, k.paint("#ffffff", k.tex.wallpaper()), k.paint("#d4ad88", timber), k.paint("#e6d8c1"), wood);
    k.surface(box, k.paint("#76523e"), 0, F + 0.5, B + 0.1, S, 1.0, 0.03);
    k.surface(box, wood, 0, F + 1.02, B + 0.13, S, 0.06, 0.07);
    const tx = -E * (N ? 0.35 : 0.72),
      tz = -4.35;
    // On narrow screens the lamp hangs higher, clear of the title above the table.
    const shadeY = Math.min(N ? 1.8 : 1.22, k.dims.view(tz) - 0.22);
    const rug = k.paint("#843a30"),
      border = k.paint("#c4975a");
    k.shape(box, border, tx, F + 0.004, tz, 3.3, 0.008, 2.3);
    k.shape(box, rug, tx, F + 0.007, tz, 3.0, 0.01, 2.0);
    k.flat(rug, border);
    pool(k, tx, tz, 2.4, 1.5);
    const table = k.paint("#b98a5f", timber);
    k.shape(box, table, tx, F + 0.78, tz, 1.7, 0.07, 0.95);
    for (const lx of [-0.75, 0.75]) for (const lz of [-0.38, 0.38]) k.shape(box, table, tx + lx, F + 0.38, tz + lz, 0.07, 0.76, 0.07);
    k.shape(box, k.paint("#ece4d2"), tx, F + 0.82, tz, 0.42, 0.012, 0.97);
    const plate = k.paint("#f4efe6"),
      mug = k.paint("#3f6e86");
    for (const s of [-1, 1]) {
      k.shape(round, plate, tx + s * 0.5, F + 0.825, tz + 0.05, 0.36, 0.015, 0.36);
      k.shape(round, mug, tx + s * 0.5 + 0.25, F + 0.88, tz - 0.22, 0.11, 0.13, 0.11);
    }
    // One chair pulled in, one turned out from the table.
    const chairWood = k.paint("#8c6242", timber);
    chair(k, tx - 1.05, tz, Math.PI / 2, chairWood, chairWood);
    chair(k, tx + 1.2, tz + 0.25, -Math.PI / 2 - 0.5, chairWood, chairWood);
    // The lamp left on over the table. Its light swings with it.
    k.hang(
      k.touch(gives.pendant, [tx, C, tz], () => {
        k.shape(round, iron, tx, (C + shadeY + 0.1) / 2, tz, 0.014, C - shadeY - 0.1, 0.014);
        k.shape(cone, k.paint("#d6ac72"), tx, shadeY, tz, 0.62, 0.26, 0.62);
        k.shape(sphere, k.glow("#ffe0a8", 2.2), tx, shadeY - 0.14, tz, 0.13, 0.13, 0.13);
      }),
    );
    // Family photographs.
    const px = E * (N ? 1.04 : 0.98);
    const frame = k.paint("#4a2f22"),
      mat = k.paint("#efe6d3");
    const photos = ["#a2846a", "#7d8c91", "#b49a7a", "#8b7a8e"].map((c) => k.paint(c));
    [
      [0, 1.3, 0.56, 0.7],
      [0.5, 0.55, 0.42, 0.5],
      [-0.34, 0.45, 0.4, 0.36],
      [0.16, 2.02, 0.38, 0.3],
    ].forEach(([dx, y, w, h], i) =>
      k.touch(gives.frame, [px + dx, y + h / 2 + 0.04, B + 0.13], () => {
        k.shape(box, frame, px + dx, y, B + 0.13, w, h, 0.04);
        k.shape(box, mat, px + dx, y, B + 0.155, w - 0.08, h - 0.08, 0.01);
        k.shape(box, photos[i], px + dx, y, B + 0.165, w - 0.2, h - 0.2, 0.01);
      }),
    );
    // A window onto the night, with curtains.
    const wx = -E * (N ? 1.1 : 1.12);
    k.shape(box, wood, wx, 1.0, B + 0.11, 1.15, 1.55, 0.08);
    k.shape(box, k.glow("#243659", 0.55), wx, 1.0, B + 0.16, 0.98, 1.38, 0.02);
    k.shape(box, wood, wx, 1.0, B + 0.18, 0.04, 1.38, 0.03);
    k.shape(box, wood, wx, 1.0, B + 0.18, 0.98, 0.04, 0.03);
    const curtain = k.paint("#b5744b");
    for (const s of [-1, 1])
      k.touch(gives.curtain, [wx + s * 0.64, 1.82, B + 0.26], () =>
        k.shape(box, curtain, wx + s * 0.64, 0.82, B + 0.26, 0.34, 2.0, 0.08),
      );
    k.shape(round, k.mats.brass, wx, 1.86, B + 0.3, 0.03, 1.8, 0.03, 0, 0, Math.PI / 2);
    k.lights({ lamp: ["#ffcf96", 24, [tx, 0.95, tz + 0.2]], key: ["#ffdab0", 0.95], hemi: ["#ffe9cc", "#7a5b46", 1.35] });
  },

  // "Herbert Niccolls Jr.": an old penitentiary records room and its height chart.
  "records-room"(k) {
    const { box, round, sphere, cone } = k.geo;
    const { floor: F, ceiling: C, back: B, edge: E, narrow: N } = k.dims;
    shell(
      k,
      k.paint("#ffffff", k.tex.blocks("#a29d92", "#827d73", 12, 8)),
      k.paint("#ffffff", k.tex.finish("#6a645b", "#8c8579")),
      k.paint("#57524b"),
      k.mats.stone,
    );
    floorGrid(k, 1.5);
    const chart = k.paint("#ffffff", k.tex.chart());
    k.shape(box, chart, N ? 0 : -0.5, 0.3, B + 0.1, 5.8, 2.8, 0.02);
    k.flat(chart);
    // Card cabinets, drawer on drawer.
    const oak = k.paint("#6a4a30", k.mats.timber),
      face = k.paint("#7e593b", k.mats.timber),
      card = k.paint("#e9e1cb");
    const cx = E * (N ? 1.05 : 1.0);
    for (const [dx, h] of [
      [0, 1.6],
      [0.8, 1.3],
    ]) {
      const x = cx + dx;
      k.shape(box, oak, x, F + h / 2, B + 0.36, 0.76, h, 0.56);
      for (let r = 0; r < Math.floor(h / 0.29); r++)
        for (const c of [-1, 1]) {
          const y = F + 0.2 + r * 0.29,
            dx = x + c * 0.17;
          // The drawer's sides are hidden while it is shut, and show as it slides out.
          k.touch(gives.drawer, [dx, y, B + 0.65], () => {
            k.shape(box, face, dx, y, B + 0.65, 0.32, 0.24, 0.025);
            k.shape(box, oak, dx, y - 0.01, B + 0.5, 0.3, 0.2, 0.28);
            k.shape(box, k.mats.brass, dx, y - 0.05, B + 0.67, 0.09, 0.025, 0.03);
            k.shape(box, card, dx, y + 0.05, B + 0.665, 0.11, 0.05, 0.01);
          });
        }
    }
    // One bulb on a cord, above the portrait.
    const bx = N ? 0 : -0.9,
      by = Math.min(1.93, k.dims.view(-5.3) - 0.2);
    k.hang(
      k.touch(gives.pendant, [bx, C, -5.3], () => {
        k.shape(round, k.mats.iron, bx, (C + by) / 2, -5.3, 0.014, C - by, 0.014);
        k.shape(cone, k.paint("#3c3f3d"), bx, by, -5.3, 0.66, 0.26, 0.66);
        k.shape(sphere, k.glow("#fff0cf", 2.4), bx, by - 0.13, -5.3, 0.13, 0.15, 0.13);
      }),
    );
    // A worn bench.
    const bxn = -E * (N ? 0.7 : 0.82);
    pool(k, bxn, -4.7, 2.4, 1.0);
    k.shape(box, oak, bxn, F + 0.47, -4.7, N ? 0.9 : 1.9, 0.09, 0.42);
    for (const o of [-0.4, 0.4]) k.shape(box, oak, bxn + o * (N ? 0.9 : 1.9), F + 0.23, -4.7, 0.08, 0.46, 0.36);
    k.lights({ lamp: ["#fff0d4", 20, [bx, by - 0.4, -4.6]], key: ["#efe2c6", 1.15], hemi: ["#e4ded2", "#5b564d", 1.2] });
  },

  // "Letter to God": a small chapel.
  chapel(k) {
    const { box, round, sphere, patch } = k.geo;
    const { floor: F, ceiling: C, back: B, edge: E, narrow: N, shellWidth: S } = k.dims;
    const pewWood = k.paint("#6b442b", k.mats.timber);
    shell(
      k,
      k.paint("#ffffff", k.tex.finish("#c9bb9d", "#eee2ca")),
      k.paint("#ffffff", k.tex.finish("#7a6e60", "#a19381")),
      k.paint("#4c3627", k.mats.timber),
      pewWood,
    );
    floorGrid(k, 1.1);
    for (const z of [-5.4, -4.15, -2.9]) k.surface(box, k.paint("#4a2f1f", k.mats.timber), 0, C - 0.18, z, S, 0.24, 0.26);
    // Two tall arched windows and the light they let in.
    const frame = k.paint("#6a4a33", k.mats.timber),
      glass = k.glow("#ffe3a8", 1.15);
    const ray = k.basic("#ffe7b5", { light: 0.085 });
    for (const s of [-1, 1]) {
      const wx = s * (N ? E * 1.08 : Math.max(E * 0.97, 2.95));
      k.shape(box, frame, wx, 0.2, B + 0.1, 1.02, 2.3, 0.1);
      k.shape(round, frame, wx, 1.35, B + 0.1, 1.02, 0.1, 1.02, Math.PI / 2);
      k.shape(box, glass, wx, 0.2, B + 0.16, 0.84, 2.16, 0.02);
      k.shape(round, glass, wx, 1.35, B + 0.16, 0.84, 0.02, 0.84, Math.PI / 2);
      k.shape(box, frame, wx, 0.6, B + 0.19, 0.045, 2.6, 0.03);
      for (const y of [-0.4, 0.5]) k.shape(box, frame, wx, y, B + 0.19, 0.84, 0.045, 0.03);
      k.shape(patch, ray, wx * 0.86, -0.72, -4.85, 1.1, 3.64, 1, -0.757);
    }
    k.flat(glass, ray);
    // Pews either side of an aisle.
    for (const z of [-3.45, -4.4])
      for (const s of [-1, 1]) {
        const w = N ? 1.2 : 2.3,
          x = s * (w / 2 + 0.42);
        pool(k, x, z, w + 0.4, 0.9);
        k.shape(box, pewWood, x, F + 0.45, z, w, 0.06, 0.44);
        k.shape(box, pewWood, x, F + 0.8, z + 0.23, w, 0.5, 0.05, -0.1);
        for (const e of [-1, 1]) k.shape(box, pewWood, x + (e * w) / 2, F + 0.44, z + 0.02, 0.06, 0.88, 0.52);
      }
    // Candles burning beside the screen.
    const wax = k.paint("#efe5cf"),
      flame = k.glow("#ffc66a", 2.6);
    for (const s of [-1, 1]) {
      const cx = s * E * (N ? 0.75 : 0.6),
        cz = -5.55;
      k.shape(box, k.mats.brass, cx, F + 0.92, cz, 0.86, 0.04, 0.34);
      for (const lx of [-0.38, 0.38]) k.shape(box, k.mats.brass, cx + lx, F + 0.46, cz, 0.04, 0.92, 0.04);
      for (let i = 0; i < 6; i++) {
        const h = 0.12 + ((i * 5) % 7) * 0.025;
        const x = cx - 0.32 + i * 0.128,
          z = cz + (i % 2 ? 0.07 : -0.07);
        k.shape(round, wax, x, F + 0.94 + h / 2, z, 0.05, h, 0.05);
        // A hand passing the candles makes each flame lean and recover.
        k.touch(
          gives.flame,
          [x, F + 0.94 + h, z],
          () => k.shape(sphere, flame, x, F + 0.97 + h, z, 0.035, 0.075, 0.035),
          [x, F + 0.96 + h / 2 + 0.06, z, 0.128, h + 0.2, 0.2],
        );
      }
    }
    k.flat(flame);
    k.lights({ lamp: ["#ffd7a0", 14], key: ["#ffdcae", 1.25], hemi: ["#ffedd4", "#5d4a3a", 1.12] });
  },

  // The Bridge Music Project still: a rehearsal room.
  "rehearsal-room"(k) {
    const { box, round, sphere } = k.geo;
    const { floor: F, back: B, edge: E, narrow: N } = k.dims;
    shell(
      k,
      k.paint("#ffffff", k.tex.blocks("#cfc1a7", "#b2a48a", 28, 18)),
      k.paint("#ffffff", k.tex.finish("#3c3733", "#55504a")),
      k.paint("#2e2d2c"),
      k.paint("#3a3633"),
    );
    // Acoustic foam either side of the work.
    const foam = k.paint("#3a3d43"),
      ridge = k.paint("#2a2c31");
    for (const s of [-1, 1]) {
      const cx = s * E * (N ? 1.08 : 1.02);
      for (let r = 0; r < 3; r++)
        for (let c = 0; c < 3; c++) {
          const x = cx + (c - 1) * 0.42,
            y = 1.2 + (r - 1) * 0.42;
          k.shape(box, foam, x, y, B + 0.13, 0.38, 0.38, 0.06);
          for (const t of [-0.12, 0, 0.12])
            if ((r + c) % 2) k.shape(box, ridge, x + t, y, B + 0.17, 0.06, 0.36, 0.05);
            else k.shape(box, ridge, x, y + t, B + 0.17, 0.36, 0.06, 0.05);
        }
    }
    const rug = k.paint("#5b3d33"),
      border = k.paint("#a67b4e");
    k.shape(box, border, 0, F + 0.004, -4.5, 4.8, 0.008, 2.6);
    k.shape(box, rug, 0, F + 0.007, -4.5, 4.5, 0.01, 2.3);
    k.flat(rug, border);
    // An amplifier stack.
    const tolex = k.paint("#1d1d1f"),
      knob = k.paint("#d8d0c0");
    const ax = E * (N ? 0.95 : 0.9);
    const amp = at(k, ax, F, B + 0.55, -0.12);
    pool(k, ax, B + 0.6, 1.5, 1.0);
    amp(box, tolex, 0, 0.48, 0, 0.96, 0.96, 0.5);
    amp(box, k.paint("#ffffff", k.tex.grille()), 0, 0.48, 0.26, 0.84, 0.84, 0.02);
    amp(box, tolex, 0, 1.14, 0, 0.96, 0.36, 0.46);
    amp(box, k.mats.brass, 0, 1.14, 0.24, 0.84, 0.13, 0.02);
    for (let i = 0; i < 6; i++) amp(round, knob, -0.33 + i * 0.13, 1.14, 0.26, 0.045, 0.03, 0.045, Math.PI / 2);
    // A guitar waiting on its stand.
    const gx = -E * (N ? 0.62 : 0.8),
      gz = -4.55;
    const g = at(k, gx, F, gz, 0.35);
    pool(k, gx, gz, 1.0, 0.8);
    const body = k.paint("#24312b"),
      neck = k.paint("#3a2a1f"),
      chrome = k.paint("#cfcabe");
    for (const t of [-1, 1]) g(box, k.mats.iron, t * 0.2, 0.22, 0.05, 0.03, 0.46, 0.03, 0, 0, t * 0.35);
    g(box, k.mats.iron, 0, 0.2, -0.12, 0.03, 0.4, 0.03, 0.4);
    // A single-cutaway body: the lower bout, the upper bout, and the waist between. It
    // rocks in its cradle when brushed.
    k.touch(gives.rock, [gx, F + 0.34, gz], () => {
      g(sphere, body, 0, 0.62, 0, 0.66, 0.6, 0.12);
      g(sphere, body, 0.03, 0.93, 0, 0.52, 0.48, 0.12);
      g(sphere, body, 0.02, 0.78, 0, 0.56, 0.36, 0.12);
      g(box, chrome, 0, 0.66, 0.065, 0.2, 0.07, 0.02);
      g(box, chrome, 0, 0.82, 0.065, 0.2, 0.07, 0.02);
      for (const [x, y] of [
        [0.16, 0.48],
        [0.24, 0.56],
        [0.1, 0.4],
        [0.2, 0.38],
      ])
        g(round, k.mats.brass, x, y, 0.07, 0.05, 0.03, 0.05, Math.PI / 2);
      g(box, neck, 0.03, 1.66, 0.01, 0.09, 1.0, 0.05);
      g(box, neck, 0.03, 2.27, 0.01, 0.16, 0.24, 0.04);
      for (const s of [-1, 1]) for (const y of [2.2, 2.28, 2.36]) g(sphere, chrome, 0.03 + s * 0.11, y, 0.01, 0.04, 0.04, 0.04);
    });
    // A microphone on a boom stand.
    if (!N) {
      const mx = E * 0.48,
        mz = -4.35;
      k.shape(round, k.mats.iron, mx, F + 0.02, mz, 0.5, 0.03, 0.5);
      k.shape(round, k.mats.iron, mx, F + 0.78, mz, 0.03, 1.52, 0.03);
      k.touch(gives.boom, [mx, F + 1.54, mz], () => {
        k.shape(box, k.mats.iron, mx - 0.22, F + 1.62, mz, 0.62, 0.025, 0.025, 0, 0, -0.45);
        k.shape(sphere, k.paint("#4b4b4d"), mx - 0.5, F + 1.75, mz, 0.1, 0.1, 0.22, 0, 0.4);
      });
    }
    k.lights({ lamp: ["#fff0d8", 21], key: ["#ffe8c6", 1.4], hemi: ["#fff3e0", "#887a67", 1.45] });
  },
};

export function buildSet(id: SetId, kit: Kit) {
  builders[id](kit);
}
