import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export interface Treasury { scenes(): void; refresh(): void; destroy(): void }
interface Events { ready(): void; unlock(): void; opened(): void }

/**
 * The chest pictures share one 1536 x 1174 canvas. These are heights on it: the lower edge of the
 * lid when closed and when open, and the front rim of the box that the inside stretches up from.
 */
const CANVAS = { w: 1536, h: 1174, shut: 676, open: 348, rim: 681, feet: 1120 };
const pct = (y: number) => (y / CANVAS.h) * 100;

export function createTreasure(root: HTMLElement, on: Events): Treasury {
  const $ = <T extends Element = HTMLElement>(s: string, el: Element = root) => el.querySelector<T>(s)!;
  const $$ = (s: string, el: Element = root) => gsap.utils.toArray<HTMLElement>(el.querySelectorAll(s));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const off: (() => void)[] = [];
  const listen = <K extends keyof HTMLElementEventMap>(el: EventTarget, k: K, f: (e: HTMLElementEventMap[K]) => void) => {
    el.addEventListener(k, f as EventListener);
    off.push(() => el.removeEventListener(k, f as EventListener));
  };
  let dead = false;
  let opened = false;
  let lift = 0; // 0 = the chest where it was unlocked, 1 = lowered to make room for the card
  const ctx = gsap.context(() => {}, root);

  const key = $<HTMLButtonElement>(".tr-key");
  const tassel = $(".tr-tassel");
  const rig = $(".tr-rig");
  const card = $(".tr-card");
  if (calm) root.dataset.calm = "";

  /* ---------- sizes ---------- */
  let drop = 0;
  const measure = () => {
    const H = $(".tr-scene").clientHeight, W = root.clientWidth;
    const cw = $(".tr-chest").clientWidth;
    const baseH = ((CANVAS.feet - CANVAS.rim) / CANVAS.w) * cw;
    const cardW = Math.min(W * 0.88, 520, (H - baseH - 58) / (1.5 * 0.955));
    const cardH = cardW * 1.5 * 0.955;
    const top = Math.max(46, (H - cardH - baseH) / 2);
    root.style.setProperty("--card", `${cardW}px`);
    const chestTop = rig.offsetTop;
    drop = top + cardH - (chestTop + (CANVAS.rim / CANVAS.w) * cw);
    gsap.set(rig, { y: drop * lift });
  };

  /* ---------- the lid ---------- */
  const lid = $(".ch-lid"), olid = $(".ch-olid"), oin = $(".ch-oin");
  gsap.set(lid, { transformOrigin: `50% ${pct(CANVAS.shut)}%` });
  gsap.set(olid, { transformOrigin: `50% ${pct(CANVAS.open)}%` });
  gsap.set(oin, { transformOrigin: `50% ${pct(CANVAS.rim)}%` });
  const raise = (p: number) => {
    const edge = CANVAS.shut + (CANVAS.open - CANVAS.shut) * p;
    const tall = 1 - 0.347 * p; // the domed front foreshortens as it tips back
    lid.style.transform = `translate3d(0,${pct(edge - CANVAS.shut)}%,0) scaleY(${tall})`;
    olid.style.transform = `translate3d(0,${pct(edge - CANVAS.open)}%,0) scaleY(${tall * 1.53})`;
    oin.style.transform = `scaleY(${(CANVAS.rim - edge) / (CANVAS.rim - CANVAS.open)})`;
    const shown = p > 0.02;
    olid.style.opacity = shown && p > 0.2 ? "1" : "0";
    oin.style.opacity = shown ? "1" : "0";
    lid.style.opacity = String(gsap.utils.clamp(0, 1, 1 - (p - 0.3) / 0.3));
  };

  /* ---------- the key ---------- */
  const idle = ctx.add(() => gsap.timeline({ paused: true, repeat: -1, yoyo: true, defaults: { ease: "sine.inOut" } })
    .to(".tr-key-body, .tr-tassel", { y: -5, duration: 1.7 })) as unknown as gsap.core.Timeline;
  const gate = () => {
    const h = $(".tr-hole").getBoundingClientRect();
    return { x: h.left + h.width / 2, y: h.top + h.height / 2 };
  };
  const place = { x: 0, y: 0 };
  // where the tip of the key lies when nobody is holding it
  const rest = () => {
    const s = $(".tr-scene").getBoundingClientRect();
    return { x: s.left + key.offsetLeft + key.offsetWidth * 0.036, y: s.top + key.offsetTop + key.offsetHeight * 0.507 };
  };

  let drag: { id: number; x: number; y: number; ox: number; oy: number; far: boolean; vx: number } | null = null;
  let busy = true;
  const moveKey = (x: number, y: number) => { place.x = x; place.y = y; gsap.set(key, { x, y }); };

  listen(key, "pointerdown", (e) => {
    if (busy || e.button) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: place.x, oy: place.y, far: false, vx: 0 };
    key.setPointerCapture(e.pointerId);
    idle.pause();
    gsap.killTweensOf(key);
    gsap.to(key, { scale: 1.05, rotation: 0, duration: 0.3 });
    root.dataset.held = "";
  });
  listen(key, "pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 7) drag.far = true;
    const x = drag.ox + dx, y = drag.oy + dy;
    gsap.to(tassel, { rotation: gsap.utils.clamp(-38, 38, (x - place.x) * 3), duration: 0.35, overwrite: true });
    gsap.to(tassel, { rotation: 0, duration: 1.6, ease: "elastic.out(1.2,.3)", delay: 0.2 });
    moveKey(x, y);
    const g = gate(), r = rest(), reach = Math.max(64, innerWidth * 0.06);
    const tip = Math.hypot(r.x + x - g.x, r.y + y - g.y);
    const hand = Math.hypot(e.clientX - g.x, e.clientY - g.y);
    if (Math.min(tip, hand) < reach) { drag = null; unlock(); }
  });
  const letGo = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.far;
    drag = null;
    delete root.dataset.held;
    if (!moved) return; // a tap: the click that follows opens the chest
    skipClick = true;
    setTimeout(() => (skipClick = false), 60);
    gsap.to(place, { x: 0, y: 0, duration: 0.9, ease: "back.out(1.3)", onUpdate: () => { if (!drag && !busy) gsap.set(key, { x: place.x, y: place.y }); } });
    gsap.to(key, { scale: 1, rotation: -5, duration: 0.7, onComplete: () => { if (!busy) idle.play(); } });
  };
  let skipClick = false;
  listen(key, "pointerup", letGo);
  listen(key, "pointercancel", letGo);
  listen(key, "click", () => { if (!skipClick) unlock(); });

  /* ---------- the opening ---------- */
  function unlock() {
    if (busy || dead) return;
    busy = true;
    idle.pause();
    delete root.dataset.held;
    gsap.killTweensOf(place);
    gsap.killTweensOf(key);
    on.unlock();
    // the open chest and the card must be painted before the lid moves
    const wait = Promise.race([
      Promise.all($$(".ch-olid, .ch-oin, .ch-obase, .tr-card-art").map((i) => ready(i as HTMLImageElement))),
      new Promise((r) => setTimeout(r, 9000)),
    ]);
    const g = gate(), r = rest();
    const inDepth = key.offsetWidth * 0.22;
    ctx.add(() => {
      const text = $$(".tr-card .ln, .tr-amp"), names = $$(".tr-name");
      const release = { a: 0 };
      const open = () => {
        const p = { v: 0 };
        const tl = gsap.timeline({ onComplete: finish });
        tl.to(".ch-lock, .ch-base", { opacity: 0, duration: 0.5 }, 0)
          .to(key, { opacity: 0, duration: 0.4 }, 0)
          .to(p, { v: 1, duration: calm ? 0.01 : 3, ease: "power2.inOut", onUpdate: () => raise(p.v) }, 0.25)
          .to(".tr-beam", { opacity: 1, scaleY: 1, duration: 2, ease: "power2.out" }, 0.7)
          .to(".tr-halo", { opacity: 1, scale: 1, duration: 2.4, ease: "power1.out" }, 0.7)
          .to(".tr-dusk", { opacity: 1, duration: 2.6 }, 1.6)
          .to(card, { yPercent: 0, duration: 2.7, ease: "power3.inOut" }, 2.5)
          .to(card, { rotationX: 0, scale: 1, duration: 2.7, ease: "power2.out" }, 2.7)
          .to({ v: 0 }, { v: 1, duration: 2.7, ease: "power3.inOut", onUpdate(this: gsap.core.Tween) { lift = this.ratio; gsap.set(rig, { y: drop * lift }); } }, 2.5)
          .to(".tr-beam", { opacity: 0.3, duration: 1.6 }, 4.2)
          .to(".tr-halo", { opacity: 0.6, duration: 1.6 }, 4.2)
          .to(text, { opacity: 1, y: 0, duration: 0.9, stagger: 0.28 }, 4.7)
          .to(names, { "--cut": 1, duration: 1.7, stagger: 0.75, ease: "power1.inOut" }, 4.9);
        if (calm) tl.progress(1);
      };
      gsap.set(card, { yPercent: 103, rotationX: calm ? 0 : -14, scale: 0.8 });
      gsap.set(text, { opacity: 0, y: 8 });
      gsap.set(names, { "--cut": 0 });
      gsap.to(".tr-unlock, .tr-hole", { opacity: 0, duration: 0.5 });
      if (calm) { gsap.set(".ch-obase", { opacity: 1 }); void wait.then(() => !dead && open()); return; }
      const turn = gsap.timeline({
        onComplete: () => { gsap.set(".ch-obase", { opacity: 1 }); void wait.then(() => { if (!dead) ctx.add(open); }); },
      });
      turn
        .to(key, { x: g.x - r.x, y: g.y - r.y, rotation: 0, scale: 0.92, duration: 0.65, ease: "power3.out" }, 0)
        .to(tassel, { rotation: 0, y: 0, duration: 0.6, overwrite: true }, 0)
        .to(key, { rotationY: -62, duration: 0.7, ease: "power2.inOut" }, 0.45)
        .to(release, { a: 1, duration: 0.55, ease: "power2.in", onUpdate: () => key.style.setProperty("--in", String(release.a)) }, 1.15)
        .to(".tr-key-body, .tr-tassel", { x: -inDepth, duration: 0.55, ease: "power2.in" }, 1.15)
        .to(key, { rotationX: 88, duration: 0.95, ease: "power2.inOut" }, 1.85)
        .to(".ch-lock", { filter: "brightness(1.45)", duration: 0.25, yoyo: true, repeat: 1 }, 2.6)
        .to(rig, { y: -2, duration: 0.06, yoyo: true, repeat: 3 }, 2.72);
    });
  }

  function finish() {
    if (dead) return;
    opened = true;
    key.hidden = true;
    lift = 1;
    on.opened();
  }

  /* ---------- the sections below ---------- */
  function scenes() {
    if (dead) return;
    layVine();
    if (!calm) ctx.add(() => {
      const scrub = (trigger: string, start = "top top", end = "bottom bottom") =>
        gsap.timeline({ defaults: { ease: "none" }, scrollTrigger: { trigger: $(trigger), start, end, scrub: 0.6 } });

      // 02 -> 03: the camera goes down into the emerald velvet of the chest
      scrub(".tr-hero")
        .to(card, { yPercent: 34, scale: 0.86, duration: 0.55, ease: "power1.in" }, 0)
        .to(".tr-card-slot", { opacity: 0, duration: 0.3 }, 0.24)
        .to(rig, { scale: 3.4, duration: 1, ease: "power2.in" }, 0)
        .to(".tr-hall", { scale: 1.25, duration: 1, ease: "power1.in" }, 0)
        .to(".tr-scene", { opacity: 0, duration: 0.34 }, 0.66);

      // 03: the clasps part, the doors swing, the letter comes forward
      scrub(".tr-letter-track", "top 55%")
        .from(".tr-coffer", { scale: 0.8, opacity: 0, rotationX: 24, duration: 0.24, ease: "power1.out" }, 0)
        .to(".tr-door.is-l .tr-clasp", { xPercent: -62, rotation: -16, duration: 0.2 }, 0.27)
        .to(".tr-door.is-r .tr-clasp", { xPercent: 62, rotation: 16, duration: 0.2 }, 0.27)
        .to(".tr-door.is-l", { rotationY: -118, duration: 0.36, ease: "power1.inOut" }, 0.38)
        .to(".tr-door.is-r", { rotationY: 118, duration: 0.36, ease: "power1.inOut" }, 0.38)
        .set(".tr-door", { visibility: "hidden" }, 0.74)
        .from(".tr-letter", { scale: 0.88, y: 26, duration: 0.34, ease: "power1.out" }, 0.42)
        .from(".tr-emboss", { opacity: 0, scale: 1.25, duration: 0.14 }, 0.68)
        .to(".tr-coffer", { scale: 1.02, duration: 0.1 }, 0.9);

      // 04: two medallions, one ornament
      const side = matchMedia("(min-aspect-ratio: 1/1)").matches;
      const flip = side ? { rotation: 0 } : { rotation: 90 };
      gsap.set(".tr-inf", flip);
      scrub(".tr-pair-track", "top 70%")
        .from(".is-bride", { xPercent: -125, rotationY: 65, rotation: -30, duration: 0.5, ease: "power2.out" }, 0.05)
        .from(".is-groom", { xPercent: 125, rotationY: -65, rotation: 30, duration: 0.5, ease: "power2.out" }, 0.05)
        .fromTo(".tr-inf", { scale: 0, rotation: flip.rotation - 90, opacity: 0 }, { scale: 1, rotation: flip.rotation, opacity: 1, duration: 0.2, ease: "back.out(1.6)" }, 0.55)
        .from(".tr-cameo-text", { opacity: 0, duration: 0.16 }, 0.5)
        .to({}, { duration: 0.2 });

      // 05: the hands travel to the auspicious hour, 10:52
      gsap.from(".tr-time > h2, .tr-plaque p", { opacity: 0, duration: 1.2, scrollTrigger: { trigger: $(".tr-time"), start: "top 60%" } });
      gsap.from(".tr-clock", { scale: 0.82, rotationX: 28, ease: "none", scrollTrigger: { trigger: $(".tr-time"), start: "top bottom", end: "top 12%", scrub: 0.6 } });
      gsap.fromTo(".is-hour", { rotation: -34 }, { rotation: 326, duration: 3.4, ease: "power3.inOut", scrollTrigger: { trigger: $(".tr-clock"), start: "top 55%" } });
      gsap.fromTo(".is-min", { rotation: -48 }, { rotation: 312 + 1080, duration: 3.4, ease: "power3.inOut", scrollTrigger: { trigger: $(".tr-clock"), start: "top 55%" } });
      gsap.from(".tr-gem", { opacity: 0, y: 26, rotationX: 70, stagger: 0.12, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: $(".tr-gems"), start: "top 92%" } });

      // 06: the path is lit as you walk it; each keepsake leaves its compartment when the light arrives
      gsap.fromTo(".v-gold, .v-lit", { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none", scrollTrigger: { trigger: $(".tr-road"), start: "top 62%", end: "bottom 62%", scrub: 0.5 } });
      $$(".tr-event").forEach((el) => {
        const node = $(".tr-node", el);
        gsap.timeline({ scrollTrigger: { trigger: node, start: "top 74%" } })
          .from($(".tr-well", el), { scaleX: 0, duration: 0.55, ease: "power3.out" }, 0)
          .from($(".tr-lip", el), { scaleX: 0, duration: 0.55, ease: "power3.out" }, 0)
          .from($(".tr-lift img", el), { yPercent: 104, rotationY: 28, duration: 1.35, ease: "power3.out" }, 0.3)
          .from($(".tr-when", el), { opacity: 0, y: 14, duration: 0.8 }, 0.75);
        gsap.fromTo(node, { "--on": 0 }, { "--on": 1, duration: 0.6, scrollTrigger: { trigger: node, start: "top 62%", toggleActions: "play none none reverse" } });
      });

      // 07: the casket opens and the palace stands up inside it
      scrub(".tr-palace-track", "top 60%")
        .from(".tr-casket", { scale: 0.84, duration: 0.25 }, 0)
        .to(".tr-casket-lid", { rotationX: 112, duration: 0.42, ease: "power1.inOut" }, 0.22)
        .set(".tr-casket-lid", { visibility: "hidden" }, 0.6)
        .from(".tr-model", { rotationX: -78, scale: 0.7, duration: 0.42, ease: "power2.out" }, 0.34)
        .from(".tr-model img", { scale: 1.3, duration: 0.5 }, 0.34)
        .from(".tr-palace address, .tr-compass", { opacity: 0, y: 14, duration: 0.14, stagger: 0.05 }, 0.68)
        .to({}, { duration: 0.1 });

      // 08
      gsap.from(".tr-parchment", { rotationX: 22, y: 90, ease: "none", scrollTrigger: { trigger: $(".tr-rsvp"), start: "top bottom", end: "top 25%", scrub: 0.6 } });

      // 09
      const end = scrub(".tr-end", "top 65%", "bottom bottom");
      end.from(".tr-end-chest", { scale: 0.86, duration: 0.6 }, 0)
        .from(".is-lit, .tr-ring-glow", { opacity: 0, duration: 0.7 }, 0.3)
        .from(".tr-rings", { yPercent: 34, duration: 0.7, ease: "power1.out" }, 0.1);
      gsap.from(".tr-end blockquote, .tr-end p", { opacity: 0, y: 12, stagger: 0.3, duration: 1.1, scrollTrigger: { trigger: $(".tr-end blockquote"), start: "top 94%" } });
    });
    ScrollTrigger.refresh();
    // lazy pictures all have reserved sizes, but fonts can still move things
    void document.fonts?.ready.then(() => { if (!dead) refresh(); });
  }

  /** Draws the path through the gem beside every event. */
  function layVine() {
    const road = $(".tr-road");
    const box = road.getBoundingClientRect();
    if (!box.height) return;
    const pts = $$(".tr-node").map((n) => {
      let x = n.offsetWidth / 2, y = n.offsetHeight / 2;
      for (let e: HTMLElement | null = n; e && e !== road; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
      return [x, y];
    });
    const all = [[road.offsetWidth / 2, 0], ...pts, [road.offsetWidth / 2, road.offsetHeight]];
    let d = `M${all[0]}`;
    for (let i = 1; i < all.length; i++) {
      const [x0, y0] = all[i - 1], [x1, y1] = all[i], h = (y1 - y0) * 0.5;
      d += ` C${x0},${y0 + h} ${x1},${y1 - h} ${x1},${y1}`;
    }
    $(".tr-vine").setAttribute("viewBox", `0 0 ${road.offsetWidth} ${road.offsetHeight}`);
    road.querySelectorAll("path").forEach((p) => { p.setAttribute("d", d); p.setAttribute("pathLength", "1"); });
  }

  let width = innerWidth;
  const refresh = () => {
    if (dead) return;
    measure();
    if (opened) { layVine(); ScrollTrigger.refresh(); }
  };
  let later = 0;
  const onResize = () => {
    // a phone's address bar sliding away changes the height only; nothing needs to move for that
    if (innerWidth === width && matchMedia("(pointer: coarse)").matches) return;
    width = innerWidth;
    clearTimeout(later);
    later = window.setTimeout(refresh, 120);
  };
  addEventListener("resize", onResize);
  off.push(() => removeEventListener("resize", onResize));

  /* ---------- gold dust ---------- */
  if (!calm) off.push(motes($<HTMLCanvasElement>(".tr-motes")));

  /* ---------- begin ---------- */
  measure();
  gsap.set(key, { rotation: -5, transformPerspective: 1100 });
  gsap.set(card, { yPercent: 103, scale: 0.8, transformPerspective: 1400 });
  raise(0);
  const first = $$(".tr-hall img, .ch-lid, .ch-base, .ch-lock, .tr-key img").map((i) => ready(i as HTMLImageElement));
  void Promise.race([Promise.all(first), new Promise((r) => setTimeout(r, 12_000))]).then(() => {
    if (dead) return;
    measure();
    busy = false;
    on.ready();
    if (!calm) idle.play();
  });

  return {
    scenes,
    refresh,
    destroy() {
      dead = true;
      clearTimeout(later);
      off.forEach((f) => f());
      gsap.killTweensOf([place, key, tassel]);
      ctx.revert();
    },
  };
}

/** Waits for a picture, asking again twice if a weak signal dropped it. Never rejects. */
async function ready(img: HTMLImageElement) {
  for (let i = 0; i < 3; i++) {
    try { await img.decode(); return; } catch {
      if (img.complete && img.naturalWidth) return;
      await new Promise((r) => setTimeout(r, 600 * (i + 1)));
      const src = img.getAttribute("src")!.split("?")[0];
      img.src = `${src}?retry=${i + 1}`;
    }
  }
}

function motes(cv: HTMLCanvasElement) {
  const g = cv.getContext("2d")!;
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  let W = 0, H = 0, raf = 0, last = 0;
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size();
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const dg = dot.getContext("2d")!;
  const gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,240,190,1)"); gr.addColorStop(0.25, "rgba(248,205,110,.65)"); gr.addColorStop(1, "rgba(240,180,70,0)");
  dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
  const all = Array.from({ length: innerWidth < 700 ? 16 : 30 }, () => ({ x: Math.random(), y: Math.random(), s: 3 + Math.random() * 7, v: 0.006 + Math.random() * 0.014, p: Math.random() * 6.3 }));
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    if (now - last < 32) return; // half rate is plenty for dust
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    for (const m of all) {
      m.y -= m.v * dt * 1.6; m.p += dt * 0.7;
      if (m.y < -0.03) { m.y = 1.03; m.x = Math.random(); }
      g.globalAlpha = 0.18 + 0.4 * (0.5 + 0.5 * Math.sin(m.p * 1.9));
      g.drawImage(dot, m.x * W + Math.sin(m.p) * 14, m.y * H, m.s, m.s);
    }
  };
  const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  vis();
  document.addEventListener("visibilitychange", vis);
  addEventListener("resize", size);
  return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", vis); removeEventListener("resize", size); };
}
