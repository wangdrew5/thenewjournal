import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Room } from "./exhibits";
import type { SetId } from "./exhibitSets";
import { buildSet, createSetTextures, type Kit } from "./setBuilders";
import { halfFov, hallView } from "./hallCamera";
import { gives, Touchable, type Give } from "./touch";

const distance = 6;
const floor = -2.05;
const ceiling = 2.65;
const palettes = {
  entrance: ["#23483c", "#477363", "#6a5946"],
  poem: ["#263f58", "#557a99", "#4b5660"],
  art: ["#995939", "#d99562", "#9d8469"],
  film: ["#30202b", "#693a48", "#34212a"],
  song: ["#364740", "#6b7659", "#755137"],
} satisfies Record<Room, string[]>;

// A plaster finish with localized pools of wall light. All architecture and furniture
// are meshes. These small material maps carry only surface grain and light falloff.
function finish(dark: string, light: string, wood = false) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 512, 256);
  for (const x of [72, 245, 439]) {
    ctx.save();
    ctx.translate(x, wood ? 148 : 45);
    ctx.scale(0.8, 1.4);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 154);
    g.addColorStop(0, light);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.fillRect(-155, -155, 310, 310);
    ctx.restore();
  }
  const pixels = ctx.getImageData(0, 0, 512, 256);
  let seed = 641;
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 512; x++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const grain =
        (seed / 4294967296 - 0.5) * 9 +
        (wood
          ? 3 * Math.sin(y * 1.2 + Math.sin(x * 0.026 + y * 0.018) * 3)
          : 0);
      const i = (y * 512 + x) * 4;
      for (let j = 0; j < 3; j++) pixels.data[i + j] += grain;
    }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createTheatre(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "low-power",
  });
  renderer.setClearColor("#282a2a");
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.04, 35);
  // Each set keeps its own lights. Its floor, wall and ceiling occupy one
  // sector of the hall. Both sectors render directly into the same depth buffer.
  let view = hallView(1, 1);
  const leftEdge = new THREE.Plane();
  const rightEdge = new THREE.Plane();
  const boundaries = [leftEdge, rightEdge];
  renderer.localClippingEnabled = true;
  const surfaceMaterials = new Map<THREE.Material, THREE.Material>();
  function surfaceMaterial(material: THREE.Material) {
    let surface = surfaceMaterials.get(material);
    if (!surface) {
      surface = material.clone();
      surface.clippingPlanes = boundaries;
      surface.clipShadows = true;
      surfaceMaterials.set(material, surface);
    }
    return surface;
  }
  renderer.autoClear = false;
  function makeSet() {
    const scene = new THREE.Scene();
    const group = new THREE.Group();
    const lamp = new THREE.PointLight(0xffedd7, 23, 18, 2);
    lamp.position.set(0.3, 1.6, 0);
    const key = new THREE.DirectionalLight(0xffe5bc, 1.45);
    key.position.set(-2.8, 3.1, -1.8);
    key.target.position.set(0, -0.7, -5.9);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, {
      left: -7,
      right: 7,
      top: 4,
      bottom: -4.5,
      near: 0.1,
      far: 18,
    });
    key.shadow.normalBias = 0.018;
    key.shadow.bias = -0.0003;
    const hemi = new THREE.HemisphereLight(0xfff4e4, 0xa59d96, 1.55);
    scene.add(group, lamp, key, key.target, hemi);
    return {
      scene,
      group,
      light: key,
      lamp,
      hemi,
      key: "",
      extent: 0,
      shadowDirty: true,
      touches: [] as Touchable[],
    };
  }
  const slots = Array.from({ length: 5 }, makeSet);
  type PlacedRoom = { position: number; slot: number; room: Room; variant: number; set?: SetId };
  let neighbours: PlacedRoom[] = [];
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  function paint(color: string, map?: THREE.Texture) {
    const key = color + (map?.uuid ?? "");
    if (!materials.has(key))
      materials.set(
        key,
        new THREE.MeshStandardMaterial({
          color,
          map: map ?? null,
          roughness: 0.82,
        }),
      );
    return materials.get(key)!;
  }
  const glass = paint("#8aa8af");
  glass.emissive.set("#486774");
  glass.emissiveIntensity = 0.55;
  const maps = Object.fromEntries(
    Object.entries(palettes).map(([kind, colors]) => [
      kind,
      finish(colors[0], colors[1]),
    ]),
  );
  const timber = finish("#553220", "#bc8756", true);
  const wood = paint("#fff4dc", timber),
    brass = paint("#bb9963"),
    iron = paint("#252b2c");
  const stone = paint("#ab9d88"),
    floorLine = paint("#413b36"),
    pilaster = paint("#c9a98a", timber);
  const bulb = paint("#f6dfb2");
  bulb.emissive.set("#ffcf8d");
  bulb.emissiveIntensity = 0.8;
  const setTextures = createSetTextures();
  const glows = new Map<string, THREE.MeshStandardMaterial>();
  function glow(color: string, strength = 1) {
    const key = color + strength;
    if (!glows.has(key)) {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
      m.emissive.set(color);
      m.emissiveIntensity = strength;
      glows.set(key, m);
    }
    return glows.get(key)!;
  }
  const basics = new Map<string, THREE.MeshBasicMaterial>();
  function basic(
    color: string,
    { map, inside, light }: { map?: THREE.Texture; inside?: boolean; light?: number } = {},
  ) {
    const key = [color, map?.uuid, inside, light].join();
    if (!basics.has(key))
      basics.set(
        key,
        new THREE.MeshBasicMaterial({
          color,
          map: map ?? null,
          side: inside ? THREE.BackSide : light ? THREE.DoubleSide : THREE.FrontSide,
          ...(light
            ? { transparent: true, opacity: light, blending: THREE.AdditiveBlending, depthWrite: false }
            : {}),
        }),
      );
    return basics.get(key)!;
  }
  const cone = new THREE.CylinderGeometry(0.18, 0.5, 1, 24);
  const box = new THREE.BoxGeometry(),
    round = new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
  const sphere = new THREE.SphereGeometry(0.5, 20, 12),
    ring = new THREE.TorusGeometry(0.42, 0.065, 10, 42);
  const arch = new THREE.TorusGeometry(1, 0.035, 10, 64, Math.PI);
  const shadeCanvas = document.createElement("canvas");
  shadeCanvas.width = shadeCanvas.height = 96;
  const sc = shadeCanvas.getContext("2d")!;
  const pool = sc.createRadialGradient(48, 48, 1, 48, 48, 47);
  pool.addColorStop(0, "rgba(26,16,9,.66)");
  pool.addColorStop(0.55, "rgba(26,16,9,.32)");
  pool.addColorStop(1, "rgba(26,16,9,0)");
  sc.fillStyle = pool;
  sc.fillRect(0, 0, 96, 96);
  const shadowMap = new THREE.CanvasTexture(shadeCanvas);
  const shade = new THREE.MeshBasicMaterial({
    map: shadowMap,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const patch = new THREE.PlaneGeometry();
  let aspect = 0;
  let lastDraw = 0;
  function clear(group: THREE.Group) {
    group.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry !== box) o.geometry.dispose();
    });
    group.clear();
  }
  // Invisible stand-ins that catch the cursor for things too small to aim at.
  const reach = new THREE.MeshBasicMaterial({ visible: false });
  function build(slot: number, room: Room, variant: number, set?: SetId) {
    const set_ = slots[slot];
    const { group } = set_;
    set_.extent = view.wallAngle / 2;
    slots[slot].shadowDirty = true;
    slots[slot].touches = [];
    clear(group);
    type Batches = Map<THREE.Material, THREE.BufferGeometry[]>;
    const batches: Batches = new Map();
    const architecture: Batches = new Map();
    // Parts of something that gives to the touch are baked into their own group, about
    // its pivot, so it can move on its own.
    let into = batches;
    let pivot: THREE.Vector3 | null = null;
    const loose: { holder: THREE.Group; parts: Batches; touch: Touchable }[] = [];
    // Bake each prop into its room once. Many seats or slats cost one draw per material.
    const matrix = new THREE.Matrix4(),
      rot = new THREE.Quaternion(),
      eul = new THREE.Euler();
    const pos = new THREE.Vector3(),
      size = new THREE.Vector3();
    const propBounds = new THREE.Box3();
    function shape(
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      rx = 0,
      ry = 0,
      rz = 0,
      order: THREE.EulerOrder = "XYZ",
    ) {
      matrix.compose(
        pos.set(x, y, z),
        rot.setFromEuler(eul.set(rx, ry, rz, order)),
        size.set(w, h, d),
      );
      if (into !== architecture) {
        if (!geo.boundingBox) geo.computeBoundingBox();
        propBounds.copy(geo.boundingBox!).applyMatrix4(matrix);
        const reachX = Math.max(Math.abs(propBounds.min.x), Math.abs(propBounds.max.x));
        const extent = Math.atan2(reachX, -propBounds.max.z);
        set_.extent = Math.max(set_.extent, extent + (pivot ? 0.06 : 0));
      }
      if (pivot) matrix.premultiply(shift.makeTranslation(-pivot.x, -pivot.y, -pivot.z));
      const copy = geo.clone().applyMatrix4(matrix);
      const arr = into.get(mat) ?? [];
      arr.push(copy);
      into.set(mat, arr);
    }
    // The halls meet at the edges of their floors and walls. Furniture can cross
    // that line and occlude the neighbouring floor in the shared depth buffer.
    function surface(...args: Parameters<typeof shape>) {
      const previous = into;
      into = architecture;
      shape(...args);
      into = previous;
    }
    const shift = new THREE.Matrix4();
    function touch(
      give: Give,
      at: [number, number, number],
      parts: () => void,
      area?: [number, number, number, number, number, number],
    ) {
      const holder = new THREE.Group();
      const centre = new THREE.Vector3(...at);
      holder.position.copy(centre);
      const own: Batches = new Map();
      into = own;
      pivot = centre;
      parts();
      into = batches;
      pivot = null;
      const touchable = new Touchable(holder, give, centre);
      holder.userData.touch = touchable;
      if (area) {
        const [x, y, z, w, h, d] = area;
        const catcher = new THREE.Mesh(box, reach);
        catcher.position.set(x - centre.x, y - centre.y, z - centre.z);
        catcher.scale.set(w, h, d);
        holder.add(catcher);
      }
      loose.push({ holder, parts: own, touch: touchable });
      return touchable;
    }
    const wall = paint(variant ? "#e6dfd4" : "#ffffff", maps[room]);
    const deck =
      room === "song" || room === "entrance"
        ? paint(room === "song" ? "#c1a082" : "#a29b82", timber)
        : paint(palettes[room][2]);
    const side = variant ? -1 : 1;
    const edge = Math.min(4.1, Math.max(1.19, 2.11 * aspect));
    const narrow = aspect < 1;
    const back = -distance - 0.18;
    const shellWidth = Math.max(14, 6.3 * aspect + 2);
    const portalX = side * (narrow ? edge + 0.18 : edge);
    const portalRadius = narrow ? 0.6 : 0.84;
    const springLine = 0.65;
    const flat = new Set<THREE.Material>();
    set_.lamp.color.set(0xffedd7);
    set_.lamp.intensity = 23;
    set_.lamp.position.set(0.3, 1.6, 0);
    set_.light.color.set(0xffe5bc);
    set_.light.intensity = 1.45;
    set_.hemi.color.set(0xfff4e4);
    set_.hemi.groundColor.set(0xa59d96);
    set_.hemi.intensity = 1.55;
    // Both walls put their half of the post at the same point and orientation.
    const halfAngle = view.wallAngle / 2;
    const cornerX = -back * Math.tan(halfAngle);
    for (const sign of [-1, 1]) {
      const x = sign * cornerX;
      const yaw = -sign * halfAngle;
      surface(box, pilaster, x, (ceiling + floor) / 2, back, 0.4, ceiling - floor, 0.4, 0, yaw);
      for (const y of [floor + 0.2, ceiling - 0.24])
        surface(box, brass, x, y, back, 0.46, 0.05, 0.46, 0, yaw);
      surface(box, pilaster, x, floor + 0.1, back, 0.5, 0.2, 0.5, 0, yaw);
    }
    if (set) {
      const kit: Kit = {
        shape,
        surface,
        paint,
        glow,
        basic,
        flat: (...mats) => mats.forEach((m) => flat.add(m)),
        touch,
        hang: (t) => {
          t.carry = { offset: new THREE.Vector3(), light: set_.lamp };
        },
        tex: setTextures.tex,
        geo: { box, round, sphere, patch, cone },
        mats: { wood, brass, iron, stone, shade, floorLine, timber },
        dims: {
          floor,
          ceiling,
          back,
          edge,
          narrow,
          shellWidth,
          cornerX,
          view: (z) => -z * Math.tan(halfFov(aspect)),
        },
        lights({ lamp, key, hemi }) {
          if (lamp) {
            set_.lamp.color.set(lamp[0]);
            set_.lamp.intensity = lamp[1];
            if (lamp[2]) set_.lamp.position.set(...lamp[2]);
          }
          if (key) {
            set_.light.color.set(key[0]);
            set_.light.intensity = key[1];
          }
          if (hemi) {
            set_.hemi.color.set(hemi[0]);
            set_.hemi.groundColor.set(hemi[1]);
            set_.hemi.intensity = hemi[2];
          }
        },
      };
      buildSet(set, kit);
      flat.add(shade);
    } else {
    if (room === "art") {
      // The opening passes through the wall and into a second, daylit bay.
      const outline = new THREE.Shape();
      outline.moveTo(-shellWidth / 2, floor);
      outline.lineTo(portalX - portalRadius, floor);
      outline.lineTo(portalX - portalRadius, springLine);
      outline.absarc(portalX, springLine, portalRadius, Math.PI, 0, true);
      outline.lineTo(portalX + portalRadius, floor);
      outline.lineTo(shellWidth / 2, floor);
      outline.lineTo(shellWidth / 2, ceiling);
      outline.lineTo(-shellWidth / 2, ceiling);
      outline.closePath();
      const portal = new THREE.ExtrudeGeometry(outline, {
        depth: 0.26,
        bevelEnabled: false,
        curveSegments: 24,
      });
      const vertices = portal.attributes.position;
      for (let i = 0; i < vertices.count; i++)
        portal.attributes.uv.setXY(
          i,
          vertices.getX(i) / shellWidth + 0.5,
          (vertices.getY(i) - floor) / (ceiling - floor),
        );
      portal.setIndex(Array.from({ length: vertices.count }, (_, i) => i));
      surface(portal, wall, 0, 0, back - 0.18, 1, 1, 1);
      portal.dispose();
      const plaster = paint("#d2b398");
      surface(box, plaster, portalX, 0.22, back - 2.7, 3.6, 4.8, 0.12);
      for (const s of [-1, 1])
        surface(
          box,
          plaster,
          portalX + s * (portalRadius + 0.16),
          0.15,
          back - 1.4,
          0.15,
          4.55,
          2.82,
        );
      surface(
        box,
        stone,
        portalX,
        floor + 0.1,
        back - 1.1,
        2 * portalRadius,
        0.2,
        2.45,
      );
      surface(
        box,
        brass,
        portalX,
        floor + 0.21,
        back - 2.2,
        2 * portalRadius,
        0.025,
        0.1,
      );
    } else {
      surface(
        box,
        wall,
        0,
        (ceiling + floor) / 2,
        back,
        shellWidth,
        ceiling - floor,
        0.17,
      );
    }
    const roof = paint(palettes[room][0]);
    surface(box, deck, 0, floor - 0.065, -4, shellWidth, 0.13, 11);
    surface(box, roof, 0, ceiling + 0.065, -4, shellWidth, 0.13, 11);
    // Side returns and trim extend toward the visitor, enclosing each lit stage.
    for (const sign of [-1, 1]) {
      surface(box, wall, sign * (shellWidth / 2 - 0.1), 0.3, -3.8, 0.22, 4.7, 6);
    }
    if (room !== "art") {
      surface(box, wood, 0, floor + 0.085, back + 0.12, shellWidth, 0.17, 0.1);
      surface(box, brass, 0, floor + 0.18, back + 0.12, shellWidth, 0.018, 0.085);
    }
    // Use broad floor sections. Fine, closely spaced lines shimmer while moving.
    if (room === "art" || room === "poem") {
      for (const x of [-4.8, -2.4, 0, 2.4, 4.8])
        surface(box, floorLine, x, floor + 0.004, -3.8, 0.014, 0.008, 7);
      for (const z of [-4.8, -2.6])
        surface(box, floorLine, 0, floor + 0.005, z, shellWidth, 0.008, 0.014);
    }
    function bench(x: number, z: number, w: number) {
      shape(patch, shade, x, floor + 0.012, z, w * 1.37, 1.05, 1, -Math.PI / 2);
      shape(box, wood, x, floor + 0.49, z, w, 0.13, 0.46);
      for (const o of [-0.37, 0.37])
        shape(box, iron, x + o * w, floor + 0.22, z, 0.09, 0.44, 0.33);
    }
    if (room === "entrance") {
      const span = Math.min(3.9, edge * 0.93);
      const domeBase = narrow ? -0.1 : -0.78;
      shape(arch, brass, 0, domeBase, back + 0.16, span, 2.16, 1);
      shape(arch, wood, 0, domeBase, back + 0.12, span + 0.14, 2.25, 1);
      for (const s of [-1, 1]) {
        shape(
          box,
          brass,
          s * span,
          (domeBase + floor) / 2,
          back + 0.16,
          0.045,
          domeBase - floor,
          0.07,
        );
        for (let i = 0; i < 7; i++)
          shape(
            box,
            wood,
            s * (span + 0.24 + i * 0.14),
            0.17,
            back + 0.12,
            0.07,
            4.45,
            0.15,
          );
        const x = s * edge * (narrow ? 0.92 : 0.78),
          z = -4.82;
        shape(patch, shade, x, floor + 0.012, z, 1.64, 1.25, 1, -Math.PI / 2);
        shape(box, stone, x, floor + 0.49, z, 0.63, 0.98, 0.64);
        shape(box, brass, x, floor + 0.99, z, 0.67, 0.036, 0.68);
        // The brass rings turn on their stones when brushed.
        if (s === 1) {
          touch(gives.spin, [x, floor + 1.51, z], () =>
            shape(ring, brass, x, floor + 1.51, z, 0.92, 1.27, 0.9, 0, 0.25, -0.22),
          );
          shape(sphere, stone, x - 0.045, floor + 1.21, z, 0.35, 0.35, 0.35);
        } else {
          shape(sphere, stone, x, floor + 1.28, z, 0.58, 0.58, 0.58);
          touch(gives.spin, [x, floor + 1.64, z], () =>
            shape(ring, brass, x, floor + 1.64, z, 0.82, 0.82, 0.82, 0.36, -0.28, 0),
          );
        }
      }
    } else if (room === "poem") {
      // A window seat sits opposite a recessed bookcase beneath the low beams.
      const x = -(narrow ? edge + 0.5 : edge) * side;
      const blueOak = paint("#344858"),
        fabric = paint("#708087");
      shape(box, blueOak, x, 0.53, back + 0.18, 1.94, 3.02, 0.3);
      shape(box, glass, x, 0.81, back + 0.34, 1.76, 2.24, 0.05);
      for (const dx of [-0.55, 0, 0.55])
        shape(box, blueOak, x + dx, 0.81, back + 0.4, 0.046, 2.24, 0.065);
      shape(box, blueOak, x, 0.98, back + 0.4, 1.76, 0.06, 0.065);
      shape(box, wood, x, -0.38, back + 0.38, 2.1, 0.12, 0.68);
      shape(box, blueOak, x, floor + 0.48, back + 0.52, 2.04, 0.96, 0.88);
      shape(box, fabric, x, floor + 1.02, back + 0.56, 1.96, 0.13, 0.82);
      const shelfX = (narrow ? edge + 0.29 : edge * 0.94) * side;
      const shelfWidth = narrow ? 1.12 : 1.65;
      shape(
        box,
        paint("#3b3733"),
        shelfX,
        0.08,
        back + 0.14,
        shelfWidth,
        3.5,
        0.2,
      );
      for (const s of [-1, 1])
        shape(
          box,
          wood,
          shelfX + (s * shelfWidth) / 2,
          0.08,
          back + 0.34,
          0.09,
          3.65,
          0.56,
        );
      const bindings = [
        "#8c6551",
        "#596e70",
        "#b19c75",
        "#736750",
        "#797687",
        "#586556",
      ].map((c) => paint(c));
      for (let shelf = 0; shelf < 5; shelf++) {
        const y = -1.66 + shelf * 0.69;
        shape(box, wood, shelfX, y, back + 0.34, shelfWidth + 0.1, 0.075, 0.58);
        const count = narrow ? 5 : 8;
        for (let i = 0; i < count; i++) {
          const h = 0.32 + ((i * 3 + shelf * 5) % 7) * 0.034;
          shape(
            box,
            bindings[(i + shelf * 2) % bindings.length],
            shelfX - shelfWidth * 0.43 + i * 0.177,
            y + h / 2 + 0.042,
            back + 0.39,
            0.14,
            h,
            0.25,
            0,
            0.035 * (i % 3),
            i === count - 1 ? -0.12 : 0,
          );
        }
      }
      for (const z of [-5.5, -3.85])
        surface(box, blueOak, 0, ceiling - 0.42, z, shellWidth, 0.28, 0.28);
      const lampX = x + side * 0.4;
      touch(gives.pendant, [lampX, 2.23, back + 1.1], () => {
        shape(round, brass, lampX, 1.91, back + 1.1, 0.035, 0.64, 0.035);
        shape(sphere, paint("#bfab83"), lampX, 1.53, back + 1.1, 0.48, 0.22, 0.48);
        shape(round, bulb, lampX, 1.44, back + 1.1, 0.36, 0.03, 0.36);
      });
    } else if (room === "art") {
      const limestone = paint("#bdac94");
      // Stepped stone footing and cross-light from the sawtooth roof.
      shape(
        arch,
        limestone,
        portalX,
        springLine,
        back + 0.12,
        portalRadius,
        portalRadius,
        2.4,
      );
      for (const s of [-1, 1])
        shape(
          box,
          limestone,
          portalX + s * portalRadius,
          (springLine + floor) / 2,
          back + 0.12,
          0.065,
          springLine - floor,
          0.16,
        );
      for (const z of [-5.55, -4.1, -2.7]) {
        surface(box, limestone, 0, 2.11, z, shellWidth, 0.14, 0.2);
        surface(box, glass, 0, 2.31, z - 0.29, shellWidth, 0.08, 0.59, -0.44);
      }
      const benchX = -side * edge * 0.75;
      shape(
        box,
        limestone,
        benchX,
        floor + 0.13,
        -4.72,
        narrow ? 1.1 : 2.65,
        0.26,
        0.9,
      );
      bench(benchX, -4.72, narrow ? 0.85 : 2.12);
      shape(
        box,
        brass,
        0,
        1.73,
        back + 0.14,
        Math.min(edge * 1.5, 6.4),
        0.025,
        0.06,
      );
    } else if (room === "film") {
      const velvet = paint("#7a2939");
      for (const s of [-1, 1]) {
        const curtain = new THREE.PlaneGeometry(2, 4.56, 54, 8);
        const pts = curtain.attributes.position;
        for (let i = 0; i < pts.count; i++) {
          const x = pts.getX(i),
            y = pts.getY(i);
          pts.setZ(i, 0.14 * Math.cos(x * 19 + y * 0.15));
        }
        curtain.computeVertexNormals();
        shape(curtain, velvet, s * (edge + 0.78), 0.26, back + 0.3, 1, 1, 1);
        curtain.dispose();
      }
      // A raised apron, scalloped valance and a central aisle define the stage opening.
      const stageWidth = Math.min(9.5, edge * 2.05 + 0.6);
      const pelmet = new THREE.PlaneGeometry(stageWidth, 0.55, 96, 6);
      const points = pelmet.attributes.position;
      for (let i = 0; i < points.count; i++) {
        const x = points.getX(i),
          y = points.getY(i),
          u = x / stageWidth + 0.5;
        points.setY(
          i,
          y - (0.27 - y) * 0.5 * Math.abs(Math.sin(u * Math.PI * 3)),
        );
        points.setZ(i, 0.06 * Math.cos(u * Math.PI * 32));
      }
      pelmet.computeVertexNormals();
      shape(pelmet, velvet, 0, 1.96, -5.55, 1, 1, 1);
      pelmet.dispose();
      shape(box, brass, 0, 2.2, -5.54, stageWidth + 0.22, 0.07, 0.14);
      const apron = paint("#54342d");
      shape(box, apron, 0, floor + 0.16, -5.4, stageWidth, 0.32, 1.5);
      shape(box, brass, 0, floor + 0.3, -4.66, stageWidth, 0.035, 0.035);
      for (const s of [-1, 1]) {
        shape(
          box,
          apron,
          s * (stageWidth / 2 + 0.1),
          0.13,
          -5.56,
          0.2,
          4.05,
          0.57,
        );
        shape(
          box,
          brass,
          s * (stageWidth / 2 + 0.1),
          0.13,
          -5.25,
          0.055,
          4.05,
          0.06,
        );
      }
      for (const z of [-4.15, -3.38]) {
        for (let i = -4; i <= 4; i++) {
          if (i === 0) continue;
          const x = i * 0.68 + (z < -4 ? 0.1 : 0);
          shape(box, iron, x, floor + 0.18, z, 0.14, 0.36, 0.3);
          shape(box, velvet, x, floor + 0.42, z, 0.54, 0.12, 0.52);
          shape(
            box,
            velvet,
            x,
            floor + 0.62,
            z + 0.17,
            0.55,
            0.46,
            0.13,
            -0.12,
          );
          shape(sphere, velvet, x, floor + 0.83, z + 0.18, 0.55, 0.13, 0.145);
          shape(box, wood, x + 0.285, floor + 0.57, z + 0.01, 0.055, 0.08, 0.4);
        }
      }
    } else {
      // An analogue control desk with tape reels and a suspended acoustic canopy.
      const deskX = -(narrow ? 0.22 : edge * 0.44) * side;
      const deskZ = narrow ? -4.72 : -4.55;
      const boardWidth = narrow ? 1.32 : 2.15;
      shape(box, wood, deskX, floor + 0.42, deskZ, boardWidth, 0.68, 0.66);
      shape(
        box,
        iron,
        deskX,
        floor + 0.81,
        deskZ,
        boardWidth + 0.16,
        0.13,
        0.78,
        -0.16,
      );
      const deckX = deskX - 0.22 * side;
      shape(
        box,
        paint("#a89d85"),
        deckX,
        floor + 1.08,
        deskZ - 0.14,
        0.88,
        0.59,
        0.14,
        -0.13,
      );
      for (const x of [-0.22, 0.22]) {
        shape(
          round,
          iron,
          deckX + x,
          floor + 1.17,
          deskZ - 0.03,
          0.33,
          0.05,
          0.33,
          Math.PI / 2,
        );
        shape(
          round,
          paint("#b9a78b"),
          deckX + x,
          floor + 1.17,
          deskZ + 0.007,
          0.28,
          0.03,
          0.28,
          Math.PI / 2,
        );
        for (let i = 0; i < 3; i++) {
          const angle = (i * Math.PI * 2) / 3;
          shape(
            round,
            iron,
            deckX + x + 0.075 * Math.cos(angle),
            floor + 1.17 + 0.075 * Math.sin(angle),
            deskZ + 0.027,
            0.074,
            0.018,
            0.074,
            Math.PI / 2,
          );
        }
      }
      const acoustic = paint("#605c4c");
      for (const z of [-5.5, -4.65, -3.78]) {
        shape(box, acoustic, 0, 2.04, z, edge * 1.68, 0.16, 0.46, 0, 0, 0.035);
        for (const x of [-edge * 0.55, edge * 0.55])
          shape(round, iron, x, 2.37, z, 0.024, 0.65, 0.024);
      }
      for (const s of [-1, 1]) {
        for (let i = 0; i < 7; i++)
          shape(
            box,
            wood,
            s * (edge + 0.42 + i * 0.23),
            0.19,
            back + 0.14,
            0.13,
            4.42,
            0.14,
          );
        const x = s * edge * (narrow ? 1 : 0.88),
          z = -5.25;
        shape(patch, shade, x, floor + 0.012, z, 1.4, 1.18, 1, -Math.PI / 2);
        shape(box, wood, x, floor + 0.96, z, 0.66, 1.9, 0.56);
        shape(box, iron, x, floor + 0.96, z + 0.29, 0.55, 1.73, 0.022);
        for (const [y, diam] of [
          [0.68, 0.44],
          [1.34, 0.29],
          [1.65, 0.12],
        ]) {
          shape(
            round,
            paint("#636154"),
            x,
            floor + y,
            z + 0.32,
            diam,
            0.056,
            diam,
            Math.PI / 2,
          );
          shape(
            round,
            iron,
            x,
            floor + y,
            z + 0.36,
            diam * 0.78,
            0.04,
            diam * 0.78,
            Math.PI / 2,
          );
          shape(
            sphere,
            paint("#393a3b"),
            x,
            floor + y,
            z + 0.4,
            diam * 0.33,
            diam * 0.33,
            0.08,
          );
        }
      }
    }
      flat.add(wall).add(deck).add(shade).add(floorLine).add(bulb).add(roof);
    }
    function bake(into: THREE.Group, parts: Batches, bounded = false) {
      for (const [mat, geos] of parts) {
        const merged = mergeGeometries(geos);
        if (merged) {
          const mesh = new THREE.Mesh(merged, bounded ? surfaceMaterial(mat) : mat);
          const unlit = mat instanceof THREE.MeshBasicMaterial;
          mesh.castShadow = !flat.has(mat) && !unlit;
          mesh.receiveShadow = mat !== shade && !unlit;
          into.add(mesh);
        }
        geos.forEach((g) => g.dispose());
      }
    }
    bake(group, architecture, true);
    bake(group, batches);
    for (const { holder, parts, touch } of loose) {
      bake(holder, parts);
      group.add(holder);
      // A lamp hung from something that swings goes with it. The set places the lamp
      // last, so this is where it hangs at rest.
      touch.carry?.offset.copy(touch.carry.light.position).sub(touch.pivot);
      set_.touches.push(touch);
    }
  }
  let current = 0;
  function aim(lean: number) {
    camera.rotation.y = -lean * view.wallAngle;
    camera.updateMatrixWorld();
  }
  function draw(turn: number) {
    current = turn;
    lastDraw = performance.now();
    if (touchOn) settle(lastDraw);
    renderer.clear();
    // Keep projecting furniture crossing the corner, even at the two ends of
    // the turn. Only skip a room when everything in it is outside the view.
    const halfFovX = (view.visibleRange - 0.5) * view.wallAngle;
    for (const { position, slot } of neighbours) {
      const lean = turn - position;
      const set = slots[slot];
      if (Math.abs(lean) * view.wallAngle > halfFovX + set.extent) continue;
      aim(lean);
      renderer.shadowMap.needsUpdate = set.shadowDirty;
      renderer.render(set.scene, camera);
      set.shadowDirty = false;
    }
  }

  // ---- touch
  let touchOn = false;
  let pointer: { x: number; y: number; speed: number; poke: boolean } | null = null;
  /** What the cursor rests on now, so a brush pushes once on the way in. */
  let under: Touchable | null = null;
  let lastSettle = 0;
  let loop = 0;
  const caster = new THREE.Raycaster();
  const aimAt = new THREE.Vector2();
  function settle(now: number) {
    const dt = Math.min(1 / 30, Math.max(0, (now - lastSettle) / 1000));
    lastSettle = now;
    for (const set of slots) {
      let stirred = false;
      for (const t of set.touches)
        if (t.moving) {
          t.step(dt);
          stirred = true;
        }
      // Shadows follow what moved.
      if (stirred) set.shadowDirty = true;
    }
  }
  function probe() {
    const p = pointer;
    pointer = null;
    // Only the room the visitor stands in can be touched, and only while still.
    if (!p || current !== Math.round(current)) {
      under = null;
      return;
    }
    const room = neighbours.find((r) => r.position === current);
    if (!room) return;
    const set = slots[room.slot];
    aim(0);
    caster.setFromCamera(aimAt.set(p.x, p.y), camera);
    const hits = caster.intersectObject(set.group, true);
    let found: Touchable | null = null;
    for (const hit of hits) {
      const m = (hit.object as THREE.Mesh).material as THREE.Material;
      // Light and soft shadow are not surfaces.
      if (m.transparent) continue;
      for (let o: THREE.Object3D | null = hit.object; o && o !== set.group; o = o.parent)
        if (o.userData.touch) found = o.userData.touch as Touchable;
      break;
    }
    if (found) {
      if (p.poke || found !== under) found.push(p.speed, 1);
      else if (p.speed > 0.05) found.push(p.speed, 0.05);
      // Brushing it starts it moving now, before the next frame.
      found.step(0);
    }
    under = found;
  }
  function wake() {
    if (!loop) loop = requestAnimationFrame(tick);
  }
  function tick(time: number) {
    loop = 0;
    if (pointer) probe();
    const stirring = slots.some((s) => s.touches.some((t) => t.moving));
    // The hall's own clock may already have drawn this frame, moving things with it.
    if (stirring) {
      if (lastDraw < time) draw(current);
      else settle(performance.now());
    }
    if (stirring || pointer) wake();
  }
  return {
    resize(w: number, h: number) {
      const next = w / h;
      const nextView = hallView(w, h);
      if (Math.abs(next - aspect) > 0.015 || nextView.wallAngle !== view.wallAngle)
        slots.forEach((s) => {
          s.key = "";
        });
      aspect = next;
      camera.aspect = next;
      view = nextView;
      const halfAngle = view.wallAngle / 2;
      leftEdge.normal.set(Math.cos(halfAngle), 0, -Math.sin(halfAngle));
      rightEdge.normal.set(-Math.cos(halfAngle), 0, -Math.sin(halfAngle));
      camera.fov = THREE.MathUtils.radToDeg(view.verticalFov);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.setSize(w, h, false);
    },
    rooms(rooms: PlacedRoom[]) {
      neighbours = rooms;
      for (const { slot, room, variant, set } of rooms) {
        const key = room + variant + (set ?? "");
        if (slots[slot].key !== key) {
          build(slot, room, variant, set);
          slots[slot].key = key;
        }
      }
    },
    draw,
    /** Let things in the room give to the cursor, or keep them still. */
    setTouch(enabled: boolean) {
      if (touchOn === enabled) return;
      touchOn = enabled;
      lastSettle = performance.now();
      if (enabled) return;
      cancelAnimationFrame(loop);
      loop = 0;
      under = null;
      pointer = null;
      let changed = false;
      for (const set of slots) {
        for (const item of set.touches) {
          if (!item.moving) continue;
          item.x = item.rest;
          item.v = 0;
          item.apply();
          set.shadowDirty = true;
          changed = true;
        }
      }
      if (changed) draw(current);
    },
    /** The cursor moved over the stage: where it is (clip space) and how fast it went. */
    hover(x: number, y: number, speed: number) {
      if (!touchOn) return;
      pointer = { x, y, speed, poke: false };
      wake();
    },
    /** A tap on a touch screen nudges what is under the finger. */
    poke(x: number, y: number) {
      if (!touchOn) return;
      pointer = { x, y, speed: 0.9, poke: true };
      wake();
    },
    leave() {
      under = null;
      pointer = null;
    },
    dispose() {
      cancelAnimationFrame(loop);
      reach.dispose();
      for (const s of slots) clear(s.group);
      surfaceMaterials.forEach((m) => m.dispose());
      materials.forEach((m) => m.dispose());
      glows.forEach((m) => m.dispose());
      basics.forEach((m) => m.dispose());
      setTextures.dispose();
      cone.dispose();
      Object.values(maps).forEach((t) => t.dispose());
      timber.dispose();
      for (const geo of [box, round, sphere, ring, arch, patch]) geo.dispose();
      shade.dispose();
      shadowMap.dispose();
      slots.forEach((s) => s.light.shadow.dispose());
      renderer.dispose();
    },
  };
}
