import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Room } from "./exhibits";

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
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.04, 35);
  scene.add(new THREE.HemisphereLight(0xfff4e4, 0x9e9692, 1.35));
  const lamp = new THREE.PointLight(0xffedd7, 26, 18, 2);
  lamp.position.set(0.3, 1.6, 0);
  scene.add(lamp);
  const fill = new THREE.DirectionalLight(0xffe5bc, 1.85);
  fill.castShadow = true;
  fill.shadow.mapSize.set(1024, 1024);
  Object.assign(fill.shadow.camera, {
    left: -6.5,
    right: 6.5,
    top: 4,
    bottom: -4.5,
    near: 0.1,
    far: 18,
  });
  fill.shadow.normalBias = 0.018;
  fill.shadow.bias = -0.0003;
  scene.add(fill, fill.target);
  const lightOffset = new THREE.Vector3(-2.8, 3.1, -1.8);
  const lightTarget = new THREE.Vector3(0, -0.7, -5.9);
  const up = new THREE.Vector3(0, 1, 0);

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
  const rig = paint("#26292a");
  const stone = paint("#ab9d88"),
    floorLine = paint("#413b36");
  const bulb = paint("#f6dfb2");
  bulb.emissive.set("#ffcf8d");
  bulb.emissiveIntensity = 0.8;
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
  const slots: { group: THREE.Group; key: string }[] = Array.from(
    { length: 4 },
    (_, slot) => {
      const group = new THREE.Group();
      group.rotation.y = (-slot * Math.PI) / 2;
      scene.add(group);
      return { group, key: "" };
    },
  );
  let aspect = 0;
  function clear(group: THREE.Group) {
    for (const mesh of [...group.children] as THREE.Mesh[]) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
  }
  function build(slot: number, room: Room, variant: number) {
    const { group } = slots[slot];
    clear(group);
    const batches = new Map<THREE.Material, THREE.BufferGeometry[]>();
    // Bake each prop into its room once. Many seats or slats cost one draw per material.
    const matrix = new THREE.Matrix4(),
      rot = new THREE.Quaternion(),
      eul = new THREE.Euler();
    const pos = new THREE.Vector3(),
      size = new THREE.Vector3();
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
    ) {
      matrix.compose(
        pos.set(x, y, z),
        rot.setFromEuler(eul.set(rx, ry, rz)),
        size.set(w, h, d),
      );
      const copy = geo.clone().applyMatrix4(matrix);
      const arr = batches.get(mat) ?? [];
      arr.push(copy);
      batches.set(mat, arr);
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
    shape(
      box,
      wall,
      0,
      (ceiling + floor) / 2,
      back,
      12.36,
      ceiling - floor,
      0.17,
    );
    // Four trapezoidal sectors meet under the camera; no overlapping floor or ceiling planes.
    for (const [y, mat] of [
      [floor, deck],
      [ceiling, paint(palettes[room][0])],
    ] as const) {
      const geo = new THREE.BufferGeometry();
      const p = [-6.18, y, -6.18, 6.18, y, -6.18, 0, y, 0];
      geo.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
      geo.setIndex(y === floor ? [0, 2, 1] : [0, 1, 2]);
      geo.computeVertexNormals();
      geo.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2),
      );
      batches.set(mat, [...(batches.get(mat) ?? []), geo]);
    }
    shape(box, wood, 0, floor + 0.085, back + 0.12, 12.28, 0.17, 0.1);
    shape(box, brass, 0, floor + 0.18, back + 0.12, 12.28, 0.018, 0.085);
    // Floor joints and recessed overhead track establish scale during a turn.
    if (room !== "film")
      for (let i = -5; i <= 5; i++) {
        const depth = 6.1 - Math.abs(i);
        shape(
          box,
          floorLine,
          i,
          floor + 0.004,
          -6.1 + depth / 2,
          0.012,
          0.007,
          depth,
        );
      }
    if (room !== "film")
      for (const z of [-5.5, -4.25, -3, -1.75])
        shape(box, floorLine, 0, floor + 0.005, z, -2 * z, 0.008, 0.014);
    shape(box, rig, 0, ceiling - 0.08, -4.62, 9.6, 0.06, 0.08);
    for (const x of [-3, 0, 3]) {
      shape(round, rig, x, ceiling - 0.21, -4.62, 0.17, 0.28, 0.17, -0.45);
      shape(round, bulb, x, ceiling - 0.33, -4.55, 0.13, 0.018, 0.13, -0.45);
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
        if (s === 1) {
          shape(
            ring,
            brass,
            x,
            floor + 1.51,
            z,
            0.92,
            1.27,
            0.9,
            0,
            0.25,
            -0.22,
          );
          shape(sphere, stone, x - 0.045, floor + 1.21, z, 0.35, 0.35, 0.35);
        } else {
          shape(sphere, stone, x, floor + 1.28, z, 0.58, 0.58, 0.58);
          shape(
            ring,
            brass,
            x,
            floor + 1.64,
            z,
            0.82,
            0.82,
            0.82,
            0.36,
            -0.28,
            0,
          );
        }
      }
    } else if (room === "poem") {
      const x = -(narrow ? edge + 0.75 : edge) * side;
      shape(box, wood, x, 1.18, back + 0.09, 1.65, 1.88, 0.13);
      shape(box, glass, x, 1.18, back + 0.18, 1.49, 1.7, 0.07);
      for (const dx of [-0.54, 0, 0.54])
        shape(box, iron, x + dx, 1.18, back + 0.25, 0.036, 1.73, 0.04);
      for (const dy of [-0.38, 0.38])
        shape(box, iron, x, 1.18 + dy, back + 0.25, 1.49, 0.035, 0.04);
      shape(box, stone, x, 0.24, back + 0.17, 1.77, 0.075, 0.34);
      bench(edge * 0.82 * side, -4.45, Math.min(2.05, edge * 0.77));
    } else if (room === "art") {
      const x = edge * side;
      shape(box, paint("#503729"), x, -0.39, back + 0.095, 1.52, 3.34, 0.1);
      shape(box, wood, x - 0.73, -0.38, back + 0.2, 0.12, 3.35, 0.26);
      shape(box, wood, x + 0.73, -0.38, back + 0.2, 0.12, 3.35, 0.26);
      shape(box, wood, x, 1.27, back + 0.2, 1.57, 0.12, 0.26);
      shape(
        box,
        paint("#776649"),
        x + 0.18,
        -0.51,
        back + 0.16,
        0.85,
        2.64,
        0.04,
      );
      shape(box, brass, 0, 1.86, back + 0.13, 12.2, 0.032, 0.045);
      bench(-side * edge * 0.8, -4.15, Math.min(2.45, edge * 0.85));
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
      for (const z of [-4.15, -3.38]) {
        for (let i = -4; i <= 4; i++) {
          const x = i * 0.68 + (z < -4 ? 0.18 : 0);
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
      for (const s of [-1, 1]) {
        for (let i = 0; i < 13; i++)
          shape(
            box,
            wood,
            s * (edge + 0.42 + i * 0.125),
            0.19,
            back + 0.14,
            0.075,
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
    for (const [mat, geos] of batches) {
      const merged = mergeGeometries(geos);
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow =
          mat !== wall &&
          mat !== deck &&
          mat !== shade &&
          mat !== floorLine &&
          mat !== rig &&
          mat !== bulb &&
          mat !== paint(palettes[room][0]);
        mesh.receiveShadow = mat !== shade;
        group.add(mesh);
      }
      geos.forEach((g) => g.dispose());
    }
  }
  return {
    resize(w: number, h: number) {
      const next = w / h;
      if (Math.abs(next - aspect) > 0.015)
        slots.forEach((s) => {
          s.key = "";
        });
      aspect = next;
      camera.aspect = next;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      renderer.setSize(w, h, false);
    },
    rooms(rooms: { slot: number; room: Room; variant: number }[]) {
      for (const { slot, room, variant } of rooms) {
        const key = room + variant;
        if (slots[slot].key !== key) {
          build(slot, room, variant);
          slots[slot].key = key;
        }
      }
    },
    draw(turn: number) {
      const angle = (-turn * Math.PI) / 2;
      camera.rotation.y = angle;
      fill.position.copy(lightOffset).applyAxisAngle(up, angle);
      fill.target.position.copy(lightTarget).applyAxisAngle(up, angle);
      renderer.render(scene, camera);
    },
    dispose() {
      for (const s of slots) clear(s.group);
      materials.forEach((m) => m.dispose());
      Object.values(maps).forEach((t) => t.dispose());
      timber.dispose();
      for (const geo of [box, round, sphere, ring, arch, patch]) geo.dispose();
      shade.dispose();
      shadowMap.dispose();
      fill.shadow.map?.dispose();
      renderer.dispose();
    },
  };
}
