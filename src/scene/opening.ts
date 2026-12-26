import { gsap } from "gsap";
import { Cylinder } from "./cylinder";
import { createSilk } from "./silk";
import { drawBraid, Rope, ROPE_STEP } from "./rope";

export type SceneRefs = {
  silk: HTMLCanvasElement;
  overlay: HTMLCanvasElement;
  sannasa: HTMLElement;
  topRod: HTMLElement;
  topBody: HTMLCanvasElement;
  seal: HTMLElement;
  tasselL: HTMLElement;
  tasselR: HTMLElement;
  clip: HTMLElement;
  sheen: HTMLElement;
  roller: HTMLElement;
  rollerBody: HTMLCanvasElement;
  cord: HTMLElement;
  hint: HTMLElement;
};

type Mote = { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number; ph: number };

const TURNS = 4;
const THRESHOLD = 0.4; // progress at which the scroll finishes opening by itself
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = fail;
    i.src = src;
  });

/**
 * One progress value (0 rolled, 1 open) drives everything. Dragging the cord
 * writes to it directly; past the threshold GSAP carries it to the end.
 */
export async function createOpening(
  el: SceneRefs,
  cb: { onReady(): void; onUnveil(): void; onOpened(): void },
  signal: AbortSignal,
) {
  const [relief, tasselImg] = await Promise.all([
    loadImage("/sannasa/relief.webp"),
    loadImage("/sannasa/tassel.webp"),
  ]);
  if (signal.aborted) return null;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const silk = createSilk(el.silk);
  const top = new Cylinder(el.topBody, relief);
  const bottom = new Cylinder(el.rollerBody, relief);
  const ctx = el.overlay.getContext("2d")!;

  const s = { p: 0 };
  let phase: "closed" | "opening" | "open" = "closed";
  let vw = 0, vh = 0, h = 0, W = 0, cx = 0;
  let restY = 0; // where the top rod rests once open
  let closedY = 0; // where the rolled scroll hangs
  let full = 0; // parchment length visible at the end of the opening
  let sealR = 0, cordLen = 0, cordW = 0, tasselH = 0;

  const cord = new Rope(15, 0, 0, 100);
  const ties = [-1, 1].map((dir) => ({ dir, rope: new Rope(9, 0, 0, 40), free: false }));
  let cordFree = false;
  let motes: Mote[] = [];

  function measure() {
    vw = el.silk.clientWidth;
    vh = window.innerHeight;
    const cs = getComputedStyle(el.sannasa);
    h = parseFloat(cs.getPropertyValue("--h"));
    W = el.sannasa.clientWidth;
    cx = el.sannasa.offsetLeft + W / 2;
    restY = el.topRod.offsetTop + el.topRod.offsetHeight / 2;
    closedY = Math.max(restY, vh * 0.36);
    // the roller is sticky with a negative bottom, its body flush with the screen edge
    full = vh - h / 2 - restY;
    sealR = el.seal.offsetWidth / 2;
    cordLen = clamp(vh * 0.17, 84, 170);
    cordW = clamp(h * 0.13, 7, 12);
    tasselH = clamp(h * 1.5, 74, 128);
    top.resize(el.topBody.clientWidth, h);
    bottom.resize(el.rollerBody.clientWidth, h);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    el.overlay.width = vw * dpr;
    el.overlay.height = vh * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    silk?.resize();
    if (phase === "closed" && !drag) {
      cord.length = cordLen;
      cord.settle(cx, closedY + sealR);
      ties.forEach((t) => {
        t.rope.length = h * 0.6;
        t.rope.settle(cx + t.dir * W * 0.27, closedY + h / 2);
      });
    }
  }

  const unroll = () => {
    const v = clamp((s.p - 0.24) / 0.76);
    return v * v * (1.6 - 0.6 * v);
  };
  const rodY = () => restY + (closedY - restY) * (1 - unroll());

  // ---- dragging -------------------------------------------------------
  let drag: { id: number; y0: number; x0: number; px: number; py: number; moved: number } | null = null;

  function release() {
    gsap.killTweensOf(s);
    gsap.to(s, { p: 0, duration: 0.9, ease: "power3.out" });
  }

  function open(fromDrag: boolean) {
    if (phase !== "closed") return;
    phase = "opening";
    drag = null;
    cord.tail = null;
    el.cord.dataset.pulled = "1";
    cb.onUnveil();
    gsap.killTweensOf(s);
    if (!fromDrag && !reduced) cord.pts.forEach((p, i) => (p.py -= i * 0.12)); // a tug, for taps
    gsap.delayedCall(fromDrag ? 0.15 : 1.0, () => (cordFree = true));
    gsap.to(s, {
      p: 1,
      duration: reduced ? 0.8 : fromDrag ? 3.4 : 5,
      ease: fromDrag ? "sine.out" : "sine.inOut",
      onComplete: finish,
    });
  }

  function finish() {
    phase = "open";
    el.sannasa.style.transform = "";
    el.clip.style.height = "";
    el.clip.style.overflow = "";
    cb.onOpened();
  }

  const opts = { signal };
  el.cord.addEventListener("pointerdown", (e) => {
    if (phase !== "closed" || e.button > 0) return;
    el.cord.setPointerCapture(e.pointerId);
    gsap.killTweensOf(s);
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, px: cord.end.x, py: cord.end.y, moved: 0 };
  }, opts);
  el.cord.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    const pull = Math.max(0, dy);
    const reach = vh * 0.3;
    s.p = 0.5 * clamp(pull / reach);
    // the cord pays out as it is pulled; sideways it can only swing
    cord.length = cordLen + pull * 0.92;
    const len = cord.length * 1.04;
    const ax = cx, ay = rodY() + sealR;
    let tx = drag.px + dx - ax, ty = drag.py + dy - ay;
    const d = Math.hypot(tx, ty);
    if (d > len) { tx *= len / d; ty *= len / d; }
    cord.tail = { x: ax + tx, y: ay + ty };
    if (s.p >= THRESHOLD) open(true);
  }, opts);
  const end = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const tapped = drag.moved < 8 && e.type === "pointerup";
    drag = null;
    cord.tail = null;
    if (tapped) open(false);
    else release();
  };
  el.cord.addEventListener("pointerup", end, opts);
  el.cord.addEventListener("pointercancel", end, opts);
  // keyboard and assistive tech arrive as a click with no pointer detail
  el.cord.addEventListener("click", (e) => { if (e.detail === 0) open(false); }, opts);
  el.seal.addEventListener("click", () => open(false), opts);

  // ---- drawing ----------------------------------------------------------
  function drawTassel(x: number, y: number, ang: number, height: number) {
    const w = (height * tasselImg.width) / tasselImg.height;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.shadowColor = "rgba(15,0,0,.45)";
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 7;
    ctx.drawImage(tasselImg, -w * 0.483, -height * 0.05, w, height);
    ctx.restore();
  }

  function drawTies(y: number) {
    const q = clamp((s.p - 0.02) / 0.3);
    const slack = 1 + 0.16 * Math.sin(Math.PI * clamp(q * 1.15));
    const R = (h / 2) * 1.05 * slack;
    const w = cordW * 0.95;
    const left = TURNS * (1 - q);
    for (const t of ties) {
      const x0 = cx + t.dir * W * 0.27 - t.dir * TURNS * w * 0.55;
      const pitch = t.dir * w * 1.12 * slack;
      const at = (turn: number) => {
        const k = Math.floor(turn);
        const f = turn - k;
        const front = f <= 0.5;
        const phi = front ? f * Math.PI * 2 : Math.PI;
        return { x: x0 + (k + (front ? f : 0.5)) * pitch, y: y - R * Math.cos(phi) };
      };
      const tip = at(Math.max(0, left - 1e-3));
      // the loose end: longer as the coils come off, dropped when none are left
      if (q >= 1) {
        t.free = true;
        t.rope.head = null;
      } else {
        if (t.free) { t.free = false; t.rope.settle(tip.x, tip.y); }
        const hd = t.rope.head ?? tip;
        t.rope.head = { x: hd.x + (tip.x - hd.x) * 0.4, y: hd.y + (tip.y - hd.y) * 0.4 };
        t.rope.length = Math.min(h * (0.6 + q * 7), h * 3.2);
      }
      const e = t.rope.end;
      if (e.y < vh + 200) {
        drawBraid(ctx, t.rope.pts, w);
        const b = t.rope.pts[t.rope.pts.length - 2];
        drawTassel(e.x, e.y, Math.atan2(b.x - e.x, e.y - b.y), h * 0.8);
      }
      for (let k = 0; k < Math.ceil(left); k++) {
        const upto = Math.min(0.5, left - k);
        const path = [];
        for (let i = 0; i <= 10; i++) path.push(at(k + (upto * i) / 10));
        drawBraid(ctx, path, w);
      }
    }
  }

  function drawCord() {
    if (cord.pts[0].y > vh + 60) return;
    drawBraid(ctx, cord.pts, cordW);
    const e = cord.end;
    const b = cord.pts[cord.pts.length - 3];
    drawTassel(e.x, e.y, Math.atan2(b.x - e.x, e.y - b.y), tasselH);
  }

  const maxMotes = reduced ? 0 : innerWidth < 700 ? 60 : 120;
  function drawMotes(dt: number, y: number, len: number) {
    if (phase !== "open" && motes.length < maxMotes && Math.random() < (s.p > 0.03 ? 0.75 : 0.07)) {
      const wide = W * 0.42;
      motes.push({
        x: cx + (Math.random() * 2 - 1) * wide,
        y: s.p > 0.25 ? y + Math.random() * len : y + (Math.random() - 0.5) * h * 2,
        vx: (Math.random() - 0.5) * 26, vy: -10 - Math.random() * 34,
        r: 0.7 + Math.random() * 1.9, life: 0, max: 2.4 + Math.random() * 2.6, ph: Math.random() * 6,
      });
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    motes = motes.filter((m) => (m.life += dt) < m.max);
    for (const m of motes) {
      m.x += (m.vx + Math.sin(m.life * 1.7 + m.ph) * 14) * dt;
      m.y += m.vy * dt;
      const a = Math.sin((m.life / m.max) * Math.PI) * (0.6 + 0.4 * Math.sin(m.life * 6 + m.ph));
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 4);
      g.addColorStop(0, `rgba(255,236,170,${a * 0.95})`);
      g.addColorStop(0.25, `rgba(244,184,74,${a * 0.5})`);
      g.addColorStop(1, "rgba(220,140,30,0)");
      ctx.fillStyle = g;
      ctx.fillRect(m.x - m.r * 4, m.y - m.r * 4, m.r * 8, m.r * 8);
    }
    ctx.restore();
  }

  // side tassels: two damped pendulums nudged by the movement of the rod
  const swing = { a: 0.05, v: 0, lastY: 0, lastV: 0 };
  let acc = 0;
  let clock = 0;
  let silkAt = -1;
  let overlayLive = true;

  function frame(_t: number, ms: number) {
    const dt = Math.min(ms / 1000, 0.05);
    clock += dt;
    const scroll = window.scrollY;
    const u = unroll();
    const y = rodY();
    const len = full * u;

    // silk: slower refresh once the parchment covers most of it
    if (silk && !(phase === "open" && vw < 700) && clock - silkAt > (phase === "open" ? 0.05 : 0.016)) {
      if (!reduced || silkAt < 0) silk.draw(clock, phase === "open" ? 0.25 : Math.sin(clamp(s.p) * Math.PI));
      silkAt = clock;
    }

    if (phase !== "open") {
      el.sannasa.style.transform = `translate3d(0,${(y - restY).toFixed(2)}px,0)`;
      el.clip.style.height = `${len.toFixed(2)}px`;
      const lift = Math.sin(Math.PI * smooth(clamp((s.p - 0.14) / 0.86)));
      gsap.set(el.seal, {
        y: -lift * h * 0.34, scale: 1 + lift * 0.1,
        rotation: Math.sin(clamp((s.p - 0.1) / 0.9) * Math.PI * 2) * -9,
        "--lift": lift,
      });
      el.roller.style.setProperty("--curl", String(clamp(len / (h * 2.4))));
      el.hint.style.opacity = String(clamp(1 - s.p * 7));
      gsap.set(el.sheen, { yPercent: -110 + u * 230, opacity: Math.sin(u * Math.PI) });
    }

    if (phase !== "open" || scroll < vh) {
      top.draw(Math.min(u * 3.2, Math.PI * 2));
      const vel = (y - swing.lastY) / Math.max(dt, 0.001);
      swing.v += (-38 * swing.a - 1.5 * swing.v + clamp((vel - swing.lastV) * 0.02, -5, 5) + Math.sin(clock * 0.9) * 0.35) * dt;
      swing.a += swing.v * dt;
      swing.lastY = y;
      swing.lastV = vel;
      if (!reduced) {
        gsap.set(el.tasselL, { rotation: swing.a * 57 });
        gsap.set(el.tasselR, { rotation: -swing.a * 57 });
      }
    }
    // the roller turns by exactly the length of parchment it has paid out
    bottom.draw((len + (phase === "open" ? scroll : 0)) / (h / 2));

    if (!overlayLive) return;
    if (cordFree) cord.head = null;
    else cord.head = { x: cx, y: y + sealR * 0.97 - (phase === "opening" ? h * 0.3 * u : 0) };
    if (!drag && phase === "closed") cord.length += (cordLen - cord.length) * Math.min(1, dt * 9);
    acc = Math.min(acc + dt, 0.05);
    const wind = reduced ? 0 : Math.sin(clock * 1.1) * 60 + Math.sin(clock * 2.7) * 30;
    for (; acc >= ROPE_STEP; acc -= ROPE_STEP) {
      cord.step(wind);
      ties.forEach((t) => t.rope.step(wind * 0.6));
    }
    ctx.clearRect(0, 0, vw, vh);
    drawTies(y);
    drawCord();
    drawMotes(dt, y, len);

    if (phase === "closed") {
      const e = cord.end;
      gsap.set(el.cord, { x: e.x, y: e.y });
    } else if (phase === "open" && !motes.length) {
      overlayLive = false;
      el.overlay.style.display = "none";
    }
  }

  measure();
  let lastW = innerWidth;
  addEventListener("resize", () => {
    // phones fire resize as the address bar hides; the open page needs only width changes
    if (phase === "open" && innerWidth === lastW) return;
    lastW = innerWidth;
    measure();
  }, opts);
  gsap.ticker.add(frame);
  cb.onReady();

  return () => {
    gsap.ticker.remove(frame);
    gsap.killTweensOf(s);
  };
}
