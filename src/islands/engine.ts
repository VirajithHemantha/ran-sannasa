import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CLOUDS, createPainter, rectOf, SHEET, SRC, type Painter, type Piece, type Put, type RGB } from "./gl";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export interface World { scenes(): void; refresh(): void; begin(): void; lantern(): void; destroy(): void }
interface Events { ready(): void; parting(): void; opened(): void }

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A repeatable scatter, so the clouds are the same on every visit. */
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

/** The road in the painting, as the camera walks it: focus x, y in source pixels, and the picture width in view. */
export const STOPS = [
  { x: 230, y: 1010, w: 560 }, { x: 262, y: 590, w: 560 }, { x: 520, y: 352, w: 500 }, { x: 770, y: 800, w: 540 }, { x: 770, y: 205, w: 560 },
];

type Drift = "through" | "left" | "right" | "up" | "down";
/** How the clouds pass between one chapter and the next. */
const DRIFTS: Drift[] = ["through", "left", "up", "through", "right", "down", "up"];
const LIT: RGB[] = [[1, 0.95, 0.9], [1, 0.93, 0.92], [0.99, 0.94, 0.95], [1, 0.94, 0.92], [1, 0.94, 0.91], [0.98, 0.92, 0.95], [1, 0.87, 0.78]];
const DIM: RGB[] = [[0.72, 0.72, 0.88], [0.8, 0.7, 0.84], [0.74, 0.7, 0.88], [0.78, 0.7, 0.85], [0.72, 0.7, 0.88], [0.68, 0.62, 0.86], [0.78, 0.54, 0.66]];

const NEEDS: Piece[][] = [
  ["sky-dawn", "isl-hero", "couple", "branch", "bloom-l", "bloom-r", "dove-a", "dove-b", "far-a", "far-b"],
  ["garden", "bloom-l", "dove-a", "dove-b"],
  ["sky-rose", "isl-bride", "isl-groom", "bride", "groom", "bridge", "far-a", "far-b", "branch"],
  ["sky-rose", "isl-clock", "far-a", "far-b", "bloom-l", "bloom-r", "dove-a", "dove-b"],
  ["journey", "bloom-r"],
  ["sky-noon", "isl-hotel", "far-a", "far-b", "branch", "dove-a", "dove-b", "bloom-r"],
  ["sky-dusk", "isl-fountain", "lantern", "far-a", "far-b", "bloom-l"],
  ["sky-dawn", "isl-stage", "backs", "far-a", "far-b", "dove-a", "dove-b", "branch"],
];
const FIRST: Piece[] = ["clouds", "sky-dawn", "isl-palace", "branch", "far-a", "far-b", "dove-a", "dove-b"];

export function createWorld(root: HTMLElement, on: Events): World {
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const $$ = (s: string) => gsap.utils.toArray<HTMLElement>(root.querySelectorAll(s));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) root.dataset.calm = "";
  const ctx = gsap.context(() => {}, root);
  const canvas = $<HTMLCanvasElement>(".fi-sky");
  const off: (() => void)[] = [];
  let dead = false, opened = false, begun = false, raf = 0;

  let g: Painter | null = null;
  let dirty = true;
  try { g = createPainter(canvas, () => (dirty = true)); } catch (e) { console.error("No WebGL", e); }
  if (!g) root.dataset.flat = ""; // the paintings themselves stand behind the words

  /* ---------- the camera ---------- */
  let W = 1, H = 1, wide = false;
  const cam = { x: 0, y: 0, z: 0, fx: 0.5, fy: 0.45 };
  const aim = (x: number, y: number, z: number, fx = 0.5, fy = 0.45) => Object.assign(cam, { x, y, z, fx, fy });
  let haze: { c: RGB; k: number } = { c: [1, 1, 1], k: 0 };

  /** Paints a box at a depth: 0 is the sky, 1 the island, above 1 is nearer than the island. */
  const box = (n: Piece, x: number, y: number, w: number, h: number, d: number, o?: Put) => {
    // the nearest branches grow in from the edges of the screen, so they may only move outward
    const edge = d > 1.45, s = Math.exp((edge ? Math.max(0, cam.z) : cam.z) * d), cx = W * cam.fx, cy = H * cam.fy;
    const out = (v: number, low: boolean) => (edge ? (low ? Math.min(0, v) : Math.max(0, v)) : v);
    g!.quad(n, cx + (x - cx) * s + out(-cam.x * d * W, x < W * 0.3), cy + (y - cy) * s + out(-cam.y * d * H, y < H * 0.2), w * s, h * s, haze.k ? { haze: haze.c, hazeAmt: haze.k, ...o } : o);
  };
  /** Paints a piece where it stood in its painting, the painting being laid at x, y at scale k. */
  const piece = (n: Piece, k: number, x: number, y: number, d: number, o?: Put) => {
    const r = rectOf(n);
    box(n, x + r[0] * k, y + r[1] * k, r[2] * k, r[3] * k, d, o);
  };
  const sized = (n: Piece, cx: number, cy: number, w: number, d: number, o?: Put) => {
    const r = rectOf(n), h = (w * r[3]) / r[2];
    box(n, cx - w / 2, cy - h / 2, w, h, d, o);
  };
  const cloud = (i: number, cx: number, cy: number, w: number, d: number, o: Put = {}) => {
    const c = CLOUDS[i % CLOUDS.length], h = (w * c[3]) / c[2];
    box("clouds", cx - w / 2, cy - h / 2, w, h, d, { uv: [c[0] / SHEET.w, c[1] / SHEET.h, c[2] / SHEET.w, c[3] / SHEET.h], ...o });
  };
  /** The sky always covers the screen; `pan` runs from its top (0) to its bottom (1). */
  const sky = (n: Piece, pan: number, o?: Put) => {
    const k = Math.max(W / SRC.w, H / SRC.h) * 1.08, w = SRC.w * k, h = SRC.h * k;
    g!.quad(n, (W - w) / 2 - clamp(cam.x, -0.5, 0.5) * 0.07 * W, -(h - H) * clamp(pan), w, h, o);
  };
  const bob = (seed: number, a = 1) => (calm ? 0 : Math.sin(g!.t * 0.5 + seed) * a);

  /** A dove: the body glides and the wings beat, a few strokes and then a rest. */
  const dove = (n: Piece, cx: number, cy: number, w: number, seed: number, d: number, o: Put = {}) => {
    const r = rectOf(n), h = (w * r[3]) / r[2], line = n === "dove-a" ? 0.62 : 0.6;
    const beat = g!.t * 0.9 + seed, rest = step(0.1, 0.5, Math.sin(beat * 0.7));
    const s = calm ? 1 : mix(0.74 + 0.1 * Math.sin(beat), 0.2 + 0.8 * Math.cos(beat * 8), rest);
    const x = cx - w / 2, y = cy - h / 2 + (calm ? 0 : Math.sin(beat * 8 + 1.2) * h * 0.035 * rest);
    const top = line * h * Math.max(Math.abs(s), 0.07);
    if (s < 0) box(n, x, y + line * h, w, top, d, { ...o, uv: [0, line, 1, -line] });
    box(n, x, y + line * h, w, h * (1 - line), d, { ...o, uv: [0, line, 1, 1 - line] });
    if (s >= 0) box(n, x, y + line * h - top, w, top + 0.5, d, { ...o, uv: [0, 0, 1, line] });
  };
  /** Doves cross the sky on a long, slow loop. */
  const flock = (y: number, size: number, d: number, seed: number, o?: Put) => {
    const u = calm ? 0.42 : ((g!.t * 0.021 + seed) % 1);
    const x = W * mix(1.15, -0.2, u);
    dove("dove-a", x, H * (y - 0.07 * Math.sin(u * 5)), size, seed * 9, d, o);
    dove("dove-b", x + size * 1.5, H * (y + 0.05 - 0.05 * Math.sin(u * 5 + 0.6)), size * 0.86, seed * 9 + 2.2, d * 0.9, o);
  };
  const sway: RGB = calm ? [0, 0, 0] : [0.007, 0, 0];
  const branch = (w: number, d: number, o: Put = {}) => { const r = rectOf("branch"); box("branch", -w * 0.03, -w * 0.03, w, (w * r[3]) / r[2], d, { sway, ...o }); };
  const bloomL = (w: number, d: number, o: Put = {}) => { const r = rectOf("bloom-l"), h = (w * r[3]) / r[2]; box("bloom-l", -w * 0.06, H - h * 0.93, w, h, d, { sway: calm ? undefined : [0.008, 0, 1], ...o }); };
  const bloomR = (w: number, d: number, o: Put = {}) => { const r = rectOf("bloom-r"), h = (w * r[3]) / r[2]; box("bloom-r", W - w * 0.94, H - h * 0.93, w, h, d, { sway: calm ? undefined : [0.008, 1, 1], ...o }); };
  /** A bank of clouds drifting under an island. */
  const bank = (y: number, d: number, seed: number, alpha = 1, o: Put = {}) => {
    const size = wide ? Math.max(W * 0.55, H * 0.9) : W * 1.25;
    for (let i = 0; i < 3; i++) {
      const u = (rnd(seed + i) + i / 3 + (calm ? 0 : g!.t * 0.003 * (1 + rnd(seed + i * 3)))) % 1;
      cloud(i * 2 + Math.floor(seed) % 2, mix(-0.45, 1.45, u) * W, H * (y + 0.035 * (rnd(seed + i + 5) - 0.5)), size * (0.8 + 0.45 * rnd(seed + i + 9)), d, { alpha: alpha * step(0, 0.12, u) * step(1, 0.88, u), flip: i % 2 > 0, ...o });
    }
  };

  /* ---------- 01 the clouds under the finger ---------- */
  const film = { part: 0, fly: 0, hero: 0, dolly: 0 };
  const cover = Array.from({ length: 13 }, (_, i) => ({
    i: [0, 1, 2, 3, 0, 4, 1, 5, 2, 0, 3, 1, 4][i],
    x: [0.2, 0.86, 0.3, 0.8, 0.52, 0.08, 0.95, 0.42, 0.72, 0.2, 0.88, 0.46, 0.7][i],
    y: [0.2, 0.3, 0.44, 0.56, 0.7, 0.6, 0.74, 0.86, 0.95, 0.8, 0.12, 1.02, 0.44][i],
    w: [1.25, 1.1, 1.0, 1.15, 1.5, 0.9, 1.2, 1.1, 1.4, 1.35, 0.9, 1.5, 0.8][i],
    dx: 0, dy: 0, vx: 0, vy: 0, flip: i % 3 === 1, d: 1.2 + (i % 4) * 0.22,
  }));
  const push = (x: number, y: number, mx: number, my: number) => {
    for (const c of cover) {
      const px = (c.x + c.dx) * W, py = (c.y + c.dy) * H, r = coverSize(c.w) * 0.52;
      const k = Math.exp(-((x - px) ** 2 + ((y - py) * 1.3) ** 2) / (r * r));
      c.vx += ((mx / W) * 0.26 + Math.sign(px - x || 1) * Math.abs(mx + my) * 0.00016) * k * c.d;
      c.vy += ((my / H) * 0.2) * k * c.d;
    }
  };
  const coverSize = (w: number) => w * (wide ? Math.max(W * 0.62, H * 0.95) : W * 1.12);

  const palace = () => {
    aim(0, 0, film.dolly * 0.16 + film.fly * 0.75, 0.55, 0.42);
    const lift = calm ? 0 : bob(0, H * 0.006);
    sky("sky-dawn", wide ? 0.2 : 0.35);
    sized("far-a", W * (wide ? 0.2 : 0.12), H * 0.42 + bob(1, 4), W * (wide ? 0.08 : 0.17), 0.3, { fall: 0.03 });
    sized("far-b", W * (wide ? 0.3 : 0.13), H * 0.58 + bob(2, 5), W * (wide ? 0.09 : 0.2), 0.42, { fall: 0.03 });
    bank(wide ? 0.72 : 0.66, 0.6, 3, 0.9);
    const k = wide ? (H * 0.86) / 860 : W / 830;
    const r = rectOf("isl-palace");
    piece("isl-palace", k, W * (wide ? 0.52 : 0.5) - (r[0] + r[2] * 0.52) * k, H * (wide ? 0.47 : 0.45) - (r[1] + r[3] * 0.45) * k + lift, 1, { fall: 0.09, lamps: 1, relief: [0, 0] });
    bank(wide ? 0.97 : 0.76, 1.15, 7, 1);
    bank(wide ? 1.06 : 0.9, 1.3, 12, 1);
    flock(wide ? 0.2 : 0.17, wide ? W * 0.045 : W * 0.13, 0.7, 0.31);
    branch(wide ? H * 0.75 : W * 0.86, 1.9, { alpha: 1 - film.fly });
    for (const c of cover) {
      if (!calm) { c.dx += c.vx; c.dy += c.vy; c.vx *= 0.93; c.vy *= 0.93; }
      const e = film.part, side = c.x + c.dx < 0.5 ? -1 : 1, far = e * e * (3 - 2 * e) * (1.25 + 0.25 * c.d);
      const x = c.x + c.dx + side * far + bob(c.x * 9, 0.008), y = c.y + c.dy + (c.y > 0.55 ? 0.3 : -0.16) * far;
      cloud(c.i, x * W, y * H, coverSize(c.w) * (1 + e * 0.35), c.d, { alpha: 1 - step(0.6, 1, e), flip: c.flip });
    }
  };

  /* ---------- 02 the island of love ---------- */
  const hero = (p: number) => {
    const a = 1 - film.hero;
    // its painting ends at the right edge of the screen, so the camera turns about that edge
    aim(-p * 0.04, p * 0.12, p * 0.5 - a * 0.22, 1, 0.55);
    sky("sky-dawn", wide ? 0.1 + p * 0.2 : 0.1 + p * 0.3);
    const k = wide ? (H * 0.98) / 1180 : (W * 1.06) / SRC.w;
    const x = wide ? W - 939 * k : -W * 0.03, y = (wide ? H * 0.01 - 170 * k : Math.max(H * 0.425, 316) - 196 * k) + bob(0, H * 0.005) + a * H * 0.1;
    sized("far-a", W * (wide ? 0.4 : 0.1), H * (wide ? 0.62 : 0.52) + bob(1, 4), W * (wide ? 0.07 : 0.16), 0.3, { fall: 0.03 });
    sized("far-b", W * (wide ? 0.09 : 0.92), H * (wide ? 0.78 : 0.385) + bob(2, 4), W * (wide ? 0.09 : 0.13), 0.24, { fall: 0.03 });
    bank(0.78, 0.55, 21, 0.95);
    piece("isl-hero", k, x, y, 1, { fall: 0.055, lamps: 1 });
    piece("couple", k, x, y, 1.05);
    bank(wide ? 1.0 : 0.94, 1.25, 25, 1);
    flock(wide ? 0.16 : 0.395, wide ? W * 0.04 : W * 0.11, 0.7, 0.12);
    branch(wide ? H * 0.62 : W * 0.62, 1.8);
    bloomL(wide ? H * 0.34 : W * 0.44, 1.9);
    if (!wide) bloomR(W * 0.4, 1.7);
  };

  /* ---------- 03 the garden of wishes ---------- */
  const garden = (p: number) => {
    aim(0, 0, 0);
    const k = Math.max((W * 1.05) / SRC.w, (H * 1.1) / SRC.h), w = SRC.w * k, h = SRC.h * k;
    const u = step(0, 1, p);
    const x = -(w - W) * mix(0.86, 0.3, u), y = -(h - H) * (wide ? mix(0.02, 0.36, u) : mix(0.05, 0.75, u));
    g!.quad("garden", x, y, w, h, { relief: calm ? [0, 0] : [(0.5 - p) * 0.03, (0.5 - p) * 0.014], fall: 0.01, lamps: 1.2 });
    aim(p * 0.3 - 0.1, (p - 0.5) * 0.2, 0);
    bloomL(wide ? H * 0.42 : W * 0.5, 1.6);
  };

  /* ---------- 04 two worlds ---------- */
  const pair = (p: number) => {
    // the camera calls on the bride, crosses to the groom, then draws back as their islands meet
    const go = step(0.26, 0.44, p), back = step(0.52, 0.68, p), meet = step(0.44, 0.7, p), form = step(0.67, 0.82, p);
    aim(0, 0, 0);
    sky("sky-rose", (wide ? 0.12 : 0.16) + p * 0.14, undefined);
    const rb = rectOf("isl-bride"), rg = rectOf("isl-groom"), br = rectOf("bridge"), a = rectOf("bride"), b = rectOf("groom");
    const bw = wide ? Math.min(W * 0.33, H * 0.66) : W * 0.6, gw = bw * 0.9, bh = (bw * rb[3]) / rb[2], gh = (gw * rg[3]) / rg[2];
    const span = wide ? bw * 0.4 : -W * 0.02, gone = (1 - meet) * W * (wide ? 0.16 : 0.42);
    const mid = W * 0.5 + (bw - gw) / 2, ground = H * (wide ? 0.55 : 0.52);
    const bx = mid - span / 2 - bw - gone + (wide ? 0 : bw * 0.03), gx = mid + span / 2 + gone;
    const by = ground - bh * 0.565 + bob(3, H * 0.006), gy = ground - gh * 0.545 + bob(4.4, H * 0.006) + (wide ? 0 : H * 0.05);
    const z = mix(wide ? 1.42 : 1.62, 1, back);
    const near = mix(bx + bw * 0.47, gx + gw * 0.52, go), fx = mix(wide ? near + (go - 0.5) * W * 0.24 : near, W * 0.5, back);
    const fy = mix(ground - bh * 0.1 + go * (wide ? 0 : H * 0.05), H * 0.5, back), hy = H * mix(wide ? 0.44 : 0.4, 0.5, back);
    const at = (n: Piece, x: number, y: number, w: number, h: number, o?: Put) => box(n, (x - fx) * z + W * 0.5, (y - fy) * z + hy, w * z, h * z, 1, o);
    const slide = (fx / W - 0.5) * W * 0.3;
    sized("far-a", W * 0.86 - slide, H * (wide ? 0.24 : 0.3) + bob(1, 4), W * (wide ? 0.07 : 0.15), 0.3, { fall: 0.03 });
    sized("far-b", W * 0.24 - slide * 1.3, H * (wide ? 0.82 : 0.8) + bob(2, 4), W * (wide ? 0.08 : 0.17), 0.35, { fall: 0.03 });
    bank(0.62, 0.5, 31, 0.85);
    at("isl-groom", gx, gy, gw, gh, { fall: 0.08, lamps: 1 });
    at("isl-bride", bx, by, bw, bh, { fall: 0.08, lamps: 1 });
    if (form > 0) {
      const l = bx + bw * (wide ? 0.8 : 0.66), e = gx + gw * (wide ? 0.26 : 0.43), w = e - l, h = (w * br[3]) / br[2];
      at("bridge", l, ground - h * 0.66 + (wide ? bh * 0.03 : H * 0.034), w, h, { wipe: form, mul: [1.12, 0.96, 0.72], rot: wide ? 0 : 0.2, lamps: 0.8 });
    }
    const tall = bh * 0.4;
    at("bride", bx + bw * (wide ? 0.26 : 0.24), ground + bh * 0.07 - tall * 0.94, (tall * 0.94 * a[2]) / a[3], tall * 0.94, { flip: true });
    const him = tall * 0.88; // he stands under the garland, not in it
    at("groom", gx + gw * 0.505, gy + gh * 0.59 - him, (him * b[2]) / b[3], him, { flip: true });
    bank(wide ? 0.98 : 0.8, 1.2, 36, 1);
    bank(wide ? 1.06 : 0.95, 1.3, 40, 1);
    branch(wide ? H * 0.5 : W * 0.5, 1.8);
  };

  /* ---------- 05 the island of time ---------- */
  const orbs = $$(".fi-orb");
  const clock = (p: number, shown: number, gone: number) => {
    aim((0.5 - p) * 0.05, (p - 0.5) * 0.08, (p - 0.5) * 0.12, wide ? 0.3 : 0.5, 0.4);
    const pan = wide ? 0.12 + p * 0.12 : 0.2 + p * 0.25;
    sky("sky-rose", pan);
    sized("far-a", W * (wide ? 0.53 : 0.88), H * (wide ? 0.8 : 0.36) + bob(1, 4), W * (wide ? 0.08 : 0.16), 0.3, { fall: 0.03 });
    sized("far-b", W * (wide ? 0.93 : 0.08), H * (wide ? 0.4 : 0.44) + bob(2, 4), W * (wide ? 0.09 : 0.15), 0.35, { fall: 0.03 });
    bank(0.74, 0.5, 41, 0.9);
    const k = wide ? (H * 0.98) / 1370 : Math.min(W / 975, (H * 0.58) / 1290), r = rectOf("isl-clock");
    const cx = wide ? W * 0.29 : W * 0.5;
    piece("isl-clock", k, cx - (r[0] + r[2] / 2) * k, (wide ? H * 0.02 : H * 0.18) - r[1] * k + bob(0, H * 0.005), 1, { fall: 0.07, lamps: 1.2 });
    bank(wide ? 1.0 : 0.77, 1.15, 45, 1);
    bank(wide ? 1.1 : 0.95, 1.3, 49, 1);
    flock(0.14, wide ? W * 0.036 : W * 0.1, 0.7, 0.66);
    if (wide) bloomL(H * 0.34, 1.8);
    orbs.forEach((el, i) => {
      const d = wide ? Math.min(W * 0.118, H * 0.25) : Math.min(W * 0.226, H * 0.13);
      const x = wide ? W * (0.575 + i * 0.118) : W * (0.13 + i * 0.2467);
      const rise = 1 - gsap.parseEase("back.out(1.3)")(clamp((shown - i * 0.12) / 0.55));
      const y = H * (wide ? [0.5, 0.6, 0.46, 0.57][i] : [0.755, 0.835, 0.74, 0.82][i]) + bob(i * 1.7, H * 0.009) + rise * H * 0.35;
      const s = clamp((shown - i * 0.12) / 0.3) * (1 - gone);
      g!.glass("sky-rose", x, y, d, [0.5 + (x / W - 0.5) * 0.5, wide ? 0.27 : 0.42], s, i * 2);
      el.style.transform = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
      el.style.width = el.style.height = `${d}px`;
      el.style.opacity = String(s);
    });
  };

  /* ---------- 06 the journey ---------- */
  const labels = $$(".fi-stop");
  const road = (p: number) => {
    const n = STOPS.length, u = clamp((p - 0.04) / 0.92) * n - 0.5; // stop i is reached at u = i
    const i = clamp(Math.floor(u), 0, n - 2), t = step(0.22, 0.78, clamp(u - i));
    const a = STOPS[i], b = STOPS[i + 1];
    // between two islands the camera draws back a little, so the road joining them stays in view
    const back = Math.sin(t * Math.PI) * 0.2 + (u < 0 ? -u * 0.3 : 0) + (u > n - 1 ? (u - n + 1) * 0.12 : 0);
    const view = (wide ? 1.5 : 1) * mix(a.w, b.w, t) * (1 + back);
    const k = Math.max(W / Math.min(view, 925), W / SRC.w * 1.02, (H * 1.02) / SRC.h);
    const w = SRC.w * k, h = SRC.h * k, fx = W * 0.5, fy = H * (wide ? 0.42 : 0.37);
    const x = clamp(fx - mix(a.x, b.x, t) * k, W - w, 0), y = clamp(fy - mix(a.y, b.y, t) * k, H - h, 0);
    aim(0, 0, 0);
    const lean = calm ? 0 : clamp(u - i, 0, 1) - 0.5;
    g!.quad("journey", x, y, w, h, { relief: [lean * 0.014, lean * 0.01], fall: 0.03, lamps: 1.3 });
    // clouds that belong to the world lie over each island until the camera arrives
    STOPS.forEach((s, j) => {
      const near = calm ? 1 : step(j - 0.62, j - 0.12, u);
      if (near >= 1) return;
      const sx = x + s.x * k, sy = y + s.y * k, c = Math.min(W, H) * 0.62;
      cloud(j, sx - c * (0.12 + near * 0.75), sy + c * 0.02, c * 1.1, 0, { alpha: 1 - step(0.5, 1, near), flip: true });
      cloud(j + 1, sx + c * (0.16 + near * 0.8), sy - c * 0.1, c, 0, { alpha: 1 - step(0.5, 1, near) });
      cloud(j + 2, sx + c * near * 0.5, sy + c * (0.2 + near * 0.35), c * 1.2, 0, { alpha: 1 - step(0.5, 1, near) });
    });
    labels.forEach((el, j) => {
      const v = calm ? (Math.round(clamp(u, 0, n - 1)) === j ? 1 : 0) : step(j - 0.36, j - 0.1, u) * (j === n - 1 ? 1 : step(j + 0.42, j + 0.2, u));
      el.style.opacity = String(v);
      el.style.setProperty("--v", String(v));
    });
    const bed = wide ? 0.87 : 0.84;
    bank(bed, 0, 52, 1); bank(bed + 0.06, 0, 58, 1); bank(bed + 0.14, 0, 63, 1);
  };

  /* ---------- 07 the destination ---------- */
  const hotel = (p: number) => {
    const open = calm ? 1 : step(0.0, 0.42, p);
    aim((1 - p) * 0.02, 0, mix(-0.14, 0.05, step(0, 1, p)), 0, 0.55); // this one ends at the left edge
    sky("sky-noon", wide ? 0.06 + p * 0.1 : 0.05 + p * 0.2);
    sized("far-a", W * (wide ? 0.66 : 0.92), H * (wide ? 0.72 : 0.66) + bob(1, 4), W * (wide ? 0.08 : 0.17), 0.4, { fall: 0.03 });
    sized("far-b", W * (wide ? 0.92 : 0.06), H * (wide ? 0.6 : 0.33) + bob(2, 4), W * (wide ? 0.07 : 0.13), 0.3, { fall: 0.03 });
    bank(0.76, 0.5, 71, 0.95);
    const k = wide ? (H * 0.92) / 1050 : (W * 1.04) / SRC.w;
    const y = (wide ? H * 0.06 : H * 0.385) - 375 * k + bob(0, H * 0.004);
    piece("isl-hotel", k, -8 * k, y, 1, { fall: 0.05, lamps: 1 });
    bank(wide ? 1.0 : 0.9, 1.2, 75, 1);
    bank(wide ? 1.08 : 1.0, 1.35, 79, 1);
    flock(wide ? 0.3 : 0.36, wide ? W * 0.038 : W * 0.1, 0.7, 0.4);
    branch(wide ? H * 0.4 : W * 0.5, 1.7);
    if (open < 1) for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1, e = open * (1.1 + rnd(i) * 0.5);
      cloud(i, W * (0.5 + side * (0.06 + 0.3 * rnd(i + 3)) + side * e), H * (0.36 + 0.42 * rnd(i + 8)) + e * H * 0.08, coverSize(0.85 + 0.4 * rnd(i + 2)), 1.3, { alpha: 1 - step(0.7, 1, open), flip: i % 3 === 0 });
    }
  };

  /* ---------- 08 the wishing fountain ---------- */
  const wish = { v: 0 }, wishing = { on: false };
  const fountain = (p: number) => {
    aim(0, (p - 0.3) * 0.08, p * 0.05, wide ? 0.28 : 0.5, 0.4);
    const pan = wide ? 0.1 : 0.12 + p * 0.1;
    sky("sky-dusk", pan);
    sized("far-a", W * (wide ? 0.56 : 0.9), H * (wide ? 0.28 : 0.3) + bob(1, 4), W * (wide ? 0.07 : 0.15), 0.3, { fall: 0.03 });
    sized("far-b", W * (wide ? 0.94 : 0.07), H * (wide ? 0.75 : 0.22) + bob(2, 4), W * (wide ? 0.08 : 0.14), 0.3, { fall: 0.03 });
    for (let i = 0; i < 6; i++) { // other people's wishes, already on their way
      const u = (rnd(i + 60) + (calm ? 0 : g!.t * (0.006 + 0.004 * rnd(i)))) % 1;
      sized("lantern", W * (0.08 + 0.84 * rnd(i + 70)) + bob(i, 8), H * mix(0.7, -0.08, u), Math.min(W, H) * (0.03 + 0.035 * rnd(i + 80)), 0.4, { alpha: step(0, 0.2, u), lamps: 1.6 });
    }
    bank(0.76, 0.5, 81, 0.9);
    const k = wide ? (H * 0.94) / 1330 : Math.min((W * 1.03) / SRC.w, (H * 0.74) / 1300), r = rectOf("isl-fountain");
    const x = wide ? W * 0.27 - (r[0] + r[2] / 2) * k : -4 * k + (W - SRC.w * k) / 2, y = (wide ? H * 0.03 : H * 0.17) - r[1] * k + bob(0, H * 0.005);
    piece("isl-fountain", k, x, y, 1, { fall: 0.045, lamps: 1.2 });
    const hx = x + 466 * k, hy = y + 432 * k + bob(2, H * 0.006);
    const beat = 1 + (calm ? 0 : 0.025 * Math.sin(g!.t * 1.4));
    const s = Math.exp(cam.z), cx = W * cam.fx, cy = H * cam.fy;
    g!.glass("sky-dusk", cx + (hx - cx) * s, cy + (hy - cy) * s - cam.y * H, 214 * k * s * beat, [0.52, 0.32], 1, 0, true);
    if (wishing.on) {
      const v = wish.v, lx = hx + Math.sin(v * 7) * W * 0.05 * v, ly = mix(y + 760 * k, -H * 0.2, v);
      const lw = Math.min(W, H) * (0.2 - 0.09 * v) * step(0, 0.1, v);
      if (v < 1) sized("lantern", lx, ly, lw, 0, { lamps: 2.4, mul: [1.12, 1.02, 0.88], alpha: step(0, 0.06, v), rot: Math.sin(v * 11) * 0.06 });
    }
    bank(wide ? 1.0 : 0.94, 1.2, 85, 1);
    if (!wide) bloomL(W * 0.36, 1.7);
  };

  /* ---------- 09 forever ---------- */
  const forever = (p: number) => {
    const e = step(0, 1, p);
    aim(0, 0, mix(0.22, 0, e), 0.5, 0.62);
    const warm: RGB = [1.0, 0.8, 0.76];
    // the sun of the painting stands left of centre: slide the sky so the couple face it
    const k = Math.max(wide ? (W / SRC.w) * 1.75 : W / 374, (H / SRC.h) * 1.3), sx = 187 * k, sy = 524 * k;
    g!.quad("sky-dawn", clamp(W * 0.5 - sx, W - SRC.w * k, 0), clamp(H * (wide ? 0.46 : 0.5) - sy, H - SRC.h * k, 0), SRC.w * k, SRC.h * k, { mul: warm });
    const tint: Put = { mul: [0.78, 0.55, 0.58], haze: [1, 0.6, 0.42], hazeAmt: 0.16 };
    sized("far-a", W * (wide ? 0.14 : 0.1), H * 0.44 + bob(1, 4), W * (wide ? 0.09 : 0.2), 0.3, { ...tint, fall: 0.03 });
    sized("far-b", W * (wide ? 0.87 : 0.9), H * 0.5 + bob(2, 4), W * (wide ? 0.11 : 0.23), 0.4, { ...tint, fall: 0.03 });
    const gold: Put = { mul: [1.02, 0.78, 0.72] };
    bank(0.68, 0.5, 91, 0.9, gold);
    flock(wide ? 0.3 : 0.4, wide ? W * 0.03 : W * 0.085, 0.4, 0.55, { mul: [1, 0.86, 0.78] });
    const r = rectOf("isl-stage"), w = wide ? Math.min(W * 0.62, H * 1.05) : W * 1.12, h = (w * r[3]) / r[2];
    const x = W / 2 - w / 2, y = H * (wide ? 0.55 : 0.62) + bob(0, H * 0.004);
    const ch = w * 0.345, c = rectOf("backs"), cw = (ch * c[2]) / c[3];
    // light spilling round them from the sun they are looking at
    box("isl-stage", x, y, w, h, 1, { fall: 0.12, lamps: 1.4, mul: [0.8, 0.58, 0.6], haze: [1, 0.55, 0.36], hazeAmt: 0.07 });
    // painted in daylight: the evening warms them, but the dress stays bright
    box("backs", W / 2 - cw * 0.5, y + h * 0.25 - ch, cw, ch, 1.02, { mul: [1, 0.86, 0.82], haze: [1, 0.6, 0.42], hazeAmt: 0.06 });
    bank(wide ? 0.93 : 0.89, 1.2, 95, 1, gold);
    bank(wide ? 1.0 : 0.96, 1.35, 99, 1, gold);
    branch(wide ? H * 0.5 : W * 0.5, 1.8, { mul: [0.7, 0.5, 0.52] });
  };

  /* ---------- clouds between the chapters ---------- */
  const transit = (q: number, kind: Drift, front: boolean) => {
    for (let i = front ? 0 : 9; i < (front ? 9 : 17); i++) {
      const lag = rnd(i + 5) * 0.34, t = clamp((q - lag * 0.75) / (1 - 0.34 * 0.75)), a = step(0, 0.16, t) * step(1, 0.8, t);
      if (a <= 0) continue;
      const u = rnd(i + 21), size = coverSize(1.15 + rnd(i + 40) * 0.8), o = { alpha: a, flip: i % 2 > 0 };
      if (kind === "through") {
        const th = i * 2.4, r = mix(0.1 + u * 0.42, 1.15, t * t);
        cloud(i, W * 0.5 + Math.cos(th) * r * W * 0.9, H * 0.52 + Math.sin(th) * r * H * 0.85, size * (0.45 + 1.5 * t * t), 0, o);
      } else {
        const s = mix(1.75, -0.75, t), v = mix(-0.75, 1.75, t);
        const x = kind === "left" ? s : kind === "right" ? v : u * 1.2 - 0.1, y = kind === "up" ? s : kind === "down" ? v : u * 1.15 - 0.05;
        cloud(i, x * W, y * H, size * 1.15, 0, o);
      }
    }
  };
  const veil = (q: number, i: number) => {
    const c = step(0.12, 0.42, q) * step(0.92, 0.6, q), k = DRIFTS[i], far = calm ? 0 : q * 1.6;
    if (!calm) transit(q, k, false);
    g!.mist(c * 1.08, k === "left" ? far : k === "right" ? -far : 0, k === "up" ? far : k === "down" ? -far : 0, LIT[i], DIM[i]);
    if (!calm) transit(q, k, true);
  };

  /* ---------- the scroll ---------- */
  const sections = $$("[data-chapter]");
  let tops: number[] = [], sizes: number[] = [], lines: (gsap.core.Timeline | null)[] = [];
  let y = 0, view = 1;
  const measure = () => {
    if (g) { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; wide = W > H * 0.95; g.resize(scale); }
    root.dataset.shape = wide ? "wide" : "tall";
    view = innerHeight;
    tops = sections.map((s) => s.offsetTop); sizes = sections.map((s) => s.offsetHeight);
    dirty = true;
  };
  const paintScene = (i: number, p: number, late: number) => {
    if (i === 0) hero(p); else if (i === 1) garden(p); else if (i === 2) pair(p); else if (i === 3) clock(p, late, step(0.02, 0.28, (y - tops[4] + view) / view));
    else if (i === 4) road(p); else if (i === 5) hotel(p); else if (i === 6) fountain(p); else forever(p);
  };

  const sharpest = Math.min(devicePixelRatio || 1, 2.5), softest = Math.min(sharpest, 1.6);
  let scale = sharpest, last = 0, slow = 0, frames = 0, now = -1, arrived = 0, orbShown = 0;
  const shown = new Map<number, number>();
  const seen = (i: number, dt: number) => {
    // a chapter whose paintings are still on their way stays behind the mist
    const ok = NEEDS[i].every((n) => g!.has(n));
    const v = ok && calm ? 1 : clamp((shown.get(i) ?? 0) + (ok ? dt * 1.4 : -1)); shown.set(i, v); // with motion reduced nothing repaints to thin the mist, so it goes at once
    return v;
  };
  const frame = (ms: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (ms - last) / 1000 || 0.016); last = ms;
    const goal = opened ? scrollY : 0;
    const jump = Math.abs(goal - y) > view * 3;
    const ny = calm || jump ? goal : Math.abs(goal - y) < 0.2 ? goal : y + (goal - y) * (1 - Math.exp(-dt * 7.5));
    if (calm && ny === y && !dirty) return;
    y = ny; dirty = false;
    if (!calm) for (let i = 0; i < sections.length; i++) lines[i]?.progress(clamp((y - tops[i]) / Math.max(1, sizes[i] - view)));
    else lines.forEach((l) => l?.progress(l.data as number));
    if (!g) return;
    if (!calm) {
      g.t += dt;
      // on a phone that cannot keep up, draw fewer pixels, but never so few that the paintings blur;
      // the odd long frame is a painting arriving, not a slow phone
      if (frames++ > 30 && dt < 0.06) { slow = slow * 0.96 + dt * 0.04; if (slow > 0.027 && scale > softest) { scale = Math.max(softest, scale * 0.85); slow = 0.016; frames = 0; g.resize(scale); } }
    }
    let at = 0;
    for (let i = 1; i < sections.length; i++) if (opened && y >= tops[i] - view * 0.5) at = i;
    if (at !== now) { now = at; plan(at); }
    g.clear();
    if (!opened && film.fly < 0.5) palace();
    else {
      const p = opened ? clamp((y - tops[at] + view * 0.5) / Math.max(1, sizes[at] + (at === sections.length - 1 ? -view * 0.5 : 0))) : 0;
      if (at === 3) orbShown = calm ? 1 : clamp(orbShown + (y > tops[3] - view * 0.35 ? dt / 1.5 : -dt), 0, 1.4); else if (orbShown) { orbShown = 0; orbs.forEach((el) => (el.style.opacity = "0")); }
      paintScene(at, p, orbShown);
      arrived = opened || film.fly > 0.5 ? seen(at, dt) : 1;
      if (arrived < 1) g.mist((1 - arrived) * 1.08, 0, 0, LIT[Math.min(at, 6)], DIM[Math.min(at, 6)]);
    }
    if (!opened && film.fly > 0 && film.fly < 1) veil(film.fly, 0);
    if (!calm) {
      const s = y / view;
      g.dust(false, 54, at === 1 ? 1 : 0.85, s);
      if (opened || film.fly > 0.5) g.dust(true, at === 5 || at === 4 ? 12 : 9, 0.95, s);
    }
    if (opened) for (let i = 1; i < sections.length; i++) {
      const q = (y - tops[i] + view) / view;
      if (q > 0 && q < 1) veil(q, i - 1);
    }
  };
  const plan = (i: number) => {
    const near = [i, i + 1, i - 1].filter((j) => j >= 0 && j < NEEDS.length);
    g?.want(opened || begun ? ["clouds", ...NEEDS[i]] : FIRST, ["clouds", ...(opened ? near.flatMap((j) => NEEDS[j]) : [...FIRST, ...NEEDS[0]])]);
  };

  /* ---------- the opening ---------- */
  const veilBtn = $<HTMLButtonElement>(".fi-swipe");
  let hold: { id: number; x: number; y: number; sum: number } | null = null, swept = 0;
  const listen = <K extends keyof HTMLElementEventMap>(el: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(k, f as EventListener); off.push(() => el.removeEventListener(k, f as EventListener));
  };
  listen(veilBtn, "pointerdown", (e) => { hold = { id: e.pointerId, x: e.clientX, y: e.clientY, sum: 0 }; veilBtn.setPointerCapture(e.pointerId); });
  listen(veilBtn, "pointermove", (e) => {
    if (!hold || e.pointerId !== hold.id || begun) return;
    const mx = e.clientX - hold.x, my = e.clientY - hold.y;
    hold.x = e.clientX; hold.y = e.clientY; hold.sum += Math.hypot(mx, my); swept += Math.hypot(mx, my) / Math.min(innerWidth, 520);
    push(e.clientX, e.clientY, mx, my);
    if (swept > 0.85) begin();
  });
  // a swipe that stops short leaves the clouds where they were pushed; a tap or the keyboard parts them all
  let dragged = false;
  const up = () => { dragged = !!hold && hold.sum > 12; hold = null; };
  listen(veilBtn, "pointerup", up);
  listen(veilBtn, "pointercancel", up);
  listen(veilBtn, "click", () => { if (dragged) dragged = false; else begin(); });

  function begin() {
    if (begun || dead || root.dataset.phase === "loading") return;
    begun = true;
    on.parting();
    plan(0);
    ctx.add(() => {
      gsap.to(veilBtn, { opacity: 0, duration: 0.6 });
      const open = () => { if (dead) return; opened = true; veilBtn.hidden = true; on.opened(); void g?.fetchAhead(NEEDS.flat()); };
      if (calm || !g) { film.part = 1; film.fly = 1; film.hero = 1; dirty = true; gsap.set(".fi-hero [data-in]", { opacity: 1 }); open(); return; }
      const names = $$(".fi-name"), rest = $$(".fi-hero [data-in]");
      gsap.set(names, { "--cut": 0 }); gsap.set(rest, { opacity: 0, y: 14 });
      gsap.timeline({ onComplete: open })
        .to(film, { part: 1, duration: 3, ease: "power2.inOut" }, 0)
        .to(film, { dolly: 1, duration: 5, ease: "sine.inOut" }, 0)
        .to(film, { fly: 1, duration: 3.1, ease: "sine.inOut" }, 3.3)
        .to(film, { hero: 1, duration: 3, ease: "power2.out" }, 4.6)
        .to(rest, { opacity: 1, y: 0, duration: 1.1, stagger: 0.9, ease: "power2.out" }, 5.6)
        .to(names, { "--cut": 1, duration: 1.9, stagger: 0.7, ease: "power1.inOut" }, 5.9);
    });
  }

  /* ---------- the words ---------- */
  function scenes() {
    if (dead) return;
    ctx.add(() => {
      lines.forEach((l) => l?.kill());
      const line = (i: number, rest: number, f: (t: gsap.core.Timeline) => void) => {
        const t = gsap.timeline({ paused: true, defaults: { ease: "none" }, data: rest } as gsap.TimelineVars);
        f(t); t.to({}, { duration: 0.001 }, 0.999); lines[i] = t;
      };
      lines = sections.map(() => null);
      line(0, 0, (t) => t.fromTo(".fi-hero .fi-words", { opacity: 1, y: 0 }, { opacity: 0, y: () => -view * 0.12, duration: 0.5, immediateRender: false }, 0.35));
      line(1, 0.8, (t) => t
        .fromTo(".fi-letter", { opacity: 0 }, { opacity: 1, duration: 0.06 }, 0)
        .fromTo(".fi-letter", { yPercent: -95, xPercent: 34, rotationZ: 24, rotationX: 48, scale: 0.3 }, { keyframes: [
          { yPercent: -68, xPercent: -24, rotationZ: -17, rotationX: 24, scale: 0.44, duration: 0.17 },
          { yPercent: -38, xPercent: 18, rotationZ: 11, rotationX: 34, scale: 0.64, duration: 0.17 },
          { yPercent: -10, xPercent: -5, rotationZ: -5, rotationX: 12, scale: 0.88, duration: 0.15 },
          { yPercent: 0, xPercent: 0, rotationZ: 0, rotationX: 0, scale: 1, duration: 0.11, ease: "sine.out" },
        ] }, 0)
        .fromTo(".fi-letter [data-in]", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.1, stagger: 0.06 }, 0.5)
        .to(".fi-letter", { opacity: 0, yPercent: 16, duration: 0.09 }, 0.91));
      line(2, 0.86, (t) => t
        .fromTo(".is-bride [data-in]", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.07, stagger: 0.02 }, 0)
        .to(".is-bride", { opacity: 0, duration: 0.05 }, 0.23)
        .fromTo(".is-groom", { opacity: 0 }, { opacity: 1, duration: 0.06 }, 0.32)
        .fromTo(".is-groom [data-in]", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.07, stagger: 0.02 }, 0.34)
        .to(".is-groom", { opacity: 0, duration: 0.05 }, 0.54)
        .fromTo(".fi-pair h2, .fi-both", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.1, stagger: 0.04 }, 0.74)
        .fromTo(".fi-pair h2", { "--pen": 0 }, { "--pen": 1, duration: 0.11 }, 0.74)
        .to(".fi-pair h2, .fi-both", { opacity: 0, duration: 0.04 }, 0.96));
      line(3, 0.6, (t) => t.fromTo(".fi-time .fi-words", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.14 }, 0).fromTo(".fi-time h2", { "--pen": 0 }, { "--pen": 1, duration: 0.22 }, 0.02).to(".fi-time .fi-words", { opacity: 0, duration: 0.1 }, 0.9));
      line(4, 0.5, (t) => t.fromTo(".fi-road h2", { opacity: 0 }, { opacity: 1, duration: 0.03 }, 0).fromTo(".fi-road h2", { "--pen": 0 }, { "--pen": 1, duration: 0.05 }, 0).to(".fi-road h2", { opacity: 0, duration: 0.03 }, 0.12));
      line(5, 0.7, (t) => t.fromTo(".fi-venue [data-in]", { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.14, stagger: 0.07 }, 0.34).fromTo(".fi-venue h2", { "--pen": 0 }, { "--pen": 1, duration: 0.2 }, 0.41).to(".fi-venue .fi-words", { opacity: 0, duration: 0.08 }, 0.92));
      line(7, 1, (t) => t.fromTo(".fi-end [data-in]", { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.2, stagger: 0.14 }, 0.12).fromTo(".fi-end blockquote", { "--pen": 0 }, { "--pen": 1, duration: 0.3 }, 0.12));
      // one trigger watches the whole journey; the camera follows it in `frame`
      ScrollTrigger.create({ trigger: root, start: "top top", end: "bottom bottom", onUpdate: () => (dirty = true), onRefresh: measure });
    });
    refresh();
    now = -1;
    void document.fonts?.ready.then(() => { if (!dead) refresh(); });
  }
  const refresh = () => { if (dead) return; measure(); if (opened) ScrollTrigger.refresh(); };

  let width = innerWidth, later = 0;
  const onResize = () => {
    if (innerWidth === width && matchMedia("(pointer: coarse)").matches) return; // only the address bar moved
    width = innerWidth; clearTimeout(later); later = window.setTimeout(refresh, 120);
  };
  addEventListener("resize", onResize); off.push(() => removeEventListener("resize", onResize));
  const grow = new ResizeObserver(() => { if (opened) { measure(); } });
  sections.forEach((s) => grow.observe(s)); off.push(() => grow.disconnect());

  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); dirty = true; raf = requestAnimationFrame(frame); } };
  document.addEventListener("visibilitychange", vis); off.push(() => document.removeEventListener("visibilitychange", vis));

  /* ---------- begin ---------- */
  measure();
  if (g) {
    g.want(FIRST, []);
    const t0 = performance.now();
    const check = window.setInterval(() => {
      if (!FIRST.every((n) => g!.has(n)) && performance.now() - t0 < 25_000) return;
      clearInterval(check);
      if (dead) return;
      dirty = true;
      g!.gentle = true;
      on.ready();
      plan(0);
    }, 80);
    off.push(() => clearInterval(check));
  } else on.ready();
  raf = requestAnimationFrame(frame);
  if (import.meta.env.DEV) (window as unknown as { __fi: unknown }).__fi = { film, begin, info: () => ({ y, now, tops, sizes, scale, slow, arrived }) };

  return {
    scenes, refresh, begin,
    lantern() {
      wishing.on = true; wish.v = calm ? 0.4 : 0; dirty = true;
      if (!calm) ctx.add(() => gsap.to(wish, { v: 1, duration: 9, ease: "sine.in" }));
    },
    destroy() {
      dead = true; cancelAnimationFrame(raf); clearTimeout(later);
      off.forEach((f) => f());
      gsap.killTweensOf([film, wish]);
      ctx.revert(); g?.destroy();
    },
  };
}
