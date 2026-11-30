import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Room } from "./exhibits";
import { buildScene, createDreamTextures, type Drift, type Kit } from "./dreamScenes";
import { halfFov, hallView } from "./hallCamera";
import { Touchable, type Give } from "./touch";

type Floater = { holder: THREE.Group; motion: Drift; base: THREE.Vector3 };

const distance = 6;
const floor = -2.05;
const ceiling = 2.65;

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
      floaters: [] as Floater[],
    };
  }
  const slots = Array.from({ length: 5 }, makeSet);
  type PlacedRoom = { position: number; slot: number; room: Room; variant: number };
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
  const timber = finish("#553220", "#bc8756", true);
  const wood = paint("#fff4dc", timber),
    brass = paint("#bb9963"),
    iron = paint("#252b2c");
  const stone = paint("#ab9d88"),
    floorLine = paint("#413b36"),
    column = paint("#e4dcea");
  const dreamTextures = createDreamTextures();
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
  const sphere = new THREE.SphereGeometry(0.5, 20, 12);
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
  function build(slot: number, room: Room, variant: number) {
    const set_ = slots[slot];
    const { group } = set_;
    set_.extent = view.wallAngle / 2;
    slots[slot].shadowDirty = true;
    slots[slot].touches = [];
    slots[slot].floaters = [];
    clear(group);
    type Batches = Map<THREE.Material, THREE.BufferGeometry[]>;
    const batches: Batches = new Map();
    const architecture: Batches = new Map();
    // Parts of something that gives to the touch are baked into their own group, about
    // its pivot, so it can move on its own.
    let into = batches;
    let pivot: THREE.Vector3 | null = null;
    const loose: { holder: THREE.Group; parts: Batches; touch: Touchable }[] = [];
    const floaters: { holder: THREE.Group; parts: Batches; motion: Drift; base: THREE.Vector3 }[] = [];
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
    const edge = Math.min(4.1, Math.max(1.19, 2.11 * aspect));
    const narrow = aspect < 1;
    const back = -distance - 0.18;
    const shellWidth = Math.max(14, 6.3 * aspect + 2);
    const flat = new Set<THREE.Material>();
    set_.lamp.color.set(0xffedd7);
    set_.lamp.intensity = 23;
    set_.lamp.position.set(0.3, 1.6, 0);
    set_.light.color.set(0xffe5bc);
    set_.light.intensity = 1.45;
    set_.hemi.color.set(0xfff4e4);
    set_.hemi.groundColor.set(0xa59d96);
    set_.hemi.intensity = 1.55;
    // Pale columns stand where two scenes meet, both scenes drawing their half of each.
    const halfAngle = view.wallAngle / 2;
    const cornerX = -back * Math.tan(halfAngle);
    for (const sign of [-1, 1]) {
      const x = sign * cornerX;
      const yaw = -sign * halfAngle;
      surface(round, column, x, (ceiling + floor) / 2 + 0.6, back, 0.42, ceiling - floor + 1.2, 0.42, 0, yaw);
      for (const y of [floor + 0.22, ceiling + 0.9])
        surface(box, brass, x, y, back, 0.5, 0.06, 0.5, 0, yaw);
      surface(box, column, x, floor + 0.1, back, 0.56, 0.2, 0.56, 0, yaw);
    }
    const kit: Kit = {
      shape,
      surface,
      paint,
      glow,
      basic,
      flat: (...mats) => mats.forEach((m) => flat.add(m)),
      touch,
      flow(texture, u, v = 0) {
        texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
        texture.needsUpdate = true;
        flows.set(texture, [u, v]);
      },
      pulse(material, amount, period) {
        const glowing = material instanceof THREE.MeshStandardMaterial;
        const base = pulses.get(material)?.base ?? (glowing ? material.emissiveIntensity : material.opacity);
        pulses.set(material, { base, amount, period, glowing });
      },
      drift(at, parts, motion) {
        const holder = new THREE.Group();
        const centre = new THREE.Vector3(...at);
        holder.position.copy(centre);
        const own: Batches = new Map();
        into = own;
        pivot = centre;
        parts();
        into = batches;
        pivot = null;
        floaters.push({ holder, parts: own, motion, base: centre.clone() });
      },
      tex: dreamTextures.tex,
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
    buildScene(room, variant, kit);
    flat.add(shade).add(column);
    function bake(into: THREE.Group, parts: Batches, bounded = false, still = true) {
      for (const [mat, geos] of parts) {
        const merged = mergeGeometries(geos);
        if (merged) {
          const mesh = new THREE.Mesh(merged, bounded ? surfaceMaterial(mat) : mat);
          const unlit = mat instanceof THREE.MeshBasicMaterial;
          // Things that float cast no shadow, so drifting never asks for new shadows.
          mesh.castShadow = still && !flat.has(mat) && !unlit;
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
    for (const { holder, parts, motion, base } of floaters) {
      bake(holder, parts, false, false);
      group.add(holder);
      set_.floaters.push({ holder, motion, base });
    }
  }
  let current = 0;
  function aim(lean: number) {
    camera.rotation.y = -lean * view.wallAngle;
    camera.updateMatrixWorld();
  }
  // ---- drift
  let ambientOn = false;
  const startedAt = performance.now();
  // Shared by every scene that uses them, so they move once a frame wherever they appear.
  const flows = new Map<THREE.Texture, [number, number]>();
  const pulses = new Map<THREE.Material, { base: number; amount: number; period: number; glowing: boolean }>();
  function float(now: number, still = false) {
    const t = (now - startedAt) / 1000;
    for (const [texture, [u, v]] of flows) texture.offset.set(still ? 0 : (u * t) % 1, still ? 0 : (v * t) % 1);
    for (const [material, p] of pulses) {
      const value = still ? p.base : p.base * (1 + p.amount * Math.sin((2 * Math.PI * t) / p.period));
      if (p.glowing) (material as THREE.MeshStandardMaterial).emissiveIntensity = value;
      else material.opacity = value;
    }
    for (const set of slots)
      for (const { holder, motion: m, base } of set.floaters) {
        const a = still ? 0 : (2 * Math.PI * t) / m.period + (m.phase ?? 0);
        const span = m.span ?? 1;
        // Held still, each rising thing rests where its phase puts it along the loop.
        const climb = m.rise ? ((((still ? 0 : t * m.rise) + (m.phase ?? 0) * 0.37 * span) % span) + span) % span : 0;
        holder.position.set(
          base.x + (m.sway ?? 0) * Math.sin(a * 0.5),
          base.y + climb + (m.bob ?? 0) * Math.sin(a),
          base.z,
        );
        holder.rotation.set(0, (m.turn ?? 0) * Math.sin(a * 0.7) + (still ? 0 : (m.spin ?? 0) * t), (m.tilt ?? 0) * Math.sin(a * 0.9));
      }
  }
  function draw(turn: number) {
    current = turn;
    lastDraw = performance.now();
    if (touchOn) settle(lastDraw);
    if (ambientOn) float(lastDraw);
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
    // Floating things move on their own: redraw about thirty times a second.
    if (ambientOn && time - lastDraw > 30) draw(current);
    if (stirring || pointer || ambientOn) wake();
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
      for (const { slot, room, variant } of rooms) {
        const key = room + variant;
        if (slots[slot].key !== key) {
          build(slot, room, variant);
          slots[slot].key = key;
        }
      }
    },
    draw,
    /** Let floating things drift, or hold them at rest. */
    setAmbient(enabled: boolean) {
      if (ambientOn === enabled) return;
      ambientOn = enabled;
      if (enabled) wake();
      else {
        float(0, true);
        draw(current);
      }
    },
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
      dreamTextures.dispose();
      cone.dispose();
      timber.dispose();
      for (const geo of [box, round, sphere, patch]) geo.dispose();
      shade.dispose();
      shadowMap.dispose();
      slots.forEach((s) => s.light.shadow.dispose());
      renderer.dispose();
    },
  };
}
