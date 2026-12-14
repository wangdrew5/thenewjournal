// All distances in the illustration are relative to a 1000-unit-high page.
// Vary the width instead of cropping the mountains off on tall screens.
export const shore = 620;
export const boatWidth = (width: number) => Math.min(244, width * .32);

function randomStream(seed: number) {
  return () => (seed = seed * 16807 % 2147483647) / 2147483647;
}

export function paintLandscape(canvas: HTMLCanvasElement, width: number, daylight: boolean) {
  const ctx = canvas.getContext("2d")!;
  const random = randomStream(78);
  const star = randomStream(14);
  ctx.setTransform(canvas.width / width, 0, 0, canvas.height / 1000, 0, 0);
  const center = width / 2;
  const gradient = (top: number, bottom: number, colors: string[]) => {
    const g = ctx.createLinearGradient(0, top, 0, bottom);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  };
  const disc = (x: number, y: number, r: number, color: string | CanvasGradient) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 2 * Math.PI);
    ctx.fill();
  };

  ctx.fillStyle = gradient(0, shore, daylight
    ? ["#a9d4d6","#cedfd7","#ffebc5","#ffbf83"]
    : ["#071d30","#092d42","#114258","#75647a","#ffad78"]);
  ctx.fillRect(0, 0, width, shore);
  const halo = ctx.createRadialGradient(center, 586, 10, center, 586, 348);
  halo.addColorStop(0, "#ffe8a8ef");
  halo.addColorStop(.42, "#ffb26f59");
  halo.addColorStop(1, "#ff987300");
  disc(center, 586, 348, halo);

  // Keep the stars sparse around the wordmark.
  for (let i = 0; i < width * .21; i++) {
    const x = star() * width, y = star() * 470, r = star() ** 4 * 1.55 + .4;
    const alpha = .25 + star() * .65;
    if (daylight || (Math.abs(x - center) < width * .32 && y < 352)) continue;
    ctx.globalAlpha = alpha;
    disc(x, y, r, "#ffedc7");
    if (r > 1.84) {
      ctx.fillRect(x - .5, y - 6, 1, 12);
      ctx.fillRect(x - 4, y - .5, 8, 1);
    }
  }
  ctx.globalAlpha = 1;
  const radius = Math.min(width * .197, 118);
  const moonY = 551;
  for (const scale of [1.12, 1.17, 1.45]) {
    ctx.strokeStyle = "#ffe8b74d";
    ctx.lineWidth = .8;
    ctx.beginPath();
    ctx.arc(center, moonY, radius * scale, 0, 2 * Math.PI);
    ctx.stroke();
  }
  disc(center, moonY, radius, gradient(moonY - radius, shore, ["#fff3c6","#ffe4a0","#ffb272"]));

  // Sickle-shaped bands, with fine ink trails breaking away from each cloud.
  for (const side of [1, -1]) {
    ctx.save();
    if (side === -1) { ctx.translate(width, 0); ctx.scale(-1, 1); }
    const length = Math.min(width * .39, 622);
    for (let i = 0; i < 13; i++) {
      const start = (random() - .45) * length;
      const y = 381 + random() * 148 + (width < 900 ? 22 : 0);
      const span = Math.min(length * (.35 + random() * .8), center - start - radius * .68);
      const lift = random() * 45, depth = 3 + random() ** 2 * 24;
      ctx.fillStyle = "rgba(255,190,137," + (.15 + random() * .42) + ")";
      ctx.beginPath();
      ctx.moveTo(start, y);
      ctx.bezierCurveTo(start + span * .3, y - depth, start + span * .4, y + lift + depth, start + span, y + lift);
      ctx.bezierCurveTo(start + span * .45, y + lift + depth * 2, start + span * .2, y + depth, start, y);
      ctx.fill();
      ctx.fillRect(start + span * .78, y + lift + 7, span * .43, 1);
    }
    ctx.restore();
  }

  // Midpoint displacement gives each ridge its own skyline. The last two
  // passes grow individually drawn fir trees on the near banks.
  function ridge(points: number[], color: string, trees: number, right: boolean) {
    ctx.save();
    if (right) { ctx.translate(width, 0); ctx.scale(-1, 1); }
    const end = center * points.pop()!;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, shore);
    function segment(x: number, y: number, x2: number, y2: number, noise: number) {
      if (x2 - x > 2) {
        const mid = (x + x2) / 2, h = (y + y2) / 2 + (random() - .5) * noise;
        segment(x, y, mid, h, noise * .63);
        segment(mid, h, x2, y2, noise * .63);
      } else {
        ctx.lineTo(x, y);
        if (!trees || random() < .55) return;
        const size = trees * (.15 + random() ** 2) * (1 - x / end) ** .85;
        ctx.lineTo(x, y - size);
        // Trace one side down, then the other back up so branches have
        // solid trunks even when the tree is only a couple of pixels tall.
        for (let j = 1; j <= 12; j++) {
          const t = j / 12;
          const b = size * t * (.07 + random() * .075);
          const tip = y - size * (1 - t);
          ctx.lineTo(x - b, tip);
          ctx.lineTo(x - b * .33, tip - size * .041);
        }
        ctx.lineTo(x + size * .09, y);
        for (let j = 12; j > 0; j--) {
          const t = j / 12;
          const b = size * t * (.07 + random() * .065);
          const tip = y - size * (1 - t);
          ctx.lineTo(x + b, tip);
          ctx.lineTo(x + b * .29, tip - size * .127);
        }
        ctx.lineTo(x, y);
      }
    }
    if (width < 1100) {
      const relief = Math.max(.57, width / 1100);
      for (let i = 0; i < points.length; i++) points[i] = shore - (shore - points[i]) * relief;
    }
    const step = end / (points.length - 1);
    for (let i = 1; i < points.length; i++) {
      segment((i - 1) * step, points[i - 1], i * step, points[i], Math.min(step * .5, 56));
    }
    ctx.lineTo(end, shore);
    ctx.fill();
    ctx.restore();
  }
  const colors = daylight ? ["#be9481","#769199","#457681","#235261","#10374a"] :
    ["#aa7270","#64586d","#324862","#163449","#071e30"];
  ridge([404,430,391,470,523,497,536,576,606,623,1.08], colors[0],0,false);
  ridge([450,421,445,397,455,485,541,533,574,620,1.06], colors[0],0,true);
  ridge([485,490,465,526,555,549,589,620,.91], colors[1],0,false);
  ridge([464,488,481,520,561,557,594,620,.87], colors[1],0,true);
  ridge([437,461,521,509,563,583,620,.76], colors[2],16,false);
  ridge([427,493,497,520,578,570,620,.78], colors[2],16,true);
  ridge([473,482,546,549,597,620,.61], colors[3],47,false);
  ridge([466,514,540,554,596,620,.55], colors[3],62,true);
  ridge([483,527,576,590,620,.44], colors[4],157,false);
  ridge([460,527,555,600,620,.38], colors[4],199,true);

  // Three swifts, each on a different beat.
  for (const [dx, y, scale, angle] of [[1.43,474,1.1,-.22],[1.76,451,.76,.17],[1.95,473,.59,-.14]]) {
    ctx.save();
    ctx.translate(center + dx * radius, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#162638";
    ctx.fill(new Path2D("M-16 -6 Q-6 -6 0 0 Q5 -8 17 -8 Q4 -5 0 4 Q-6 -3 -16 -6"));
    ctx.restore();
  }

  // Static water for reduced motion, print and browsers without WebGL.
  ctx.fillStyle = gradient(shore, 1000, ["#536073","#173549","#071e30"]);
  ctx.fillRect(0, shore, width, 380);
  for (let i = 0; i < 3400; i++) {
    const z = random() ** 1.7;
    const x = (random() - .5) * (i % 3 ? width : radius * (2 + z));
    const light = Math.abs(x) < radius * (random() + .38);
    ctx.fillStyle = light ? (z < .4 && Math.abs(x) < 60 ? "#fc6737" : "#ffda95") : "#aacece";
    ctx.globalAlpha = random() * (light ? .95 : .24) * (1 - z);
    const span = (6 + 70 * z) * random();
    ctx.fillRect(center + x - span / 2, shore + z * 380, span, .6 + z * 4);
  }
  ctx.globalAlpha = 1;
}
