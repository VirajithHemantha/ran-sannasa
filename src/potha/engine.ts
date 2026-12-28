import { gsap } from "gsap";
import { Rope, ROPE_STEP } from "../scene/rope";
import { layCord, sprite } from "./cord";
import { panel, Turning } from "./leaf";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** Fetches a picture, trying again on a weak signal and never waiting for ever. */
const load = (n: string, tries = 3) =>
  new Promise<HTMLImageElement>((ok, fail) => {
    const attempt = (k: number) => {
      const i = new Image();
      let done = false;
      const again = () => {
        if (done) return;
        done = true;
        i.onload = i.onerror = null;
        if (k < tries) setTimeout(attempt, 500 * k, k + 1);
        else fail(new Error(`Could not load ${n}`));
      };
      const timer = setTimeout(again, 9000 * k);
      i.onload = () => { if (!done) { done = true; clearTimeout(timer); ok(i); } };
      i.onerror = () => { clearTimeout(timer); again(); };
      i.src = `/potha/${n}.webp`;
    };
    attempt(1);
  });
/** Decoration: wait for it a while, but open the book without it. */
const wish = (n: string) => Promise.race([load(n).catch(() => null), new Promise<null>((r) => setTimeout(r, 7000, null))]);

type Mote = { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number; ph: number };
export type Engine = { go(page: number): void; refresh(): void; destroy(): void };

const LID_OPEN = 106;

export async function createPotha(
  root: HTMLElement,
  cb: { onReady(): void; onUntie(): void; onOpened(): void; onPage(i: number): void },
  signal: AbortSignal,
): Promise<Engine | null> {
  const $ = (n: string) => root.querySelector<HTMLElement>(`[data-p="${n}"]`)!;
  const [sealGlint, tile, sealImg, tasselImg] = await Promise.all([
    wish("seal-glint"), load("cord"), load("seal"), load("tassel"),
    // decoded up front so the lid never lifts on an empty page
    ...["cover", "base", "inner", "title-leaf", "leaf-top", "leaf-mid", "leaf-bot"].map((n) => load(n)),
    ...["background", "sun", "moon"].map(wish),
  ]);
  if (signal.aborted) return null;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [book, lid, leaves, blank, front, cast, cordBtn, sealBtn, hint, under, shade, cloth, glow, giltLid, giltLeaf] =
    ["book", "lid", "leaves", "blank", "front", "cast", "cord", "seal", "hint", "under", "shade", "cloth", "glow", "giltLid", "giltLeaf"].map($);
  const pages = [...leaves.querySelectorAll<HTMLElement>("[data-page]")];
  const last = pages.length - 1;
  const canvas = $("overlay") as HTMLCanvasElement;
  const ctx = canvas.getContext("2d")!;
  gsap.ticker.lagSmoothing(900, 250); // on a slow phone a turn may skip frames, but still ends on time
  const turning = new Turning(leaves, Math.min(innerWidth, innerHeight) < 700 ? 8 : 12);

  let phase: "closed" | "opening" | "open" = "closed";
  let vw = 0, vh = 0, W = 0, h0 = 0, pw = 0, ph = 0, H = 0, bx = 0, closedY = 0, openY = 0;
  let sealSp: ReturnType<typeof sprite>, tasSp: ReturnType<typeof sprite>;
  let tail = 0, tasH = 0, tasW = 0, cw = 0;

  /** Everything animated during the opening lives here. */
  const s = { pull: 0, lid: 0, rise: 0, sealY: 0, sealS: 1, sealR: 0, turn: 0, f: 0 };

  function measure() {
    vw = root.clientWidth;
    vh = $("probe").offsetHeight || innerHeight; // 100svh: steady while the address bar or keyboard moves
    const tall = vw < 700 || vh / vw > 1.15;
    const short = vh < 520 && !tall;
    W = short ? Math.min(vw - 190, (vh - 12) * 1.7) : Math.min(tall ? vw * 0.93 : vw - 220, 1040, (vh - 84) / 0.87);
    h0 = W * 0.576;
    pw = W * 0.97;
    ph = pw * 0.572;
    H = tall ? clamp(vh - W * 0.205 - 112, ph, pw * 1.78) : ph;
    bx = (vw - W) / 2;
    tail = W * (tall ? 0.15 : 0.085);
    tasH = W * (tall ? 0.4 : 0.31);
    tasW = (tasH * tasselImg.width) / tasselImg.height;
    cw = Math.max(6.5, W * 0.0205);
    closedY = Math.max(short ? 10 : 24, (vh - (h0 * 0.52 + W * 0.13 + tail + tasH)) / 2 + (tall ? 0 : -18));
    openY = short ? (vh - H) / 2 : tall ? Math.max(W * 0.205 + 46, (vh - H + W * 0.19 - 24) / 2) : Math.max(W * 0.205 + 14, (vh - H + W * 0.08 - 50) / 2);
    const st = root.style;
    st.setProperty("--W", `${W}px`);
    st.setProperty("--h0", `${h0}px`);
    st.setProperty("--pw", `${pw}px`);
    st.setProperty("--ph", `${ph}px`);
    st.setProperty("--H", `${H}px`);
    st.setProperty("--u", `${tall ? Math.min(pw / 100, H / 158) : pw / 100}px`);
    root.toggleAttribute("data-tall", tall);
    book.style.left = `${bx}px`;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (phase !== "open") { canvas.width = vw * dpr; canvas.height = vh * dpr; }
    canvas.style.height = `${vh}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = "high";
    if (phase !== "open") {
      sealSp = sprite(sealImg, W * 0.298, (W * 0.298 * sealImg.height) / sealImg.width, 14, W * 0.013);
      tasSp = sprite(tasselImg, tasW, tasH, 8, W * 0.012);
    }
    turning.clear();
    if (phase === "closed") tie();
  }

  // ---- the binding ------------------------------------------------------
  const bookY = () => closedY + (openY - closedY) * s.rise;
  const seal = () => ({ x: bx + W / 2, y: bookY() + h0 * 0.525 + s.sealY });
  type Strand = { rope: Rope; a(): { x: number; y: number }; b(): { x: number; y: number }; bind: boolean };
  const strand = (n: number, a: Strand["a"], b: Strand["b"]): Strand => ({ rope: new Rope(n, 0, 0, 10), a, b, bind: true });
  const at = (dx: number, dy: number) => () => { const c = seal(); return { x: c.x + dx * W, y: c.y + dy * W }; };
  const on = (dx: number, dy: number) => () => ({ x: bx + W * dx, y: bookY() + h0 * dy });
  const binds = [
    strand(12, on(-0.004, 0.45), at(-0.145, -0.006)), strand(12, on(-0.004, 0.585), at(-0.143, 0.01)),
    strand(12, on(1.004, 0.45), at(0.145, -0.006)), strand(12, on(1.004, 0.585), at(0.143, 0.01)),
    strand(7, on(0.482, 0.13), at(-0.018, -0.125)), strand(7, on(0.512, 0.13), at(0.012, -0.125)),
  ];
  const tails = [-1, 1].map((d) => ({ d, rope: new Rope(9, 0, 0, 10), head: at(d * 0.012, 0.125) }));
  const span = (b: Strand) => { const p = b.a(), q = b.b(); return Math.hypot(q.x - p.x, q.y - p.y); };

  function tie() {
    for (const b of binds) {
      const p = b.a(), q = b.b(), n = b.rope.pts.length - 1;
      b.rope.length = span(b);
      b.rope.pts.forEach((o, i) => { o.x = o.px = p.x + ((q.x - p.x) * i) / n; o.y = o.py = p.y + ((q.y - p.y) * i) / n; });
    }
    for (const t of tails) {
      const h = t.head();
      t.rope.length = tail;
      t.rope.settle(h.x, h.y);
      t.rope.pts.forEach((o, i) => { o.x = o.px = h.x + t.d * W * 0.034 * (i / 8); });
    }
  }

  // ---- untying ----------------------------------------------------------
  let drag: { id: number; x: number; y: number; ends: { x: number; y: number }[]; moved: number } | null = null;
  let sealed = true; // the knot still holds
  let edgesHeld = true; // the strands still grip the edges of the book

  function untie(fromDrag: boolean) {
    if (phase !== "closed") return;
    phase = "opening";
    drag = null;
    tails.forEach((t) => (t.rope.tail = null));
    root.dataset.untied = "1";
    cb.onUntie();
    navigator.vibrate?.(14); // the knot gives
    gsap.killTweensOf(s);
    if (reduced) {
      gsap.to(canvas, { opacity: 0, duration: 0.5 });
      Object.assign(s, { lid: 1, rise: 1, turn: 1 });
      gsap.fromTo(book, { opacity: 0 }, { opacity: 1, duration: 0.8, onComplete: finish });
      return;
    }
    const folds = buildFolds();
    const tl = gsap.timeline({ onComplete: finish });
    if (!fromDrag) tl.to(s, { pull: 1, duration: 1.5, ease: "power1.inOut" });
    tl.to(s, { pull: 1, duration: 0.35, ease: "power1.out" })
      .add(() => { sealed = false; })
      // the seal comes free, hangs a breath, then slips away with its tassels
      .to(s, { sealS: 1.07, sealY: -W * 0.022, sealR: -4, duration: 0.75, ease: "sine.out" }, "<")
      .add(() => { edgesHeld = false; }, "<0.45")
      .to(s, { sealY: () => vh * 1.25, duration: 1.7, ease: "power2.in" }, ">0.1")
      .to(s, { sealR: 16, duration: 1.7, ease: "sine.in" }, "<")
      .to(s, { lid: 1, duration: 3, ease: "power2.inOut" }, "<0.75")
      .to(s, { rise: 1, duration: 3, ease: "sine.inOut" }, "<")
      .to(s, { turn: 1, duration: 2.5, ease: "sine.inOut" }, ">-0.1");
    folds?.forEach((f, i) =>
      tl.to(f, { rotateX: 0, duration: 1.5, ease: "sine.inOut" }, i ? ">-0.55" : ">-0.5"));
  }

  /** On tall screens the first leaf is folded inside the book and opens downward. */
  let foldRoot: HTMLElement | null = null;
  function buildFolds() {
    const n = Math.ceil(H / ph - 0.02);
    pages[0].style.visibility = "hidden";
    foldRoot = document.createElement("div");
    foldRoot.className = "pp-turn";
    foldRoot.setAttribute("aria-hidden", "true");
    leaves.insertBefore(foldRoot, front);
    const f = H / n;
    const out: HTMLElement[] = [];
    let parent = foldRoot;
    for (let i = 0; i < n; i++) {
      const p = panel(pages[0], i * f, f, H);
      p.style.top = i ? `${f}px` : "0";
      parent.append(p);
      if (i) {
        gsap.set(p, { rotateX: i % 2 ? 178.5 : -178.5, transformOrigin: "50% 0" });
        out.push(p);
      }
      parent = p;
    }
    return out;
  }

  function finish() {
    phase = "open";
    foldRoot?.remove();
    turning.clear();
    front.style.display = "none";
    blank.style.display = "none";
    pages[0].style.visibility = "";
    root.toggleAttribute("data-open", true);
    cb.onOpened();
    show();
  }

  const o = { signal };
  const down = (e: PointerEvent) => {
    if (phase !== "closed" || e.button > 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    gsap.killTweensOf(s);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ends: tails.map((t) => ({ x: t.rope.end.x, y: t.rope.end.y })), moved: 0 };
  };
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
    const pull = Math.max(0, dy);
    s.pull = clamp(pull / Math.min(vh * 0.24, 190));
    tails.forEach((t, i) => {
      t.rope.length = tail + pull * 0.96; // cord pays out of the knot; sideways it only swings
      const h = t.head(), len = t.rope.length * 1.03;
      let x = drag!.ends[i].x + dx - h.x, y = drag!.ends[i].y + dy - h.y;
      const d = Math.hypot(x, y);
      if (d > len) { x *= len / d; y *= len / d; }
      t.rope.tail = { x: h.x + x, y: h.y + y };
    });
    if (s.pull >= 0.92) untie(true);
  };
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const tapped = drag.moved < 8 && e.type === "pointerup";
    drag = null;
    tails.forEach((t) => (t.rope.tail = null));
    if (tapped) untie(false);
    else gsap.to(s, { pull: 0, duration: 0.9, ease: "power3.out" });
  };
  for (const b of [cordBtn, sealBtn]) {
    b.addEventListener("pointerdown", down, o);
    b.addEventListener("pointermove", move, o);
    b.addEventListener("pointerup", up, o);
    b.addEventListener("pointercancel", up, o);
    b.addEventListener("click", (e) => { if (e.detail === 0) untie(false); }, o); // keyboard
  }

  // ---- turning the leaves -------------------------------------------------
  let shown = -1;
  function show() {
    const f = clamp(s.f, 0, last);
    // scroll lands on whole pixels, so within a hair of flat counts as flat
    const near = Math.abs(f - Math.round(f)) < 0.012;
    let i = near ? Math.round(f) : Math.floor(f);
    let p = near ? 0 : f - i;
    if (reduced) { i = Math.round(f); p = 0; }
    pages.forEach((n, k) => {
      const here = p ? k === i + 1 : k === i;
      n.style.visibility = here ? "" : "hidden";
      n.inert = !here || p > 0;
      // the words are written the first time a leaf comes to light, and stay written
      if (here && (!p || p > 0.62) && n.dataset.ink === "blank") n.dataset.ink = "dry";
    });
    if (p) {
      turning.build(pages[i]);
      turning.pose(p);
    } else turning.clear();
    cast.style.opacity = String(Math.sin(Math.PI * p) * 0.75);
    cast.style.transform = `scaleY(${1 - 0.75 * p})`;
    [...under.children].forEach((n, k) => {
      (n as HTMLElement).style.transform = `translateY(${Math.min(k + 1, Math.max(0, last - f)) * Math.max(2, W * 0.0036)}px)`;
    });
    const now = Math.round(f);
    if (now !== shown) cb.onPage((shown = now));
  }

  // One gesture turns exactly one leaf. The turn is not tied to the page's scroll position, because a
  // phone keeps scrolling after the finger has gone and the leaves would go on turning by themselves.
  let travel: gsap.core.Tween | undefined;
  let goal = 0;
  const busy = () => !!travel?.isActive();
  const go = (i: number) => {
    if (phase !== "open") return;
    travel?.kill();
    goal = clamp(Math.round(i), 0, last);
    const far = Math.abs(goal - s.f);
    if (far > 0.5) (document.activeElement as HTMLElement | null)?.closest(".pp-leaf") && (document.activeElement as HTMLElement).blur();
    travel = gsap.to(s, {
      f: goal, duration: reduced ? 0 : 0.35 + 0.8 * Math.min(1, far), ease: far > 0.9 ? "sine.inOut" : "sine.out", onUpdate: show, onComplete: show,
    });
  };

  let hold: { id: number; x: number; y: number; from: number; along: "x" | "y" | null; d: number; v: number; t: number } | null = null;
  const letGo = (cancel = false) => {
    const h = hold;
    hold = null;
    if (!h?.along) return;
    const p = s.f - h.from;
    const flick = Math.abs(h.v) > 0.45 && Math.sign(h.v) === Math.sign(p) && performance.now() - h.t < 90;
    go(!cancel && (Math.abs(p) > 0.24 || (flick && Math.abs(p) > 0.03)) ? h.from + Math.sign(p) : h.from);
  };
  root.addEventListener("pointerdown", (e) => {
    if (hold) { if (e.pointerId !== hold.id) letGo(true); return; } // a second finger is a pinch, not a turn
    if (phase !== "open" || busy() || !e.isPrimary || e.button > 0) return;
    if (e.pointerType === "mouse" && (e.target as HTMLElement).closest("input,select,textarea,button,a")) return;
    hold = { id: e.pointerId, x: e.clientX, y: e.clientY, from: Math.round(s.f), along: null, d: 0, v: 0, t: performance.now() };
  }, o);
  addEventListener("pointermove", (e) => {
    if (!hold || e.pointerId !== hold.id) return;
    const dx = hold.x - e.clientX, dy = hold.y - e.clientY;
    if (!hold.along) {
      if (Math.hypot(dx, dy) < 12) return;
      hold.along = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      hold.x = e.clientX; hold.y = e.clientY; // start from here, so the leaf does not jump
      root.setPointerCapture?.(e.pointerId);
      return;
    }
    const d = hold.along === "x" ? dx : dy, now = performance.now();
    if (now > hold.t) hold.v = 0.6 * hold.v + (0.4 * (d - hold.d)) / (now - hold.t);
    hold.d = d; hold.t = now;
    if (reduced) { s.f = hold.from + clamp(d / 300, -0.49, 0.49); return; }
    s.f = clamp(hold.from + clamp(d / (Math.min(vh, 900) * 0.62), -0.98, 0.98), 0, last);
    show();
  }, o);
  addEventListener("pointerup", (e) => { if (e.pointerId === hold?.id) letGo(); }, o);
  addEventListener("pointercancel", (e) => { if (e.pointerId === hold?.id) letGo(true); }, o);

  // A wheel or trackpad sends a long tail of events: after a turn, wait for quiet before the next.
  let rolled = 0, lastWheel = 0, turnedAt = -1e4, lastD = 0, waiting = false;
  addEventListener("wheel", (e) => {
    if (phase !== "open" || e.ctrlKey) return;
    const now = performance.now(), quiet = now - lastWheel > 170;
    lastWheel = now;
    const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode ? 30 : 1);
    if (quiet) rolled = 0;
    // a gliding trackpad only ever fades; a real new push is strong, or stronger than the last
    const fresh = quiet || turnedAt < 0 || (now - turnedAt > 1100 && (Math.abs(d) >= 80 || Math.abs(d) > lastD * 1.6 + 6));
    lastD = Math.abs(d);
    if (fresh) waiting = false;
    if (busy() || hold || waiting) return;
    rolled += d;
    if (Math.abs(rolled) < 24) return;
    go(goal + Math.sign(rolled));
    rolled = 0;
    turnedAt = now;
    waiting = true;
  }, { signal, passive: true });
  $("next").addEventListener("click", () => { if (!busy()) go(goal + 1); }, o);
  $("prev").addEventListener("click", () => { if (!busy()) go(goal - 1); }, o);
  addEventListener("keydown", (e) => {
    if (phase !== "open" || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const el = e.target as HTMLElement;
    if (/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(el.tagName) && e.key === " ") return;
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) return;
    const d = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, " ": e.shiftKey ? -1 : 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    if (!busy()) go(goal + d);
  }, o);

  // ---- frames -------------------------------------------------------------
  let motes: Mote[] = [];
  function drawMotes(dt: number) {
    const cap = reduced || lite || phase === "open" ? 0 : vw < 700 ? 44 : 80;
    if (motes.length < cap && Math.random() < (phase === "opening" ? 0.4 : 0.06)) {
      motes.push({
        x: bx + W * Math.random(), y: bookY() + (s.lid > 0.1 && s.lid < 1 ? h0 * 0.25 * Math.random() : h0 * (0.1 + Math.random())), vx: (Math.random() - 0.5) * 18,
        vy: -8 - Math.random() * 24, r: 0.8 + Math.random() * 1.5, life: 0, max: 2.4 + Math.random() * 2.4, ph: Math.random() * 6,
      });
    }
    motes = motes.filter((m) => (m.life += dt) < m.max);
    for (const m of motes) {
      m.x += (m.vx + Math.sin(m.life * 1.6 + m.ph) * 12) * dt;
      m.y += m.vy * dt;
      const a = Math.sin((m.life / m.max) * Math.PI) * (0.65 + 0.35 * Math.sin(m.life * 5 + m.ph));
      const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 3.6);
      g.addColorStop(0, `rgba(255,246,205,${a})`);
      g.addColorStop(0.3, `rgba(236,178,70,${a * 0.6})`);
      g.addColorStop(1, "rgba(214,140,30,0)");
      ctx.fillStyle = g;
      ctx.fillRect(m.x - m.r * 4, m.y - m.r * 4, m.r * 8, m.r * 8);
    }
  }

  // ---- light ----------------------------------------------------------------
  // The gilding answers to one lamp: it follows the pointer or the tilt of the phone, and wanders when neither moves.
  const lamp = { x: 0.3, y: 0.2, tx: 0, ty: 0, at: -99 };
  const aim = (x: number, y: number) => { lamp.tx = clamp(x); lamp.ty = clamp(y); lamp.at = clock; };
  addEventListener("pointermove", (e) => aim(e.clientX / vw, e.clientY / vh), { signal, passive: true });
  addEventListener("deviceorientation", (e) => {
    if (e.gamma == null || e.beta == null || Math.abs(e.gamma) + Math.abs(e.beta) < 0.5) return;
    aim(0.5 + e.gamma / 50, 0.5 + (e.beta - 45) / 60);
  }, o);
  const glintCanvas = document.createElement("canvas");
  glintCanvas.width = sealGlint?.width ?? 1;
  glintCanvas.height = sealGlint?.height ?? 1;
  const gx = glintCanvas.getContext("2d")!;
  function shine() {
    const w = glintCanvas.width, h = glintCanvas.height;
    const sw = W * 0.298, c = seal();
    const x = ((lamp.x * vw - c.x) / sw + 0.5) * w * 0.7 + w * 0.15, y = ((lamp.y * vh - c.y) / sw + 0.5) * h * 0.7 + h * 0.15;
    gx.globalCompositeOperation = "copy";
    const g = gx.createRadialGradient(x, y, 0, x, y, w * 0.75);
    g.addColorStop(0, "rgba(255,244,205,.95)");
    g.addColorStop(0.45, "rgba(255,226,150,.4)");
    g.addColorStop(1, "rgba(255,214,120,0)");
    gx.fillStyle = g;
    gx.fillRect(0, 0, w, h);
    gx.globalCompositeOperation = "destination-in";
    gx.drawImage(sealGlint!, 0, 0);
  }
  function light(dt: number) {
    if (reduced) return;
    if (clock - lamp.at > 1.6) {
      lamp.tx = 0.5 + 0.46 * Math.sin(clock * 0.5);
      lamp.ty = 0.42 + 0.3 * Math.sin(clock * 0.33 + 1);
    }
    const k = 1 - Math.exp(-dt * 3.2);
    lamp.x += (lamp.tx - lamp.x) * k;
    lamp.y += (lamp.ty - lamp.y) * k;
    const px = lamp.x * vw - bx, py = lamp.y * vh - bookY();
    const pool = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`;
    if (phase === "open") giltLeaf.style.transform = pool;
    else giltLid.style.transform = pool;
    cloth.style.transform = `translate3d(${((0.5 - lamp.x) * 14).toFixed(2)}px,${((0.5 - lamp.y) * 10).toFixed(2)}px,0)`;
  }

  // If this phone cannot keep up, give up the ornaments and keep the turning of the leaves.
  let lite = false, slow = 0;
  function pace(ms: number) {
    if (lite || document.hidden || ms > 1500) return;
    slow = Math.max(0, slow + (ms > 45 ? 2 : ms > 30 ? 1 : -1));
    if (slow < 60) return;
    lite = true;
    turning.count = 4;
    motes = [];
    root.toggleAttribute("data-lite", true);
  }

  let clock = 0, acc = 0, overlay = true, nudge = 3.5, leanNow = 0;
  function frame(_t: number, ms: number) {
    const dt = Math.min(ms / 1000, 0.05);
    clock += dt;
    pace(ms);
    if (!lite) light(dt);
    if (phase !== "open" || overlay) {
      const y = bookY();
      // the closed book leans a little towards the light; the cords share the same plane
      const lean = reduced || drag ? 0 : 1 - clamp(s.lid * 4);
      leanNow += (lean - leanNow) * Math.min(1, dt * 5);
      const tilt = `perspective(${W * 3}px) rotateX(${((0.45 - lamp.y) * 5 * leanNow).toFixed(3)}deg) rotateY(${((lamp.x - 0.5) * 6 * leanNow).toFixed(3)}deg)`;
      book.style.transformOrigin = "50% 50%";
      book.style.transform = `translate3d(0,${y.toFixed(2)}px,0) ${leanNow > 0.002 ? tilt : ""}`;
      canvas.style.transformOrigin = `${bx + W / 2}px ${y + h0 / 2}px`;
      canvas.style.transform = leanNow > 0.002 ? tilt : "";
      const spill = Math.sin(Math.PI * clamp(s.lid * 1.02));
      glow.style.opacity = (spill * 0.95).toFixed(3);
      glow.style.transform = `scale(${(0.75 + 0.4 * s.lid).toFixed(3)},${(0.5 + 0.8 * s.lid).toFixed(3)})`;
      const a = LID_OPEN * s.lid;
      lid.style.transform = `rotateX(${a.toFixed(3)}deg)`;
      (lid.parentElement as HTMLElement).style.zIndex = a < 88 ? "4" : "1";
      (lid.children[0] as HTMLElement).style.visibility = a > 95 ? "hidden" : "visible";
      (lid.children[1] as HTMLElement).style.visibility = a < 80 ? "hidden" : "visible";
      lid.style.setProperty("--dim", String(0.55 * Math.sin(clamp(a / 90) * Math.PI * 0.5) ** 3));
      lid.style.setProperty("--dim2", String(0.55 * clamp((LID_OPEN + 4 - a) / 30)));
      shade.style.opacity = String(clamp(1 - s.lid * 1.05) * 0.9);
      hint.style.opacity = String(clamp(1 - s.pull * 4));
      if (phase === "opening" && !reduced) {
        if (s.turn > 0) {
          front.style.visibility = "hidden";
          turning.build(front);
          turning.pose(s.turn);
        }
        cast.style.opacity = String(Math.sin(Math.PI * s.turn) * 0.7);
      }
    }
    if (!overlay) return;

    // slack appears in the binding as the cord is drawn out
    for (const b of binds) {
      if (sealed) b.rope.length = span(b) * (1 + 0.13 * s.pull ** 1.5);
      b.rope.head = edgesHeld ? b.a() : null;
      b.rope.tail = sealed ? b.b() : null;
    }
    for (const t of tails) {
      t.rope.head = t.head();
      if (!drag && phase === "closed") t.rope.length += (tail - t.rope.length) * Math.min(1, dt * 8);
      if (phase === "opening" && sealed && !t.rope.tail) t.rope.length = Math.max(t.rope.length, tail * (1 + s.pull * 0.9));
    }
    // now and then the tassels stir, as if to say: pull here
    if (phase === "closed" && !drag && !reduced && clock > nudge) {
      nudge = clock + 5.5;
      tails.forEach((t) => t.rope.pts.forEach((q, i) => { q.px -= t.d * i * 0.22; }));
    }
    acc = Math.min(acc + dt, 0.05);
    const wind = reduced ? 0 : Math.sin(clock * 1.05) * 46 + Math.sin(clock * 2.6) * 22;
    for (; acc >= ROPE_STEP; acc -= ROPE_STEP) {
      binds.forEach((b) => b.rope.step(wind * 0.3));
      tails.forEach((t) => t.rope.step(wind));
      if (phase === "closed" || sealed) { // two tassels cannot hang through each other
        const [l, r] = tails.map((t) => t.rope.end);
        const gap = tasW * 0.4 - (r.x - l.x);
        if (gap > 0) { l.x -= gap * 0.03; r.x += gap * 0.03; }
      }
    }

    ctx.clearRect(0, 0, vw, vh);
    // drawn tight at rest, giving way to the true hang of the rope as it slackens
    const give = sealed ? 0.1 + 0.9 * clamp(s.pull * 1.6) : 1;
    ctx.save();
    if (edgesHeld) { ctx.beginPath(); ctx.rect(bx - 1, 0, W + 2, vh); ctx.clip(); }
    binds.forEach((b, i) => {
      const { pts } = b.rope;
      if (!pts.some((p) => p.y < vh + 20)) return;
      const p = b.a(), q = b.b(), n = pts.length - 1;
      const path = give === 1 ? pts : pts.map((o, k) => {
        const x = p.x + ((q.x - p.x) * k) / n, y = p.y + ((q.y - p.y) * k) / n;
        return { x: x + (o.x - x) * give, y: y + (o.y - y) * give };
      });
      layCord(ctx, tile, path, cw, i * 31);
    });
    ctx.restore();
    const c = seal();
    if (c.y < vh + W) {
      tails.forEach((t, i) => {
        layCord(ctx, tile, t.rope.pts, cw * 1.06, i * 47);
        const e = t.rope.end, q = t.rope.pts[t.rope.pts.length - 3];
        ctx.save();
        ctx.translate(e.x, e.y);
        ctx.rotate(Math.atan2(q.x - e.x, e.y - q.y) * 0.9);
        if (t.d > 0) ctx.scale(-1, 1);
        ctx.drawImage(tasSp.c, -tasW * 0.53 - tasSp.pad, -tasH * 0.012 - tasSp.pad, tasSp.w, tasSp.h);
        ctx.restore();
      });
      ctx.save();
      ctx.translate(c.x, c.y + s.pull * (sealed ? W * 0.006 : 0));
      ctx.rotate((s.sealR * Math.PI) / 180);
      ctx.scale(s.sealS, s.sealS);
      ctx.drawImage(sealSp.c, -sealSp.w / 2, -sealSp.h / 2, sealSp.w, sealSp.h);
      if (!reduced && !lite && sealGlint) {
        shine();
        const w = W * 0.298, h = (w * sealImg.height) / sealImg.width;
        ctx.globalCompositeOperation = "lighter";
        ctx.drawImage(glintCanvas, -w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }
    drawMotes(dt);

    if (phase === "closed") {
      const [l, r] = tails.map((t) => t.rope.end);
      cordBtn.style.transform = `translate3d(${(l.x + r.x) / 2}px,${(l.y + r.y) / 2}px,0)`;
      sealBtn.style.transform = `translate3d(${c.x}px,${c.y}px,0)`;
    } else if (phase === "open" && !motes.length) {
      overlay = false;
      canvas.style.display = "none";
      // hand the memory back: phones close pages that keep too much
      for (const c of [canvas, glintCanvas, sealSp.c, tasSp.c]) c.width = c.height = 0;
    }
  }

  measure();
  pages.forEach((n) => { n.style.visibility = "hidden"; n.inert = true; n.dataset.ink = reduced ? "dry" : "blank"; });
  let lw = innerWidth, lh = innerHeight;
  addEventListener("resize", () => {
    if (phase === "opening") return;
    // an address bar or on-screen keyboard changes only the height, and only a little or while typing
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName ?? "");
    if (innerWidth === lw && (typing || (phase === "open" && vw < 700 && Math.abs(innerHeight - lh) < 160))) return;
    lw = innerWidth; lh = innerHeight;
    measure();
    if (phase === "open") { book.style.transform = `translate3d(0,${openY}px,0)`; show(); }
  }, o);
  gsap.ticker.add(frame);
  cb.onReady();

  return {
    go,
    refresh() { turning.clear(); if (phase === "open") show(); },
    destroy() {
      gsap.ticker.remove(frame);
      gsap.killTweensOf(s);
      travel?.kill();
      foldRoot?.remove();
      turning.root.remove();
    },
  };
}
