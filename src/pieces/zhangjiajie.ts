/*
 * Zhangjiajie at sunrise. Each sandstone tower has a broken outline, vertical
 * flutes and a crown of pines. Paint them back to front once, keeping depth
 * for the banks of mist that pass between them. A flock of birds vanishes
 * behind the nearer pillars and comes out above the valley.
 */
import type { Frame, Meta } from "../types.ts";

export const meta = {
  name: "zhangjiajie",
  category: "scenes",
  note: "mist curls round sandstone pillars and a cliffside pavilion at sunrise",
  cols: 240,
  rows: 120,
  cell: 1,
  fps: 15,
  loop: 20,
  ground: "#06151e",
  palette: [
    // Blue shadows to the pearl of the cloud banks
    "#0b202a", "#112e3a", "#153e4b", "#174c59", "#1e5d6b", "#2d6c7a", "#3a7e8b", "#4a909b",
    "#5aa2a9", "#70b3b7", "#84c2c2", "#9bcfcc", "#b2dcce", "#c9e4d4", "#dfebd9", "#f1f2db",
    // First light, from high sky to the sun
    "#385775", "#486d8b", "#60849d", "#829daf", "#a4b2bc", "#c2c0c2", "#ddc9be", "#efd5c1",
    "#ed9a8a", "#ff8959", "#ff9e68", "#ffb76d", "#ffda9f", "#ffe5b1", "#fff0c8", "#fffdeb",
    // Distant cliffs, vermilion woodwork and warm haze
    "#465c70", "#5b7284", "#748997", "#899ba5", "#a2acac", "#babbb1", "#d1cbb5", "#e7d7b9",
    "#b53f25", "#b7968c", "#cda697", "#dfb6a0", "#edc2a6", "#f8d0aa", "#f7ddb9", "#fce8c8",
    // Sandstone and foliage
    "#635955", "#876f5c", "#ad875f", "#cf9960", "#e6b167", "#f4c474", "#f8d997", "#e3c59b",
    "#0d312f", "#16443b", "#22584a", "#376c50", "#5a8354", "#84984e", "#a8b561", "#d1ca72",
  ],
} satisfies Meta;

const { cols: W, rows: H, loop } = meta;
const SUN = 84, RISE = 27, TAU = 2 * Math.PI;
const DOTS = " ·•●";
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

const clamp = (v: number) => Math.max(0, Math.min(1, v));
function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function mix(a: number, b: number, t: number) {
  const r = (a >> 16) * (1 - t) + (b >> 16) * t;
  const g = ((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t;
  const blue = (a & 255) * (1 - t) + (b & 255) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(blue);
}

function hash(x: number, y: number) {
  let h = Math.imul(x, 0x1f1f1f1f) ^ Math.imul(y, 0x6c8e9cf5);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// The tile repeats at a power of two in each octave. The rock does not wrap.
function noise(x: number, y: number, period = 0) {
  const i = Math.floor(x), j = Math.floor(y);
  const u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
  const a = period ? i & (period - 1) : i, b = period ? (i + 1) & (period - 1) : i + 1;
  return (hash(a, j) * (1 - u) + hash(b, j) * u) * (1 - v)
    + (hash(a, j + 1) * (1 - u) + hash(b, j + 1) * u) * v;
}

export default function zhangjiajie(): Frame {
  const N = W * H;
  const base = new Uint32Array(N), depth = new Uint8Array(N);
  const air = new Uint32Array(N), glow = new Float32Array(N);
  const put = (x: number, y: number, z: number, paint: number) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const k = y * W + x;
    base[k] = paint;
    depth[k] = z;
  };

  // A saddle below the sun. Behind the freestanding pillars the cliffs
  // still join up into a long, pale escarpment.
  for (let x = 0; x < W; x++) {
    const dx = x - SUN;
    const ridge = 46 - Math.abs(dx) * 0.145 + 12 * (noise(x / 23, 5) - 0.5)
      + 7 * (noise(x / 5, 13) - 0.5) + 2 * hash(x, 1);
    for (let y = 0; y < H; y++) {
      const k = y * W + x;
      const dy = y - RISE;
      const d = Math.hypot(dx, dy);
      const light = Math.exp(-Math.hypot(dx * 0.55, dy) / 37);
      glow[k] = light;
      const sky = mix(0x396786, 0xffdfac, smooth(-4, 32, y));
      const warm = mix(sky, 0xff8454, smooth(0.07, 0.65, light) * smooth(-14, 27, y));
      const halo = mix(warm, 0xffd885, smooth(26, 8, d));
      base[k] = mix(halo, 0xffffeb, smooth(10.3, 9.1, d));
      const mist = mix(0xbddcd6, 0x225975, smooth(45, 129, y));
      air[k] = mix(mist, 0xffebbe, smooth(0.08, 0.47, light));
      if (y > ridge) put(x, y, 1, mix(0x87a2b3, 0xe9a376, smooth(0.08, 0.53, light)));
    }
  }

  // Small groups of needles, ragged at the edge and gilt on the upper side.
  function needles(x: number, y: number, r: number, z: number, seed: number) {
    const side = x < SUN ? 1 : -1;
    for (let j = Math.floor(y - r * 0.6); j <= y + r * 0.55; j++) {
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        const u = (i - x) / r, v = (j - y) / r;
        const h = hash(i + seed, j);
        if (u * u + 5 * v * v > 0.6 + 0.7 * h) continue;
        const tip = smooth(0.13, 0.94, -v + side * u * 0.22 + h * 0.56);
        const green = mix(0x0a292b, 0x528148, tip * 0.9);
        put(i, j, z, mix(green, 0xd0bb58, smooth(0.84, 1, tip) * 0.7));
      }
    }
  }

  // Crooked trunks with a succession of flat, wind-swept boughs.
  function pine(x: number, y: number, height: number, lean: number, z: number) {
    const seed = (x * 31 + y * 7) | 0;
    function wood(ax: number, ay: number, bx: number, by: number, thick: number) {
      const n = Math.max(1, Math.ceil(2 * Math.hypot(bx - ax, by - ay)));
      for (let i = 0; i <= n; i++) {
        const q = i / n;
        const px = Math.round(ax + q * (bx - ax)), py = Math.round(ay + q * (by - ay));
        for (let j = -Math.floor(thick); j <= thick; j++)
          put(px + j, py, z, j === Math.floor(thick) && thick > 0.8 ? 0x846045 : 0x0b2128);
      }
    }
    let tx = x, ty = y;
    for (let j = 0; j < 5; j++) {
      const u = (j + 1) / 5;
      const bx = x + height * (lean * u + Math.sin(u * 7) * 0.1);
      const by = y - height * u;
      wood(tx, ty, bx, by, height * (1 - u) * 0.08);
      if (j) {
        const dir = j % 2 ? -1 : 1;
        const nx = bx + dir * height * (1 - u) * 0.8, ny = by - height * 0.11;
        wood(bx, by, nx, ny, height * 0.025);
        needles(nx, ny, 0.6 + height * (0.32 - u * 0.12), z, seed + j);
      }
      tx = bx;
      ty = by;
    }
  }

  // Depth, x, summit row, half-width and sideways drift. Vertical joints cut deep
  // grooves in the face, crossed at intervals by ledges of softer rock.
  function tower(z: number, x: number, y: number, r: number, drift: number) {
    const side = x > SUN ? -1 : 1;
    const seed = x + 13 * z;
    const height = [0, 0, 28, 46, 60, 81, 94][z];
    for (let j = y; j < H; j++) {
      const h = j - y, v = h / height;
      const shift = noise(j / 10, seed) - 0.5;
      const center = x + v * drift + (noise(j / 24, seed) - 0.5) * r * 0.2 + shift;
      const wide = r * (0.71 + 0.21 * noise(j / 9, seed + 3) + 0.27 * noise(j / 26, seed + 4)
        - 0.12 * smooth(0.21, 0.49, v) + 0.71 * smooth(0.55, 1.16, v) + 1.4 * smooth(1, 2, v));
      const left = Math.max(0, Math.floor(center - wide - 2)), right = Math.min(W - 1, center + wide + 2);
      for (let i = left; i <= right; i++) {
        const u = (i - center) / wide, grain = hash(i, j);
        if (Math.abs(i - center) > wide + (noise(j / 4, seed + Math.sign(u)) - 0.5) * 2.3 + grain - 0.5) continue;
        const cap = r * (0.42 * u ** 4 + 0.34 * noise(i / 6, seed)) + grain * 0.8;
        if (h < cap) continue;
        const strata = noise(i / 14, j / 1.55);
        const rib = i - v * drift + 0.9 * shift + 0.32 * strata;
        const flutes = noise(rib / 2.2, j / 22 + seed) * 0.54 + noise(rib * 0.83, j / 9) * 0.46;
        const facet = side * u + (noise(rib / 3.7, seed) - 0.5) * 0.72;
        const light = smooth(-0.07, 0.48, facet + (flutes - 0.5) * 1.34);
        const ledge = smooth(0.76, 0.89, strata);
        const shade = clamp(-0.34 + flutes * 1.32 + grain * 0.39 - ledge * 0.32);
        const rock = mix(0x0e2534, 0x54808b, shade);
        const sunlit = mix(0x86523c, 0xffce79, shade);
        let c = mix(rock, sunlit, light * (z === 6 ? 0.1 : 1 - 0.88 * smooth(0.19, 0.93, v)));
        const moss = noise(i / 3, j / 4) * 0.6 + noise(i / 9, j / 11) * 0.4;
        if (h < cap + r * 0.18 * moss + 0.5 || moss + ledge * 0.1 > 0.85 - 0.21 * Math.abs(u)) {
          c = mix(0x0b3531, 0x85a040, shade * 0.38 + light * 0.59);
        }
        put(i, j, z, c);
      }
      if (h > 4 && z > 2 && hash(seed, j) > 0.81) {
        const face = hash(j, seed) < 0.5 ? 1 : -1;
        const edge = center + face * (wide - 0.5);
        needles(edge, j, 1.6 + 1.3 * hash(j + 13, seed), z, seed);
        if (r >= 8 && hash(seed, j) > 0.95) pine(edge - face, j, 4, face * 0.86, z);
      }
    }
    for (let i = -r + 1; i < r; i += 1.3) {
      const b = hash(x + i, seed);
      const top = y + r * (0.46 * (i / r) ** 4 + 0.34 * noise((x + i) / 6, seed));
      needles(x + i, top + 0.5, 1.2 + r * b * 0.13, z, seed);
      if (b > 0.63) pine(x + i, top + 1, 0.6 + b * r * 0.42, b - 0.74, z);
    }
  }

  // The far forest of spires, then the individual outcrops that frame the sun.
  for (let x = 0; x < W + 8; x += 5 + Math.floor(hash(x, 5) * 11)) {
    const y = 43 + hash(x, 3) * 14 - Math.abs(x - SUN) * 0.14;
    tower(2, x, Math.floor(y), 3 + hash(x, 1) * 6, 2 * hash(x, 4) - 1);
  }
  tower(3, 11, 37, 9, -2);
  tower(3, 63, 40, 4, -1);
  tower(3, 69, 48, 3, -1);
  tower(3, 75, 50, 3, 1);
  tower(3, 88, 52, 3, 1);
  tower(3, 98, 56, 5, 1);
  tower(3, 118, 40, 7, -2);
  tower(3, 128, 47, 3, -2);
  tower(3, 141, 36, 6, 2);
  tower(3, 191, 50, 5, 1);
  tower(3, 202, 35, 4, 3);
  tower(3, 236, 30, 8, 4);

  tower(4, 0, 39, 12, -3);
  tower(4, 22, 30, 7, 3);
  tower(4, 33, 23, 9, 2);
  tower(4, 91, 68, 4, 3);
  tower(4, 111, 47, 6, -2);
  tower(4, 102, 57, 3, 1);
  tower(4, 129, 61, 4, -2);
  tower(4, 212, 43, 10, -3);
  tower(4, 225, 29, 7, 1);
  tower(4, 235, 37, 5, -1);

  tower(5, 0, 76, 10, 1);
  tower(5, 54, 64, 14, -2);
  tower(5, 68, 79, 4, -3);
  tower(5, 125, 76, 7, -2);
  tower(5, 116, 87, 4, 2);
  tower(5, 145, 47, 5, 2);
  tower(5, 185, 41, 6, -2);
  tower(5, 196, 75, 10, -2);
  tower(5, 168, 21, 14, -2);
  tower(5, 157, 60, 5, 1);
  pine(164, 26, 13, -0.96, 5);

  // A stone terrace for the pavilion. Leave the view through the open sides.
  for (let y = 65; y < 71; y++) {
    for (let x = 44; x <= 64; x++) {
      if (depth[y * W + x] < 5) put(x, y, 5, mix(0x112f37, 0x345544, hash(x, y)));
    }
  }
  const pavilion = [
    "           o",
    "           #",
    "          ###",
    "         #####",
    "     #  #######  #",
    "      ###########",
    "        #=====#",
    "        #######",
    " #    ###########    #",
    "  ###################",
    "    ###############",
    "     #===========#",
    "     |  |     |  |",
    "     |  |     |  |",
    "     |  |     |  |",
    "     |  |     |  |",
    "   --#--|-----|--|--",
    "   # #  |  #  |  | #",
    "  ###################",
    " #####################",
  ];
  const timber: Record<string, number> = { o: 0xffdb83, "#": 0x091b22, "=": 0xbc4220, "|": 0xb42f14, "-": 0x1b3033 };
  pavilion.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] !== " ") put(43 + i, 46 + j, 5, timber[row[i]]);
  });

  tower(6, 248, 72, 27, -17);
  tower(6, 12, 103, 29, -3);
  pine(3, 113, 27, 1.2, 6);
  pine(5, 102, 17, -0.12, 6);
  pine(229, 81, 21, -0.84, 6);

  // The further banks disappear first. A warm haze hangs in the gap
  // between the towers, while the nearer shadows stay blue.
  const bank = new Float32Array(N);
  const wisps = new Float32Array(N), rays = new Float32Array(N);
  const haze = [0, 0, 0.82, 0.59, 0.34, 0.055];
  const level = [0, 51, 62, 72, 83, 101];
  for (let k = 0; k < N; k++) {
    const x = k % W, y = (k / W) | 0, z = depth[k];
    if (z === 6) continue; // the near ledges stay clear
    if (z === 0) {
      air[k] = mix(0xffe5b7, 0xffaf72, smooth(RISE, RISE + 6, y));
      wisps[k] = 0.51 * smooth(-3, 3, y) * (1 - 0.77 * smooth(12, 8, Math.hypot(x - SUN, y - RISE)));
    } else {
      const distance = mix(0x6caabc, 0xffbd8a, smooth(0.11, 0.55, glow[k]));
      base[k] = mix(base[k], distance, haze[z]);
      const tilt = 5 * Math.sin(x * 0.055 + z * 3) + 0.023 * (x - SUN);
      bank[k] = (y - level[z] - tilt) / (13 + z * 2);
      wisps[k] = smooth(41, 81, y) * (0.45 + 0.24 * smooth(90, 104, y));
      // Light falls through gaps in the far ridge onto the mist below.
      const angle = Math.atan2(x - SUN, y - RISE);
      const shaft = 0.65 * noise(angle * 6, 3) + 0.35 * noise(angle * 21, 7);
      rays[k] = smooth(0.34, 0.76, shaft) * smooth(104, 47, y)
        * smooth(1.26, 0.76, Math.abs(angle)) * (z === 5 ? 0.13 : 0.36);
    }
  }

  // Fold noise into a tile. The cloud layers have different horizontal
  // scales, but the wind carries each one exactly one tile per loop.
  const tile = new Float32Array(128 * 256);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 128; x++) {
      const u = x / 32 + 0.33 * noise(x / 16, y / 24, 8);
      const v = y / 18 + 0.5 * noise(x / 32, y / 12, 4);
      tile[y * 128 + x] = 0.52 * noise(u, v, 4) + 0.28 * noise(u * 2, v * 2, 8)
        + 0.14 * noise(u * 4, v * 4, 16) + 0.06 * noise(u * 8, v * 8, 32);
    }
  }
  function cloud(x: number, y: number) {
    const i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    const a = i & 127, b = (i + 1) & 127, k = j * 128;
    return (tile[k + a] * (1 - u) + tile[k + b] * u) * (1 - v)
      + (tile[k + 128 + a] * (1 - u) + tile[k + 128 + b] * u) * v;
  }

  // Cache the ink nearest each 5-bit colour, using the centre of the bin
  // so the result is independent of which frame was drawn first.
  const palette = meta.palette.map((s) => parseInt(s.slice(1), 16));
  const match = new Uint8Array(32768).fill(255);
  function nearest(r: number, g: number, b: number) {
    r = Math.min(255, Math.max(0, r));
    g = Math.min(255, Math.max(0, g));
    b = Math.min(255, Math.max(0, b));
    const n = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    if (match[n] !== 255) return match[n];
    let best = 0, score = Infinity;
    for (let i = 0; i < palette.length; i++) {
      const p = palette[i];
      const dr = (p >> 16) - ((r & 248) + 4);
      const dg = ((p >> 8) & 255) - ((g & 248) + 4);
      const db = (p & 255) - ((b & 248) + 4);
      const d = 3 * dr * dr + 5 * dg * dg + 2 * db * db;
      if (d < score) {
        best = i;
        score = d;
      }
    }
    return (match[n] = best);
  }

  const out = new Array<string>(N);
  const flock = new Float32Array(N);
  const birds = [[0, 1, 4.3], [-10, -4, 3], [-15, 3, 2.7], [-25, -6, 2.2]];
  return (t, { color, paper } = {}) => {
    // Keep sub-cell positions identical a loop apart, even at a wingtip
    // that lands on the boundary between two columns.
    const cycles = t / loop;
    const phase = Math.round((cycles - Math.floor(cycles)) * 1e9) / 1e9;
    const turn = phase * TAU, wind = phase * 128;
    const lift = Math.sin(turn) * 1.6;

    // The wing bends at the wrist. Short beats, then a long glide.
    // Both ends of the flight are far enough offstage to hide the last bird.
    flock.fill(0);
    const lead = -15 + 288 * ((phase + 0.51) % 1);
    for (const [dx, dy, size] of birds) {
      const bx = lead + dx;
      const by = 24 + dy + Math.sin(bx * 0.05 + dx * 0.09) * 3 + 1.8 * Math.sin(turn * 3 + size);
      const beat = Math.sin(turn * 32 + dx) * smooth(-0.3, 0.5, Math.sin(turn * 6 + size));
      for (let x = Math.floor(bx - size); x <= Math.ceil(bx + size); x++) {
        if (x < 0 || x >= W) continue;
        const distance = Math.abs(x - bx);
        const u = Math.min(1, distance / size);
        const y = by - size * (0.34 * Math.sin(Math.PI * u) + (0.32 + beat * 0.65) * u);
        for (let j = Math.floor(y); j <= Math.ceil(y); j++) {
          const k = j * W + x;
          if (depth[k] < 3) flock[k] = clamp(1.31 - 1.18 * Math.abs(j - y) - u * 0.18) * clamp(size + 0.5 - distance);
        }
      }
    }

    for (let y = 0, k = 0; y < H; y++) {
      const drift = 2.2 * Math.sin(turn + y * 0.08), fade = smooth(51, 103, y);
      for (let x = 0; x < W; x++, k++) {
        const z = depth[k];
        let c = base[k];
        if (z === 0) {
          const w = cloud(x * 1.19 - wind, y * 4.35 + drift + 5 + lift);
          const light = smooth(0.47, 0.73, w);
          c = mix(c, air[k], wisps[k] * light);
        } else if (z < 6) {
          const a = cloud(x * 0.64 - wind, y * 0.81 + drift + 4);
          const b = cloud(x * 1.43 - wind + 13 * a, y * 1.43 + 16 + lift + 16 * a);
          const billow = 0.57 * a + 0.43 * b;
          const cover = smooth(-0.95, 0.96, bank[k] + (billow - 0.5) * 3.8);
          const filaments = y > 49 ? cloud(x * 0.91 + 7 * b - wind, y * 3 - 142 + 12 * a + 13 * b + lift) : 0;
          const veil = wisps[k] * smooth(0.45, 0.77, filaments);
          const lit = 0.76 * smooth(0.26, 0.8, billow) + 0.24 * smooth(0.44, 0.72, filaments);
          const shade = mix(air[k], 0x2d667d, (1 - lit) * fade * 0.26);
          const mist = mix(shade, 0xfff2d3, 0.97 * lit);
          c = mix(c, mist, cover + (1 - cover) * veil);
          c = mix(c, 0xffd890, rays[k] * (0.5 + billow));
        }
        if (flock[k]) c = mix(c, 0x0a1e2a, flock[k]);

        // Colour carries some of the shading. In one ink the dots do it all.
        const r = c >> 16, g = (c >> 8) & 255, b = c & 255;
        const value = (0.25 * r + 0.6 * g + 0.15 * b) / 255;
        const dither = BAYER[(y & 3) * 4 + (x & 3)];
        const ink = color ? 0.19 + 1.6 * value : paper ? 1 - value : value;
        const dot = Math.max(0, Math.min(3, Math.round(3 * ink + dither * 0.66)));
        out[k] = DOTS[dot];
        if (color) {
          const gain = 1.16 - 0.16 * value, shade = dither * 15;
          color[k] = nearest(r * gain + shade, g * gain + shade, b * gain + shade);
        }
      }
    }
    const lines: string[] = [];
    for (let y = 0; y < H; y++) lines.push(out.slice(y * W, (y + 1) * W).join(""));
    return lines.join("\n");
  };
}
