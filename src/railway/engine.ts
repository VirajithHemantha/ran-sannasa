import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createPainter, sizeOf, type Painter, type Piece, type Put, type RGB } from "./gl";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export interface World { scenes(): void; refresh(): void; destroy(): void }
interface Events { ready(): void; boarding(): void; opened(): void }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const tint = (a: RGB, b: RGB, t: number): RGB => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** The paintings are measured in the pixels they were first painted in. */
const TALL = { w: 1086, h: 1448 }, STATION = { w: 941, h: 1672 };
type Plate = { x: number; y: number; k: number };
type Drift = "through" | "left" | "right" | "up";
/** How one chapter gives way to the next: bright steam from different quarters. */
const DRIFTS: Drift[] = ["left", "right", "through", "left", "up", "right", "through"];
const LIT: RGB[] = [[1, 0.96, 0.92], [1, 0.95, 0.93], [1, 0.95, 0.92], [1, 0.95, 0.9], [1, 0.92, 0.84], [1, 0.94, 0.9], [1, 0.88, 0.8]];
const DIM: RGB[] = [[0.76, 0.72, 0.82], [0.78, 0.72, 0.83], [0.78, 0.7, 0.82], [0.76, 0.7, 0.82], [0.82, 0.62, 0.66], [0.74, 0.68, 0.8], [0.76, 0.52, 0.6]];

const PUFFS: Piece[] = ["cloud-a", "cloud-b", "puff"];
const NEEDS: Piece[][] = [
  ["hero", "sky", "hills", "wisp", "hydrangea", "jasmine", "dove-a", "dove-b"],
  ["carriage", "carriage-b", "sky", "hills", "oak", "wisteria", "hydrangea"],
  ["tracks", "tracks-b", "sky", "hills", "hydrangea", "jasmine", "wisteria"],
  ["clock", "clock-b", "sky", "hills", "hydrangea", "jasmine"],
  ["sky", "hills", "viaduct", "deck", "train", "wheel", "plume", "gate", "pavilion", "rings", "feast", "post", "tunnel", "cascade", "oak", "wisteria", "hydrangea", "jasmine"],
  ["arrival", "arrival-b", "engine", "sky", "hills", "hydrangea", "jasmine", "dove-a", "dove-b"],
  ["velvet", "wood", "deck", "bough-l", "bough-r"],
  ["sunset", "sunset-b", "sky", "hills", "hydrangea", "jasmine", "dove-a", "dove-b"],
];
const FIRST: Piece[] = ["station", "station-b", "glow", "velvet", "deck", "bough-l", "bough-r", "geara", "gearb", "gearc", ...PUFFS];
const PLATFORM: Piece[] = ["sky", "hills", "express", "station", "bough-l", "bough-r", ...PUFFS];

/** Where the wheels stand under the train, in its own pixels: x and diameter. */
const WHEELS: [number, number][] = [
  [62, 62], [128, 62], [262, 62], [328, 62], [438, 62], [504, 62], [638, 62], [704, 62],
  [836, 66], [906, 66], [1208, 66], [1278, 66], [1420, 66], [1500, 92], [1590, 92], [1674, 62], [1740, 62],
];
const TRAIN = 1823;

export function createWorld(root: HTMLElement, on: Events): World {
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const $$ = (s: string) => gsap.utils.toArray<HTMLElement>(root.querySelectorAll(s));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) root.dataset.calm = "";
  const ctx = gsap.context(() => {}, root);
  const canvas = $<HTMLCanvasElement>(".rw-sky");
  const off: (() => void)[] = [];
  let dead = false, opened = false, begun = false, raf = 0, dirty = true;

  let g: Painter | null = null;
  try { g = createPainter(canvas, () => (dirty = true)); } catch (e) { console.error("No WebGL", e); }
  if (!g) root.dataset.flat = "";

  let W = 1, H = 1, wide = false;
  const bob = (seed: number, a = 1) => (calm ? 0 : Math.sin(g!.t * 0.5 + seed) * a);
  const quad = (n: Piece, x: number, y: number, w: number, h: number, o?: Put) => g!.quad(n, x, y, w, h, o);
  /** A piece by its centre and width. */
  const mid = (n: Piece, cx: number, cy: number, w: number, o?: Put) => { const s = sizeOf(n), h = (w * s.h) / s.w; quad(n, cx - w / 2, cy - h / 2, w, h, o); };
  /** A piece standing on its foot. */
  const stand = (n: Piece, cx: number, foot: number, w: number, o?: Put) => { const s = sizeOf(n), h = (w * s.h) / s.w; quad(n, cx - w / 2, foot - h, w, h, o); };
  const cover = (n: Piece, o?: Put) => { const s = sizeOf(n), k = Math.max(W / s.w, H / s.h) * 1.12; quad(n, (W - s.w * k) / 2, (H - s.h * k) / 2, s.w * k, s.h * k, o); };

  /* ---------- how each painting is hung ---------- */
  const hang = {
    station: (): Plate => {
      if (wide) { const k = (H * 1.28) / STATION.h; return { k, x: W / 2 - 492 * k, y: -H * 0.235 }; }
      const k = Math.max(W / STATION.w, H / STATION.h); return { k, x: clamp(W / 2 - 492 * k, W - STATION.w * k, 0), y: (H - STATION.h * k) * 0.5 };
    },
    hero: (): Plate => {
      if (wide) { const k = (H * 1.16) / TALL.h; return { k, x: W - TALL.w * k, y: -H * 0.09 }; }
      const k = (W * 1.24) / TALL.w; return { k, x: -W * 0.075, y: Math.max(H - TALL.h * k, H * 0.305) };
    },
    carriage: (): Plate => {
      if (wide) { const k = Math.max((H * 1.34) / TALL.h, (W * 0.56) / TALL.w); return { k, x: 0, y: -H * 0.13 }; }
      const k = Math.max((H * 1.03) / TALL.h, (W * 1.5) / TALL.w); return { k, x: -W * 0.03, y: 0 };
    },
    tracks: (): Plate => {
      if (wide) { const k = (H * 1.3) / TALL.h; return { k, x: W / 2 - 543 * k, y: -H * 0.09 }; }
      const k = (W * 1.06) / TALL.w; return { k, x: -W * 0.03, y: Math.max(H - TALL.h * k, H * 0.37) };
    },
    clock: (): Plate => {
      if (wide) { const k = clamp((W * 0.58) / TALL.w, (H * 1.2) / TALL.h, (H * 1.36) / TALL.h); return { k, x: 0, y: -H * 0.07 }; }
      const k = Math.min((W * 0.985) / 780, (H * 0.92) / TALL.h); return { k, x: W / 2 - 555 * k, y: clamp(H - TALL.h * k, H * 0.13, H * 0.17) };
    },
    arrival: (): Plate => {
      if (wide) { const k = (H * 1.32) / TALL.h; return { k, x: 0, y: -H * 0.2 }; }
      const k = (W * 1.3) / TALL.w; return { k, x: -W * 0.13, y: Math.max(H - TALL.h * k, H * 0.2) };
    },
    sunset: (): Plate => {
      if (wide) { const k = (H * 1.2) / TALL.h; return { k, x: W * 0.02, y: -H * 0.1 }; }
      const k = (W * 1.2) / TALL.w; return { k, x: -W * 0.05, y: Math.max(H - TALL.h * k, H * 0.24) };
    },
  };
  const paint = (n: "station" | "hero" | "carriage" | "tracks" | "clock" | "arrival" | "sunset", o: Put = {}, over = true) => {
    const p = hang[n](), s = n === "station" ? STATION : TALL, w = s.w * p.k, h = s.h * p.k;
    if (over) cover(`${n}-b` as Piece, { mul: o.mul });
    // only the sides that end inside the screen melt into what lies behind
    const edge = [p.x > 1 ? 0.16 : 0, p.y > 1 ? 0.13 : 0, p.x + w < W - 1 ? 0.16 : 0, p.y + h < H - 1 ? 0.12 : 0];
    quad(n, p.x, p.y, w, h, { edge, lamps: 0.9, ...o });
    return p;
  };

  /** On a wide screen the painting stands in open country, which carries on to both sides of it. */
  const country = (shift: number, mul: RGB = [1, 1, 1], haze: RGB = [0.92, 0.82, 0.88]) => {
    quad("sky", -W * 0.04, -H * 0.04, W * 1.08, Math.max(H, W * 1.92), { mul });
    range(H * 0.34, H * 0.56, shift + 260, { mul, haze, hazeAmt: 0.24 }); range(H * 0.56, H * 0.62, shift * 1.6, { mul, haze, hazeAmt: 0.1 });
    bed(0.98, W * 0.4, 21, 0.9, { mul });
  };
  const heaven = (mul: RGB = [1, 1, 1]) => quad("sky", -W * 0.04, -H * 0.04, W * 1.08, Math.max(H, W * 1.92), { mul });
  /** Flowers along the foot of the open country, from a to b of the width. */
  const border = (a: number, b: number, mul?: RGB) => { const w = H * 0.42, n = Math.max(1, Math.round(((b - a) * W) / (w * 0.6))); for (let i = 0; i <= n; i++) stand(i % 2 ? "jasmine" : "hydrangea", mix(a, b, i / n) * W, H + w * (0.06 + 0.06 * rnd(i)), w * (0.85 + 0.3 * rnd(i + 4)), { mul, flip: i % 3 > 1 }); };

  /* ---------- small life ---------- */
  const dove = (n: "dove-a" | "dove-b", cx: number, cy: number, w: number, seed: number, o: Put = {}) => {
    const s = sizeOf(n), h = (w * s.h) / s.w, line = 0.6, b = g!.t * 0.9 + seed, rest = step(-0.1, 0.5, Math.sin(b * 0.7));
    const beat = calm ? 1 : mix(0.86 + 0.08 * Math.sin(b), 0.5 + 0.5 * Math.cos(b * 7), rest), top = line * h * Math.max(0.12, beat);
    const x = cx - w / 2, y = cy - h / 2 + (calm ? 0 : Math.sin(b * 7 + 1.2) * h * 0.04 * rest);
    quad(n, x, y + line * h, w, h * (1 - line), { ...o, uv: [0, line, 1, 1 - line] });
    quad(n, x, y + line * h - top, w, top + 0.6, { ...o, uv: [0, 0, 1, line] });
  };
  const flock = (y: number, w: number, seed: number, o?: Put) => {
    const u = calm ? 0.45 : (g!.t * 0.019 + seed) % 1, x = W * mix(1.2, -0.25, u);
    dove("dove-a", x, H * (y - 0.05 * Math.sin(u * 5)), w, seed * 9, o);
    dove("dove-b", x + w * 1.25, H * (y + 0.045 - 0.04 * Math.sin(u * 5 + 0.7)), w * 0.8, seed * 9 + 2.4, o);
  };
  /** Steam rising from a chimney at x, y and trailing to the left. */
  const smoke = (x: number, y: number, w: number, alpha = 1, n = 3) => {
    const s = sizeOf("plume");
    for (let i = 0; i < n; i++) {
      const u = calm ? 0.6 : (g!.t * 0.17 + i / n) % 1, k = w * (0.3 + 0.85 * u), h = (k * s.h) / s.w;
      quad("plume", x - k * 0.925 - u * w * 0.1, y - h * 0.97 - u * h * 0.06, k, h, { flip: true, alpha: alpha * 0.8 * step(0, 0.22, u) * step(1, 0.5, u) });
    }
  };
  /** A bed of steam at the wheels. */
  const bed = (y: number, w: number, seed: number, alpha: number, o: Put = {}) => {
    for (let i = 0; i < 4; i++) {
      const u = (i / 4 + rnd(seed + i) * 0.2 + (calm ? 0 : g!.t * 0.006 * (1 + rnd(seed + i * 3)))) % 1;
      mid(PUFFS[(i + Math.floor(seed)) % 3], mix(-0.35, 1.35, u) * W, H * y + (rnd(seed + i + 5) - 0.5) * H * 0.03, w * (0.8 + 0.5 * rnd(seed + i + 9)), { alpha: alpha * step(0, 0.14, u) * step(1, 0.86, u), flip: i % 2 > 0, ...o });
    }
  };
  /** The mountains, as one endless range moving past. */
  const range = (y: number, h: number, shift: number, o?: Put) => {
    const s = sizeOf("hills"), w = (h * s.w) / s.h; let x = -((((shift % w) + w) % w));
    for (; x < W; x += w - 0.5) quad("hills", x, y, w, h, { fall: 0.07, ...o });
  };

  /* ---------- 01 the station ---------- */
  const film = { gear: 0, glow: 0, place: 0, veil: 0, roll: 0, hero: 0 };
  const station = () => {
    if (wide) { // the waiting room: buttoned velvet, a gold moulding and flowers on either side of the painting
      const q = hang.station(), w = STATION.w * q.k, t = H * 0.36, a = q.x, b = q.x + w;
      for (let y0 = 0; y0 < H; y0 += t) for (let i = 0; a - i * t > 0; i++) { quad("velvet", a - (i + 1) * t, y0, t + 0.5, t + 0.5); quad("velvet", b + i * t, y0, t + 0.5, t + 0.5); }
    }
    const p = paint("station", { ...(wide ? { edge: [0, 0, 0, 0] } : {}), relief: calm ? [0, 0] : [bob(0, 0.006), bob(1.7, 0.003)], lamps: 1 }, !wide), k = p.k;
    if (wide) {
      const w = STATION.w * k, b = H * 0.6; for (const x of [p.x, p.x + w]) quad("deck", x - H / 2, H / 2 - 7, H, 14, { rot: Math.PI / 2, uv: [0, 0.02, 1, 0.14] });
      quad("bough-l", -b * 0.05, -b * 0.06, b, b * 1.28); quad("bough-r", W - b * 0.86, -b * 0.06, b * 0.89, b * 1.28);
    }
    ([["geara", 453, 1017.8, 56.3, 1], ["gearc", 552.5, 988.3, 43.9, 1.28], ["gearb", 496.2, 1026.9, 43.2, -1.3]] as const).forEach(([n, x, y, r, d]) =>
      quad(n, p.x + (x - r) * k, p.y + (y - r) * k, 2 * r * k, 2 * r * k, { rot: film.gear * d }));
    if (film.glow) mid("glow", p.x + 470 * k, p.y + 792 * k, 330 * k, { alpha: film.glow * 0.55 });
    g!.dust(false, 50, 0.9, 0);
  };
  /** Behind the gates: the wedding train, waiting in steam and early light. */
  const platform = () => {
    const r = film.roll, k = wide ? Math.max((W * 1.16) / 1672, (H * 0.86) / 941) : (W * 2.05) / 1672, w = 1672 * k, h = 941 * k;
    quad("sky", -W * 0.05, -H * 0.1, W * 1.1, Math.max(H * 0.95, W * 1.1 * 1.78), {});
    range(H * (wide ? 0.12 : 0.27), H * (wide ? 0.62 : 0.4), W * 0.3 + r * W * 0.06, { haze: [1, 0.86, 0.8], hazeAmt: 0.12 });
    // the marble platform of the station runs on beneath the rails
    const fh = H * (wide ? 0.42 : 0.44); quad("station", -W * 0.02, H - fh, W * 1.04, fh, { uv: wide ? [0.29, 0.765, 0.38, 0.1] : [0.3, 0.765, 0.35, 0.165], edge: [0, 0.26, 0, 0], mul: [1, 0.96, 0.94] });
    const x = (wide ? -W * 0.1 : -W * 0.86) + r * W * (wide ? 0.09 : 0.2), y = H * (wide ? 0.95 : 0.8) - h + r * w * 0.012;
    bed(wide ? 0.8 : 0.72, wide ? W * 0.5 : W * 0.95, 3, 0.8);
    quad("express", x, y, w, h, { lamps: 1.5, edge: [0, 0, 0, 0.07] });
    bed(wide ? 0.98 : 0.835, wide ? W * 0.42 : W * 0.8, 7, 0.75 + 0.25 * r);
    if (r > 0) bed(wide ? 0.88 : 0.77, wide ? W * 0.3 : W * 0.55, 12, step(0, 0.3, r) * 0.6);
    const b = wide ? H * 0.62 : W * 0.62; quad("bough-l", -b * 0.04, -b * 0.05, b, b * 1.28); quad("bough-r", W - b * 0.86, -b * 0.05, b * 0.89, b * 1.28);
    g!.dust(false, 50, 0.8, 0);
  };

  /* ---------- 02 all aboard ---------- */
  const hero = (p: number) => {
    const a = 1 - film.hero, t = calm ? 0 : g!.t;
    quad("sky", -W * 0.04, -H * 0.04, W * 1.08, Math.max(H, W * 1.92), { mul: [0.98, 0.98, 1.02] });
    if (wide) { range(H * 0.5, H * 0.62, t * 5 + p * W * 0.1, { haze: [0.9, 0.8, 0.9], hazeAmt: 0.12 }); bed(1.0, W * 0.4, 21, 0.9); }
    const pl = paint("hero", { relief: calm ? [0, 0] : [(p - 0.5) * 0.045 + bob(0, 0.004), (p - 0.5) * -0.012], fall: 0.05, edge: wide ? [0.14, 0, 0, 0] : [0, 0.12, 0, 0] }, false);
    // the engine far ahead keeps breathing
    const s = pl.k; for (let i = 0; i < 2; i++) { const u = calm ? 0.5 : (t * 0.11 + i / 2) % 1; mid("wisp", pl.x + (905 - 250 * u) * s, pl.y + (600 - 95 * u) * s, (120 + 300 * u) * s, { alpha: 0.75 * step(0, 0.25, u) * step(1, 0.5, u) }); }
    // gardens slip past at the foot of the train
    const span = W * 2.1, n = wide ? 5 : 4;
    for (let i = 0; i < n; i++) { const w = wide ? H * 0.4 : W * 0.5, x = ((((i * span) / n - t * W * (wide ? 0.05 : 0.085) - p * W * 1.1) % span) + span) % span - W * 0.55; stand(i % 2 ? "jasmine" : "hydrangea", x, H + w * 0.1, w * (0.9 + 0.3 * rnd(i)), {}); }
    flock(wide ? 0.16 : 0.36, wide ? H * 0.085 : W * 0.12, 0.3, { alpha: 1 - a });
  };

  /* ---------- 03 the reserved seat ---------- */
  const carriage = (p: number) => {
    const pl = hang.carriage(), k = pl.k, x = pl.x + 50 * k, y = pl.y + 60 * k, w = 575 * k, h = 620 * k, go = (calm ? 0 : g!.t * 16) + p * W * 0.9;
    // the country beyond the glass; everything outside the window is painted over by the carriage
    quad("sky", x, y - h * 0.1, wide ? W : w, (wide ? W : w) * 1.78);
    range(y + h * 0.16, h * 0.78, go * 0.35, { haze: [1, 0.86, 0.78], hazeAmt: 0.16 });
    range(y + h * 0.52, h * 0.72, go * 0.9 + 200, { mul: [0.96, 1, 0.92] });
    const span = w * 2.6;
    for (let i = 0; i < 5; i++) { const s = (((i * span) / 5 - go * 2.6) % span + span) % span - w * 0.5; stand((["oak", "hydrangea", "wisteria", "hydrangea", "oak"] as const)[i], x + s, y + h * (1.02 + 0.06 * rnd(i)), w * [0.62, 0.42, 0.6, 0.46, 0.5][i], { haze: [1, 0.9, 0.8], hazeAmt: 0.08 }); }
    // light crosses the cabin as the trees go by
    const l = calm ? 0 : 0.035 * Math.sin(go * 0.02) + 0.02 * Math.sin(go * 0.047);
    const mul: RGB = [1 + l, 1 + l * 0.9, 1 + l * 0.7];
    if (wide) quad("carriage", pl.x + TALL.w * k - 1, pl.y, TALL.w * k, TALL.h * k, { mul, flip: true }); // the compartment goes on
    paint("carriage", { mul, lamps: 1.1, edge: [0, 0, 0, 0] }, false);
  };

  /* ---------- 04 two journeys ---------- */
  const tracks = (p: number) => {
    if (wide) { country(p * W * 0.05); stand("wisteria", W * 0.1, H * 0.98, H * 0.62); stand("wisteria", W * 0.9, H * 0.98, H * 0.62, { flip: true }); }
    else heaven();
    paint("tracks", { relief: calm ? [0, 0] : [bob(0, 0.005), (0.5 - p) * 0.028], fall: 0.05 }, false);
    if (wide) { border(-0.02, 0.24); border(0.76, 1.02); }
    g!.dust(true, 8, 0.9, p * 2);
  };

  /* ---------- 05 the station of time ---------- */
  const clock = () => { if (wide) country(200); paint("clock", { lamps: 1.1 }, !wide); if (wide) border(0.62, 1.02); g!.dust(false, 46, 0.8, y / view); };

  /* ---------- 06 the line ---------- */
  const STOPS = [0.13, 0.325, 0.525, 0.725, 0.94], HOLD = 0.046;
  let was = 0, haste = 0;
  /** Where the train is on the line; it slows into every station and draws away again. */
  const run = (p: number) => {
    if (p < STOPS[0] - HOLD) return mix(-0.8, 0, step(0, STOPS[0] - HOLD, p));
    for (let i = 0; i < 4; i++) {
      const a = STOPS[i] + HOLD, b = STOPS[i + 1] - HOLD;
      if (p < a) return i;
      if (p < b) { const t = (p - a) / (b - a); return i + t * t * t * (t * (t * 6 - 15) + 10); }
    }
    return 4;
  };
  const line = (p: number) => {
    const at = calm ? Math.round(run(p)) : run(p), t = calm ? 0 : g!.t, D = wide ? Math.max(W * 1.15, H * 1.75) : W * 2.5, cam = at * D;
    const tw = wide ? Math.min(W * 0.62, H * 1.25) : W * 1.26, ts = tw / TRAIN, dy = H * (wide ? 0.72 : 0.63);
    const late = step(2.6, 4, at), sun: RGB = tint([1, 1, 1], [1.02, 0.76, 0.7], late), near: RGB = tint([1, 1, 1], [0.96, 0.78, 0.74], late), warm: Put = { mul: sun, haze: [1, 0.72, 0.56], hazeAmt: 0.05 + 0.16 * late };
    haste += (clamp((Math.abs(cam - was) / W) * 110) - haste) * 0.05; was = cam; // steam trails only while the train runs
    const S = (wx: number) => W / 2 + wx * D - cam;
    quad("sky", -W * 0.04 - at * W * 0.01, -H * 0.05, W * 1.12, Math.max(H * 0.92, W * 2), { mul: tint([1, 1, 1], [1.06, 0.74, 0.68], late) });
    for (let i = 0; i < 4; i++) { const w = (wide ? H * 0.5 : W * 0.62) * (0.7 + rnd(i) * 0.6), span = W + w * 2; mid(i % 2 ? "cloud-b" : "cloud-a", ((i * 0.31 * span - cam * 0.05 - t * 4) % span + span) % span - w, H * (0.12 + 0.07 * i), w, { alpha: 0.75, mul: sun }); }
    range(H * (wide ? 0.2 : 0.29), H * (wide ? 0.55 : 0.36), cam * 0.16, warm);
    range(H * (wide ? 0.55 : 0.52), H * (wide ? 0.6 : 0.42), cam * 0.36 + 300, { ...warm, mul: tint([0.9, 0.96, 0.9], [0.86, 0.72, 0.66], late) });
    // great falls tumble under the line between the stations
    const cw = wide ? H * 1.1 : W * 1.25;
    for (const c of [0.5, 2.5]) mid("cascade", S(c), dy + cw * 0.25, cw, { fall: 0.12, mul: near, edge: [0.1, 0.1, 0.1, 0.3] });
    // trees along the way
    const trees: [Piece, number, number][] = [["oak", 0.3, 0.62], ["wisteria", 0.72, 0.6], ["oak", 1.24, 0.5], ["wisteria", 2.27, 0.62], ["oak", 2.72, 0.66], ["wisteria", 3.3, 0.6], ["oak", 3.52, 0.7], ["wisteria", 3.74, 0.52]];
    const u = wide ? H * 0.62 : W;
    for (const [n, x, w] of trees) stand(n, S(x), dy + 6, u * w, { mul: near });
    // the five stations
    const foot = dy + 3, lift = 66 * ts;
    stand("gate", S(0), foot - lift * (wide ? 1 : 0.3), u * (wide ? 0.8 : 0.88), { mul: near, lamps: 1 });
    stand("pavilion", S(1), foot - lift * (wide ? 1 : 0.3), u * (wide ? 0.98 : 1), { mul: near, lamps: 1 });
    stand("rings", S(2), foot - lift * (wide ? 1.1 : 0.45), u * (wide ? 1.14 : 1.16), { mul: near, lamps: 1.2 });
    stand("feast", S(3), foot - lift * (wide ? 1 : 0.3), u * (wide ? 0.72 : 0.86), { mul: near, lamps: 1.4 });
    stand("post", S(4) + u * 0.02, foot, u * 0.74, { mul: near, lamps: 1.2 });
    // hedges hide the feet of everything that stands behind the rails
    const hw = u * 0.3, from = Math.floor((cam - W) / (hw * 0.72)), to = from + Math.ceil((W * 2) / (hw * 0.72)) + 2;
    for (let i = from; i <= to; i++) { const x = W / 2 + i * hw * 0.72 - cam; if (Math.abs((i * hw * 0.72) / D - 1.5) < 0.3) continue; stand(Math.abs(i) % 3 ? "hydrangea" : "jasmine", x, dy + 4, hw * (0.8 + 0.35 * rnd(i + 50)), { flip: Math.abs(i) % 2 > 0, mul: near }); }
    // the tunnel
    const s = sizeOf("tunnel"), tk = ts * 1.28, pw = s.w * tk, ph = s.h * tk, x0 = S(1.5) - pw, ty = dy - 744 * tk;
    if (x0 < W && x0 + pw * 2 > 0) { quad("tunnel", x0, ty, pw + 0.5, ph, { lamps: 1.4, mul: near }); quad("tunnel", x0 + pw, ty, pw, ph, { flip: true, lamps: 1.4, mul: near }); }
    const cut: [number, number] = [x0 + 470 * tk, x0 + pw * 2 - 470 * tk];
    // the viaduct and its rails are one unbroken piece from the first station to the last
    const v = sizeOf("viaduct"), vk = ts * (wide ? 1.05 : 1.15), vw = v.w * vk, vh = v.h * vk, deck = 42 * ts * 1.25, dw = 256 * ts * 1.25;
    for (let x = -(((cam % vw) + vw) % vw); x < W; x += vw) quad("viaduct", x, dy + deck * 0.55, vw + 0.6, vh, { mul: near });
    for (let x = -(((cam % dw) + dw) % dw); x < W; x += dw) quad("deck", x, dy - deck * 0.12, dw + 0.4, deck, { mul: near });
    // the train
    const tx = wide ? W / 2 - tw / 2 : W * 0.985 - tw, body = 252 * ts, by = dy - body - 20 * ts, moving = Math.abs(at - Math.round(at)) > 0.002, sway = moving && !calm ? Math.sin(t * 9) * 0.35 : 0;
    const chimney = tx + 1640 * ts; if (chimney < cut[0] || chimney > cut[1]) smoke(chimney, by + 6 * ts, tw * mix(0.17, 0.42, haste), mix(0.7, 0.95, haste));
    quad("train", tx, by + sway, tw, body, { lamps: 0.8, mul: near, cut });
    for (const [x, d] of WHEELS) { const r = d * ts; quad("wheel", tx + x * ts - r / 2, dy - r + 1, r, r, { rot: (cam / (r / 2)) % 6.2832, mul: near, cut }); }
    // gardens and mist in front of the arches
    const gw = u * 0.52, gs = gw * 0.8, f = cam * 1.35, a = Math.floor((f - gw) / gs);
    const pier = dy + deck * 0.55 + vh; if (pier < H) for (let i = 0; i < 6; i++) { const w = u * 0.7, span = W + w; mid(PUFFS[i % 3], (((i * span) / 6 - cam * 1.1) % span + span) % span - w / 2, pier + w * 0.06, w, { flip: i % 2 > 0, mul: tint([1, 1, 1], [1.04, 0.8, 0.76], late) }); } // the piers stand in mist
    bed(wide ? 1.0 : 0.9, wide ? W * 0.34 : W * 0.8, 31, 0.92, { mul: tint([1, 1, 1], [1.04, 0.8, 0.76], late) });
    for (let i = a; i <= a + Math.ceil((W + gw * 2) / gs); i++) stand(Math.abs(i) % 2 ? "hydrangea" : "jasmine", i * gs - f + gw / 2, H + gw * (0.09 + 0.1 * rnd(i + 9)), gw * (0.95 + 0.25 * rnd(i)), { flip: rnd(i + 3) > 0.5, mul: near });
    g!.dust(true, 7, 0.8, at);
    names(run(p));
  };

  /* ---------- 07 the final destination ---------- */
  const arrival = (p: number) => {
    const e = calm ? 1 : step(0.02, 0.56, p), pl = (wide ? country(p * W * 0.04) : heaven(), paint("arrival", { relief: [0, 0], lamps: 1.2 }, false)), k = pl.k;
    if (wide) border(0.6, 1.02);
    // the engine draws up along the rails it is painted on, growing out of their vanishing point
    const s = mix(0.8, 1, 1 - (1 - e) ** 1.6), vx = -70, vy = 800, X = (n: number) => pl.x + (vx + (n - vx) * s) * k, Y = (n: number) => pl.y + (vy + (n - vy) * s) * k;
    const puff = 0.55 + 0.45 * (1 - e);
    mid("puff", X(480), Y(700), 420 * k, { alpha: (1 - e) * 0.95 }); mid("cloud-a", X(560), Y(860), 520 * k, { alpha: step(1, 0.6, e) * 0.9 });
    quad("engine", X(0), Y(541.5), 577 * s * k, 494.5 * s * k, { lamps: 1.6 });
    smoke(X(345), Y(550), 330 * k, 0.65 * puff, 2);
    const u = calm ? 0.4 : (g!.t * 0.12) % 1;
    mid("puff", X(250 - 90 * u), Y(985), (200 + 170 * u) * k, { alpha: 0.75 * puff * step(0, 0.3, u) * step(1, 0.5, u) });
    mid("cloud-b", X(440 + 60 * u), Y(1030), (190 + 160 * u) * k, { alpha: 0.6 * puff * step(0, 0.3, u) * step(1, 0.5, u) });
    flock(wide ? 0.13 : 0.31, wide ? H * 0.07 : W * 0.1, 0.62, { alpha: 0.95 });
  };

  /* ---------- 08 the reservation counter ---------- */
  const counter = (p: number) => {
    const t = wide ? H * 0.42 : W * 0.62, y0 = -((p * H * 0.16) % t);
    for (let yy = y0; yy < H; yy += t) for (let x = (W % t) / 2 - t; x < W; x += t) quad("velvet", x, yy, t + 0.5, t + 0.5);
    const wh = H * (wide ? 0.2 : 0.17), wy = H - wh; quad("wood", 0, wy, W, wh);
    const b = 5; quad("deck", 0, wy - b, W, b * 1.6, { uv: [0, 0.02, 1, 0.14] });
    const l = wide ? H * 0.72 : W * 0.52; quad("bough-l", -l * 0.05, -l * 0.06, l, l * 1.28, { alpha: 0.98 }); quad("bough-r", W - l * 0.86, -l * 0.06, l * 0.89, l * 1.28);
    g!.dust(false, 40, 0.8, p * 2);
  };

  /* ---------- 09 next stop ---------- */
  const forever = (p: number) => {
    const dusk: RGB = [1.02, 0.72, 0.68];
    if (wide) country(p * W * 0.05, dusk, [1, 0.62, 0.5]); else heaven([1.04, 0.72, 0.7]);
    paint("sunset", { relief: calm ? [0, 0] : [(p - 0.5) * 0.02 + bob(0, 0.006), (0.5 - p) * 0.014], lamps: 0.8, fall: 0.05 }, false);
    if (wide) border(0.56, 1.02, [0.95, 0.74, 0.74]);
    flock(wide ? 0.3 : 0.45, wide ? H * 0.07 : W * 0.1, 0.4, { mul: [1, 0.88, 0.82] });
    g!.dust(false, 40, 0.8, p); g!.dust(true, 7, 0.8, p);
  };

  /* ---------- steam between the chapters ---------- */
  const veil = (q: number, i: number) => {
    const c = step(0.1, 0.42, q) * step(0.94, 0.6, q), kind = DRIFTS[i], far = calm ? 0 : q * 1.6;
    const puffs = (front: boolean) => {
      if (calm) return;
      for (let j = front ? 0 : 8; j < (front ? 8 : 14); j++) {
        const lag = rnd(j + 5) * 0.3, t = clamp((q - lag * 0.75) / (1 - 0.3 * 0.75)), a = step(0, 0.16, t) * step(1, 0.8, t);
        if (a <= 0) continue;
        const u = rnd(j + 21), size = (wide ? W * 0.6 : W * 1.3) * (0.8 + rnd(j + 40) * 0.7), o: Put = { alpha: a, flip: j % 2 > 0, mul: tint(DIM[i], LIT[i], 0.8) };
        const th = j * 2.4;
        if (kind === "through") { const r = mix(0.1 + u * 0.4, 1.1, t * t); mid(PUFFS[j % 3], W * 0.5 + Math.cos(th) * r * W * 0.9, H * 0.52 + Math.sin(th) * r * H * 0.85, size * (0.45 + 1.3 * t * t), o); }
        else { const m = mix(1.6, -0.6, t); mid(PUFFS[j % 3], kind === "left" ? m * W : kind === "right" ? (1 - m) * W : u * W, kind === "up" ? m * H : u * H, size, o); }
      }
    };
    puffs(false);
    g!.mist(c * 1.08, kind === "left" ? far : kind === "right" ? -far : 0, kind === "up" ? far : 0, LIT[i], DIM[i]);
    puffs(true);
  };

  /* ---------- the scroll ---------- */
  const sections = $$("[data-chapter]"), stages = sections.map((s) => s.querySelector<HTMLElement>(":scope > .rw-stage")), halts = $$(".rw-halt"), title = $(".rw-line h2");
  let tops: number[] = [], sizes: number[] = [], lines: (gsap.core.Timeline | null)[] = [], y = 0, view = 1;
  const names = (at: number) => {
    halts.forEach((el, i) => {
      const v = calm ? +(Math.round(at) === i) : step(0.34, 0.14, Math.abs(at - i));
      el.style.opacity = String(v); el.style.setProperty("--v", v.toFixed(3)); el.style.visibility = v < 0.01 ? "hidden" : "";
    });
    title.style.opacity = String(step(-1, -0.82, at) * step(-0.36, -0.5, at));
  };
  /** Live words and dials are laid exactly over the paintings they belong to. */
  const dock = () => {
    const set = (s: string, p: Plate) => { const el = $(s); el.style.setProperty("--x", `${p.x}px`); el.style.setProperty("--y", `${p.y}px`); el.style.setProperty("--k", String(p.k)); };
    set(".rw-time .rw-stage", hang.clock()); set(".rw-pair .rw-stage", hang.tracks()); set(".rw-gatehouse", hang.station());
  };
  const measure = () => {
    if (g) { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; g.resize(scale); } else { W = innerWidth; H = innerHeight; }
    wide = W > H * 0.95; root.dataset.shape = wide ? "wide" : "tall"; view = innerHeight;
    tops = sections.map((s) => s.offsetTop); sizes = sections.map((s) => s.offsetHeight);
    dock(); if (!begun) rest(); dirty = true;
  };
  const SCENES = [hero, carriage, tracks, clock, line, arrival, counter, forever];

  const sharpest = clamp(devicePixelRatio || 1, 1.5, 2.5), finest = clamp(devicePixelRatio || 1, 1.5, 3), // the ticket scene stands still, so it is drawn at full fineness
     softest = Math.min(sharpest, 1.6);
  let scale = finest, last = 0, slow = 0, frames = 0, now = -1;
  const shown = new Map<number, number>();
  const seen = (i: number, dt: number) => { const v = clamp((shown.get(i) ?? 0) + (NEEDS[i].every((n) => g!.has(n)) ? (calm ? 1 : dt * 1.4) : -1)); if (v < 1) dirty = true; shown.set(i, v); return v; };
  const frame = (ms: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms;
    const goal = opened ? scrollY : 0, jump = Math.abs(goal - y) > view * 3;
    const ny = calm || jump ? goal : Math.abs(goal - y) < 0.2 ? goal : y + (goal - y) * (1 - Math.exp(-dt * 7.5));
    if (calm && ny === y && !dirty) return;
    y = ny; dirty = false;
    if (!calm) for (let i = 0; i < sections.length; i++) lines[i]?.progress(clamp((y - tops[i]) / Math.max(1, sizes[i] - view)));
    else lines.forEach((l, i) => {
      // without motion each chapter simply stands composed; the two families and the union are shown in turn
      const p = (y - tops[i]) / Math.max(1, sizes[i] - view);
      l?.progress(i === 2 ? (p < 0.34 ? 0.2 : p < 0.67 ? 0.55 : 0.88) : (l.data as number));
    });
    if (!g) return;
    if (!calm) {
      g.t += dt;
      // a phone that cannot keep up draws fewer pixels, never so few that the paintings blur
      if (opened && frames++ > 30 && dt < 0.06) { slow = slow * 0.96 + dt * 0.04; if (slow > 0.027 && scale > softest) { scale = Math.max(softest, scale * 0.85); slow = 0.016; frames = 0; g.resize(scale); } }
    }
    // live words never ride in on a hard edge: each stage appears after the steam and leaves before it
    if (opened) stages.forEach((el, i) => {
      if (!el) return;
      const v = (i ? step(tops[i] - view * 0.22, tops[i], y) : 1) * (i < stages.length - 1 ? step(tops[i + 1] - view * 0.62, tops[i + 1] - view * 0.98, y) : 1), k = v.toFixed(2);
      if (el.dataset.v !== k) { el.dataset.v = k; el.style.opacity = k; el.style.pointerEvents = v < 0.5 ? "none" : ""; }
    });
    let at = 0;
    for (let i = 1; i < sections.length; i++) if (opened && y >= tops[i] - view * 0.5) at = i;
    if (at !== now) { now = at; plan(at); root.dataset.now = String(at); }
    g.clear();
    if (!opened && film.place < 2) { if (film.place === 0) station(); else platform(); }
    else {
      SCENES[at](opened ? clamp((y - tops[at]) / Math.max(1, sizes[at] - view)) : 0);
      const a = seen(at, dt); if (a < 1) g.mist((1 - a) * 1.08, 0, 0, LIT[Math.min(at, 6)], DIM[Math.min(at, 6)]);
    }
    if (film.veil > 0 && film.veil < 1) veil(film.veil, film.place === 2 || film.roll > 0 ? 0 : 2);
    if (opened) for (let i = 1; i < sections.length; i++) { const q = (y - tops[i] + view) / view; if (q > 0 && q < 1) veil(q, i - 1); }
  };
  const plan = (i: number) => {
    const near = [i, i + 1, i - 1].filter((j) => j >= 0 && j < NEEDS.length);
    if (opened) g?.want([...PUFFS, ...NEEDS[i]], near.flatMap((j) => NEEDS[j]));
    else g?.want(begun ? [...PLATFORM, ...NEEDS[0]] : FIRST, begun ? FIRST : [...PLATFORM, ...NEEDS[0]]);
  };

  /* ---------- the ticket ---------- */
  const ticket = $<HTMLButtonElement>(".rw-ticket"), tray = $(".rw-tray"), hint = $(".rw-hint");
  const spot = () => {
    const p = hang.station(), tw = Math.min(wide ? H * 0.42 : W * 0.76, 400), th = (tw * 605) / 1400;
    const top = Math.max(p.y + 1262 * p.k, H * 0.7);
    return { tw, th, x: W / 2, y: Math.min(top + th * 0.5, innerHeight - th * 0.5 - 62), sx: p.x + 481 * p.k, sy: p.y + 811 * p.k, sw: (180 * p.k) / tw, k: p.k };
  };
  function rest() {
    const s = spot(); gsap.set(ticket, { width: s.tw, x: s.x - s.tw / 2, y: s.y - s.th / 2, scale: 1, rotation: 0 });
    hint.style.top = `${s.y + s.th / 2 + 10}px`;
  }
  const listen = <K extends keyof HTMLElementEventMap>(el: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void) => { el.addEventListener(k, f as EventListener); off.push(() => el.removeEventListener(k, f as EventListener)); };
  let hold: { id: number; x: number; y: number; dx: number; dy: number } | null = null, dragged = false;
  listen(ticket, "pointerdown", (e) => {
    if (begun || root.dataset.phase === "loading") return;
    dragged = false; hold = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; ticket.setPointerCapture(e.pointerId);
  });
  listen(ticket, "pointermove", (e) => {
    if (!hold || e.pointerId !== hold.id || begun) return;
    hold.dx = e.clientX - hold.x; hold.dy = e.clientY - hold.y; if (Math.hypot(hold.dx, hold.dy) > 8) dragged = true;
    const s = spot(), cx = s.x + hold.dx, cy = s.y + hold.dy, near = clamp(1 - Math.hypot(cx - s.sx, cy - s.sy) / Math.max(80, s.y - s.sy));
    gsap.set(ticket, { x: cx - s.tw / 2, y: cy - s.th / 2, scale: mix(1, s.sw, near), rotation: clamp(hold.dx * 0.03, -8, 8) });
    film.glow = calm ? 0 : near; dirty = true;
    if (near > 0.72) insert();
  });
  const drop = () => { if (!hold) return; hold = null; if (!begun && dragged) { gsap.to(film, { glow: 0, duration: 0.4 }); const s = spot(); gsap.to(ticket, { x: s.x - s.tw / 2, y: s.y - s.th / 2, scale: 1, rotation: 0, duration: 0.7, ease: "back.out(1.4)" }); } };
  listen(ticket, "pointerup", drop); listen(ticket, "pointercancel", drop);
  listen(ticket, "click", () => { if (dragged) dragged = false; else insert(); });

  let show: gsap.core.Timeline | null = null;
  listen(root, "click", () => { if (show && show.time() > 1.2) show.timeScale(3); }); // the impatient may hurry the porter
  function insert() {
    if (begun || dead || root.dataset.phase === "loading") return;
    begun = true; hold = null; on.boarding(); plan(0);
    const names = $$(".rw-hero .rw-name"), rests = $$(".rw-hero [data-in]");
    const open = () => { if (dead) return; opened = true; show = null; if (scale > sharpest) { scale = sharpest; g?.resize(scale); } on.opened(); void g?.fetchAhead(NEEDS.flat()); };
    ctx.add(() => {
      if (calm || !g) { Object.assign(film, { place: 2, hero: 1 }); dirty = true; gsap.set(".rw-gatehouse", { autoAlpha: 0 }); open(); return; }
      const s = spot(), left = s.sx - s.tw / 2, lip = s.sy - s.th / 2 + (s.th * s.sw) / 2 + 2;
      gsap.set(names, { "--cut": 0 }); gsap.set(rests, { opacity: 0, y: 14 });
      show = gsap.timeline({ onComplete: open })
        .to(hint, { opacity: 0, duration: 0.4 }, 0)
        .to(ticket, { x: left, y: lip, scale: s.sw, rotation: 0, duration: 0.55, ease: "power2.inOut" }, 0)
        .to(film, { glow: 1, duration: 0.5 }, 0.1)
        // from here the slot swallows whatever rises above its lip
        .set(tray, { clipPath: `inset(${s.sy}px 0px 0px 0px)` }, 0.56)
        .to(ticket, { y: lip - s.th * s.sw - 6, duration: 0.8, ease: "power1.in" }, 0.58)
        .to(film, { gear: 11, duration: 2.1, ease: "power1.inOut" }, 1.2)
        .to(film, { glow: 0.25, duration: 0.16, yoyo: true, repeat: 5 }, 1.5)
        .set(".rw-ticket .rw-punch", { opacity: 1, scale: 1 }, 2.4)
        .to(ticket, { y: lip, duration: 0.7, ease: "power2.out" }, 2.6)
        .set(tray, { clipPath: "none" }, 3.32)
        .to(ticket, { x: W / 2 - s.tw / 2, y: H * 0.46 - s.th / 2, scale: 1.12, duration: 0.9, ease: "power3.out" }, 3.34)
        .to(ticket, { opacity: 0, y: `-=${H * 0.06}`, duration: 0.6, ease: "power1.in" }, 4.9)
        .to(film, { veil: 0.5, duration: 1.15, ease: "sine.in" }, 4.5)
        .set(film, { place: 1 }, 5.65)
        .set(".rw-gates", { autoAlpha: 1 }, 5.65)
        .to(film, { veil: 1, duration: 1.3, ease: "sine.out" }, 5.66)
        .set(film, { veil: 0 }, 6.97)
        .fromTo(".rw-arch", { opacity: 0 }, { opacity: 1, duration: 0.8 }, 6.1)
        .to(".rw-leaf.is-l", { rotationY: 104, duration: 2.5, ease: "power2.inOut" }, 7.1)
        .to(".rw-leaf.is-r", { rotationY: -104, duration: 2.5, ease: "power2.inOut" }, 7.1)
        .to(".rw-fence", { scale: wide ? 2.1 : 1.25, duration: 3.2, ease: "power1.in" }, 7.9) // and we walk through
        .to(film, { roll: 1, duration: 4, ease: "power1.in" }, 8.4)
        .to(".rw-gates", { opacity: 0, duration: 0.8 }, 10.4)
        .to(film, { veil: 0.5, duration: 1.1, ease: "sine.in" }, 10.2)
        .set(film, { place: 2 }, 11.3)
        .to(film, { veil: 1, duration: 1.4, ease: "sine.out" }, 11.31)
        .to(film, { hero: 1, duration: 2 }, 11.4)
        .to(rests, { opacity: 1, y: 0, duration: 1, stagger: 0.7, ease: "power2.out" }, 12)
        .to(names, { "--cut": 1, duration: 1.5, stagger: 0.55, ease: "power1.inOut" }, 12.2);
    });
  }

  /* ---------- the words ---------- */
  function scenes() {
    if (dead) return;
    ctx.add(() => {
      lines.forEach((l) => l?.kill());
      const act = (i: number, still: number, f: (t: gsap.core.Timeline) => void) => { const t = gsap.timeline({ paused: true, defaults: { ease: "none" }, data: still } as gsap.TimelineVars); f(t); t.to({}, { duration: 0.001 }, 0.999); lines[i] = t; };
      const rise = { opacity: 0, y: 16 }, set = { opacity: 1, y: 0 };
      lines = sections.map(() => null);
      act(0, 0, (t) => t.fromTo(".rw-hero .rw-words", { opacity: 1, y: 0 }, { opacity: 0, y: () => -view * 0.1, duration: 0.5, immediateRender: false }, 0.4));
      act(1, 0.8, (t) => t
        .fromTo(".rw-letter", { xPercent: 46, yPercent: 60, rotation: 13, scale: 0.72, opacity: 0 }, { xPercent: 0, yPercent: 0, rotation: () => (wide ? -2 : 0), scale: 1, opacity: 1, duration: 0.4, ease: "power2.out" }, 0.04)
        .fromTo(".rw-letter [data-in]", rise, { ...set, duration: 0.12, stagger: 0.08 }, 0.34)
        .to(".rw-letter", { opacity: 0, yPercent: -12, duration: 0.09 }, 0.91));
      act(2, 0.86, (t) => t
        .fromTo(".rw-person.is-bride", { opacity: 0, yPercent: -14 }, { opacity: 1, yPercent: 0, duration: 0.1, ease: "power1.out" }, 0)
        .to(".rw-person.is-bride", { opacity: () => (wide ? 1 : 0), duration: 0.06 }, 0.27)
        .fromTo(".rw-person.is-groom", { opacity: 0, yPercent: -14 }, { opacity: 1, yPercent: 0, duration: 0.1, ease: "power1.out" }, 0.36)
        .to(".rw-person", { opacity: 0, duration: 0.06 }, 0.66)
        .fromTo(".rw-rails .a", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.32 }, 0.04)
        .fromTo(".rw-rails .b", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.32 }, 0.36)
        .fromTo(".rw-rails .c", { opacity: 0 }, { opacity: 1, duration: 0.12 }, 0.7)
        .fromTo(".rw-union", { opacity: 0, y: 16 }, { ...set, duration: 0.1 }, 0.74)
        .to(".rw-union, .rw-rails", { opacity: 0, duration: 0.05 }, 0.95));
      act(3, 0.6, (t) => t.fromTo(".rw-time [data-in]", rise, { ...set, duration: 0.14, stagger: 0.06 }, 0).to(".rw-time .rw-stage > *", { opacity: 0, duration: 0.07 }, 0.93));
      act(5, 0.75, (t) => t.fromTo(".rw-venue .rw-words", { opacity: 0 }, { opacity: 1, duration: 0.12 }, 0.3).fromTo(".rw-venue [data-in]", rise, { ...set, duration: 0.12, stagger: 0.07 }, 0.36).fromTo(".rw-sign", { opacity: 0, rotation: -7 }, { opacity: 1, rotation: 0, duration: 0.16, ease: "back.out(2)" }, 0.62).to(".rw-venue .rw-stage > *", { opacity: 0, duration: 0.06 }, 0.94));
      act(7, 1, (t) => t.fromTo(".rw-end [data-in]", rise, { ...set, duration: 0.2, stagger: 0.14 }, 0.08));
      ScrollTrigger.create({ trigger: root, start: "top top", end: "bottom bottom", onUpdate: () => (dirty = true), onRefresh: measure });
    });
    refresh(); now = -1;
    void document.fonts?.ready.then(() => { if (!dead) refresh(); });
  }
  const refresh = () => { if (dead) return; measure(); if (opened) ScrollTrigger.refresh(); };

  let width = innerWidth, later = 0;
  const onResize = () => { if (innerWidth === width && matchMedia("(pointer: coarse)").matches) return; width = innerWidth; clearTimeout(later); later = window.setTimeout(refresh, 120); };
  addEventListener("resize", onResize); off.push(() => removeEventListener("resize", onResize));
  const grow = new ResizeObserver(() => { if (opened) measure(); });
  sections.forEach((s) => grow.observe(s)); off.push(() => grow.disconnect());
  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); dirty = true; raf = requestAnimationFrame(frame); } };
  document.addEventListener("visibilitychange", vis); off.push(() => document.removeEventListener("visibilitychange", vis));

  measure();
  if (g) {
    g.want(FIRST, []);
    const t0 = performance.now(), check = window.setInterval(() => {
      if (!FIRST.every((n) => g!.has(n)) && performance.now() - t0 < 25_000) return;
      clearInterval(check); if (dead) return;
      dirty = true; on.ready(); plan(0);
    }, 80);
    off.push(() => clearInterval(check));
  } else on.ready();
  raf = requestAnimationFrame(frame);
  if (import.meta.env.DEV) (window as unknown as { __rw: unknown }).__rw = { film, insert, hurry: (k: number) => show?.timeScale(k), at: (s: number) => show?.pause(s), info: () => ({ y, now, tops, sizes, scale, slow }) };

  return {
    scenes, refresh,
    destroy() { dead = true; cancelAnimationFrame(raf); clearTimeout(later); off.forEach((f) => f()); gsap.killTweensOf([film, ticket]); ctx.revert(); g?.destroy(); },
  };
}
