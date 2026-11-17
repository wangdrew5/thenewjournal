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
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const camera = new THREE.PerspectiveCamera(50, 1, 0.04, 35);
  const cameraAngle = THREE.MathUtils.degToRad(5);
  // Orbit about the back wall of a single set. Its focal point stays pinned to the
  // page, and every set owns fixed lights and a reusable shadow map.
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
    scene.add(
      group,
      lamp,
      key,
      key.target,
      new THREE.HemisphereLight(0xfff4e4, 0xa59d96, 1.55),
    );
    return { scene, group, light: key, key: "", shadowDirty: true };
  }
  const slots = Array.from({ length: 4 }, makeSet);
  const targets = Array.from(
    { length: 2 },
    () =>
      new THREE.WebGLRenderTarget(1, 1, {
        colorSpace: THREE.SRGBColorSpace,
        samples: Math.min(2, renderer.capabilities.maxSamples),
      }),
  );
  const blendScene = new THREE.Scene();
  const blendCamera = new THREE.Camera();
  const blend = new THREE.ShaderMaterial({
    uniforms: {
      a: { value: targets[0].texture },
      b: { value: targets[1].texture },
      mixAmount: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `uniform sampler2D a,b;uniform float mixAmount;varying vec2 coord;
      void main(){
        // Let the next set emerge from its side of the stage. The wide
        // feather keeps high-contrast architecture from doubling across the view.
        float fade=smoothstep(0.,.36,mixAmount-(1.-coord.x)*.64);
        gl_FragColor=mix(texture2D(a,coord),texture2D(b,coord),fade);
        #include <colorspace_fragment>
      }`,
  });
  const screen = new THREE.PlaneGeometry(2, 2);
  blendScene.add(new THREE.Mesh(screen, blend));
  renderer.compile(blendScene, blendCamera);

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
  let aspect = 0;
  function clear(group: THREE.Group) {
    for (const mesh of [...group.children] as THREE.Mesh[]) {
      group.remove(mesh);
      mesh.geometry.dispose();
    }
  }
  function build(slot: number, room: Room, variant: number) {
    const { group } = slots[slot];
    slots[slot].shadowDirty = true;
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
    const shellWidth = Math.max(14, 6.3 * aspect + 2);
    const portalX = side * (narrow ? edge + 0.18 : edge);
    const portalRadius = narrow ? 0.6 : 0.84;
    const springLine = 0.65;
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
      shape(portal, wall, 0, 0, back - 0.18, 1, 1, 1);
      portal.dispose();
      const plaster = paint("#d2b398");
      shape(box, plaster, portalX, 0.22, back - 2.7, 3.6, 4.8, 0.12);
      for (const s of [-1, 1])
        shape(
          box,
          plaster,
          portalX + s * (portalRadius + 0.16),
          0.15,
          back - 1.4,
          0.15,
          4.55,
          2.82,
        );
      shape(
        box,
        stone,
        portalX,
        floor + 0.1,
        back - 1.1,
        2 * portalRadius,
        0.2,
        2.45,
      );
      shape(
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
      shape(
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
    shape(box, deck, 0, floor - 0.065, -4, shellWidth, 0.13, 11);
    shape(box, roof, 0, ceiling + 0.065, -4, shellWidth, 0.13, 11);
    // Side returns and trim extend toward the visitor, enclosing each lit stage.
    for (const sign of [-1, 1]) {
      shape(box, wall, sign * (shellWidth / 2 - 0.1), 0.3, -3.8, 0.22, 4.7, 6);
    }
    if (room !== "art") {
      shape(box, wood, 0, floor + 0.085, back + 0.12, shellWidth, 0.17, 0.1);
      shape(box, brass, 0, floor + 0.18, back + 0.12, shellWidth, 0.018, 0.085);
    }
    // Use broad floor sections. Fine, closely spaced lines shimmer while moving.
    if (room === "art" || room === "poem") {
      for (const x of [-4.8, -2.4, 0, 2.4, 4.8])
        shape(box, floorLine, x, floor + 0.004, -3.8, 0.014, 0.008, 7);
      for (const z of [-4.8, -2.6])
        shape(box, floorLine, 0, floor + 0.005, z, shellWidth, 0.008, 0.014);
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
        shape(box, blueOak, 0, ceiling - 0.42, z, shellWidth, 0.28, 0.28);
      const lampX = x + side * 0.4;
      shape(round, brass, lampX, 1.91, back + 1.1, 0.035, 0.64, 0.035);
      shape(
        sphere,
        paint("#bfab83"),
        lampX,
        1.53,
        back + 1.1,
        0.48,
        0.22,
        0.48,
      );
      shape(round, bulb, lampX, 1.44, back + 1.1, 0.36, 0.03, 0.36);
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
        shape(box, limestone, 0, 2.11, z, shellWidth, 0.14, 0.2);
        shape(box, glass, 0, 2.31, z - 0.29, shellWidth, 0.08, 0.59, -0.44);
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
    for (const [mat, geos] of batches) {
      const merged = mergeGeometries(geos);
      if (merged) {
        const mesh = new THREE.Mesh(merged, mat);
        mesh.castShadow =
          mat !== wall &&
          mat !== deck &&
          mat !== shade &&
          mat !== floorLine &&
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
      const pixelSize = renderer.getDrawingBufferSize(new THREE.Vector2());
      targets.forEach((t) => t.setSize(pixelSize.x, pixelSize.y));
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
      const base = Math.floor(turn),
        fraction = turn - base;
      function renderSet(
        position: number,
        lean: number,
        target: THREE.WebGLRenderTarget | null,
      ) {
        const set = slots[((position % 4) + 4) % 4];
        const angle = cameraAngle * lean;
        camera.position.set(
          Math.sin(angle) * distance,
          0,
          (Math.cos(angle) - 1) * distance,
        );
        camera.rotation.y = angle;
        renderer.shadowMap.needsUpdate = set.shadowDirty;
        renderer.setRenderTarget(target);
        renderer.render(set.scene, camera);
        set.shadowDirty = false;
      }
      if (fraction <= 0.12 || fraction >= 0.88) {
        const nearest = Math.round(turn);
        renderSet(nearest, turn - nearest, null);
        return;
      }
      renderSet(base, fraction, targets[0]);
      renderSet(base + 1, fraction - 1, targets[1]);
      blend.uniforms.mixAmount.value = THREE.MathUtils.smoothstep(
        fraction,
        0.12,
        0.88,
      );
      renderer.setRenderTarget(null);
      renderer.render(blendScene, blendCamera);
    },
    dispose() {
      for (const s of slots) clear(s.group);
      materials.forEach((m) => m.dispose());
      Object.values(maps).forEach((t) => t.dispose());
      timber.dispose();
      for (const geo of [box, round, sphere, ring, arch, patch]) geo.dispose();
      shade.dispose();
      shadowMap.dispose();
      slots.forEach((s) => s.light.shadow.dispose());
      targets.forEach((t) => t.dispose());
      blend.dispose();
      screen.dispose();
      renderer.dispose();
    },
  };
}
