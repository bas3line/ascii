/*
 * A Christmas tree in a moonlit clearing. The cabin and firs are drawn once
 * into a grid of palette indices. Only the snow, smoke and lights move.
 */
import type { Frame, Meta } from "../types.ts";

export const meta = {
  name: "winter night",
  category: "scenes",
  note: "snow falling over a cabin and a christmas tree in a moonlit clearing",
  cols: 200,
  rows: 100,
  cell: 1,
  fps: 15,
  loop: 16,
  ground: "#000000",
  palette: [
    "#161616", "#333333", "#505050", "#707070", "#969696", "#bcbcbc", "#dedede", "#ffffff",
    "#b87439", "#f1ac54", "#ffda87", "#fff4c7",
  ],
} satisfies Meta;

const { cols, rows, loop } = meta;
const clearing = 56;
const sky = rows - clearing;
const tau = 2 * Math.PI;

export default function winterNight(): Frame {
  const dots = " ·••●●●●•●●●";
  let seed = 1225;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const landscape = new Uint8Array(cols * clearing);
  const lights: number[] = [];

  // Build the still landscape once, from the far ridge to the near snowbank.
  function pine(cx: number, base: number, height: number, shade: number, decorated = false) {
    const tiers = decorated ? 5 : Math.ceil(height / 6);
    for (let y = 0; y < height; y++) {
      const tier = (y / height) * tiers;
      const width = y * (decorated ? 0.47 : 0.32) * (0.67 + 0.4 * (tier % 1));
      for (let x = -Math.ceil(width); x <= width + 1; x++) {
        if (cx + x < 0 || cx + x >= cols || Math.abs(x) > width + random()) continue;
        const k = (base - height + y) * cols + cx + x;
        const bough = tier - Math.abs(x) * 0.09 + random() * 0.2;
        const snow = bough % 1 < 0.35;
        landscape[k] = Math.round(shade * ((snow ? 0.68 : 0.21) + random() * 0.48));
      }
    }
  }

  for (let x = 0; x < cols; x++) {
    const ridge = 30 + 4 * Math.sin(x / 15) + 2 * Math.cos(x / 7);
    const bank = 45 + 2 * Math.sin(x / 20 + 3) + 1.5 * Math.cos(x / 11);
    for (let y = 0; y < clearing; y++) {
      const k = y * cols + x;
      const moon = Math.hypot(x - 147, y - 13);
      if (moon < 6 && Math.hypot(x - 150, y - 11) > 5.5) landscape[k] = 7;
      else if (moon < 14 && random() < (14 - moon) / 12) landscape[k] = 1;
      if (y >= ridge) landscape[k] = random() < 0.25 ? 2 : 1;
      if (y >= bank) landscape[k] = Math.round((4 + 3 * random()) * Math.exp((bank - y) / 3));
    }
  }
  for (let x = 0; x < cols; x += 4) pine(x, 43, 8 + Math.floor(random() * 14), 3);
  for (const [x, base, height] of [
    [25, 43, 20], [1, 47, 30], [12, 49, 42], [34, 46, 31], [78, 45, 20],
    [137, 44, 17], [156, 46, 22], [168, 47, 33], [196, 46, 25], [184, 49, 43],
  ]) {
    pine(x, base, height, 6);
  }

  // Each digit is a shade, with warm panes cut into the darker timber.
  const cabin = [
    "                    7777",
    "                    4243",
    "                    4243",
    "                    4243",
    "         77777777777777777",
    "        7704777777777777777",
    "       770304666666666666667",
    "      77033304666666666666667",
    "     7703111304555555555555557",
    "    770331113304555555555555557",
    "   77033333333304244444444444447",
    "  7701111111111104444444444444447",
    "  7 31111111111130000000000000000",
    "    31aa1aa10001311aa1aa11aa1aa3",
    "    31aa1aa10001311aa1aa11aa1aa3",
    "    3111111100013111111111111113",
    "    31aa1aa10001311aa1aa11aa1aa3",
    "    31aa1aa10001311aa1aa11aa1aa3",
    "    3222222200013222222222222223",
  ];
  cabin.forEach((line, y) => {
    for (let x = 0; x < line.length; x++) {
      if (line[x] !== " ") landscape[(y + 26) * cols + x + 41] = parseInt(line[x], 16);
    }
  });

  pine(100, 47, 36, 5, true);
  for (let tier = 1; tier <= 5; tier++) {
    const radius = Math.floor(tier * 2.5);
    for (let x = -radius; x <= radius; x++) {
      const y = 9 + tier * 7 - Math.round(2 * (x / radius) ** 2);
      const k = y * cols + 100 + x;
      if ((x + radius) % 2 === 0) lights.push(k);
      else landscape[k] = 8;
    }
  }
  // Four long rays around a bright diamond at the tip of the fir.
  for (let y = -4; y <= 4; y++) {
    for (let x = -4; x <= 4; x++) {
      const d = Math.abs(x) + Math.abs(y);
      if (d <= 2 || x * y === 0) landscape[(8 + y) * cols + 100 + x] = d < 3 ? 11 : 12 - d;
    }
  }

  const flakes = Array.from({ length: 185 }, (_, i) => ({
    x: random() * cols, y: random() * clearing, depth: 1 + (i % 3), phase: random() * tau,
  }));
  const frame = new Uint8Array(cols * rows);
  const scene = frame.subarray(sky * cols);
  const lines: string[] = [];
  return (t, { color } = {}) => {
    const angle = ((t % loop) / loop) * tau;
    frame.fill(0, 0, sky * cols);
    scene.set(landscape);
    // Smoke curls downwind and thins as it rises.
    for (let i = 0; i < 14; i++) {
      const x = 63 + Math.round(i * 0.65 + Math.min(i, 1.6) * Math.sin(i * 0.7 - angle * 3));
      const k = (25 - i) * cols + x;
      scene[k] = 4 - Math.floor(i / 4);
      scene[k - 1] = scene[k + 1] = 1;
    }
    for (const k of lights) scene[k] = 10 + Math.round(Math.sin(angle * 6 + k));
    for (const f of flakes) {
      const fall = (f.y + (angle / tau) * clearing * f.depth) % clearing;
      const drift = f.x + cols + f.depth * Math.sin(angle * 2 + f.phase);
      // Repeat the snowfall above the clearing, letting wind spread it out higher up.
      for (let y = fall; y >= -sky; y -= clearing) {
        const wind = Math.min(0, y) * 0.35 * Math.sin(f.phase);
        const x = Math.floor((drift + wind) % cols);
        const k = (sky + Math.floor(y)) * cols + x;
        if (y < 48 && frame[k] < 3) frame[k] = 1 + 2 * f.depth;
      }
    }
    if (color) color.set(frame);
    for (let y = 0; y < rows; y++) {
      let line = "";
      for (let x = 0; x < cols; x++) line += dots[frame[y * cols + x]];
      lines[y] = line;
    }
    return lines.join("\n");
  };
}
