import gsap from "gsap";

/** One leaf in the air: a row of narrow strips, each hinged on the last, so the paper bends as it turns. */
type Leaf = { root: HTMLElement; bend(q: number): void };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const el = (cls: string, parent?: HTMLElement) => { const d = document.createElement("div"); d.className = cls; parent?.append(d); return d; };

/** What is printed on a page, without the things that stand up from it. */
function print(src: HTMLElement | null) {
  if (!src) return el("bk-paper");
  const c = src.cloneNode(true) as HTMLElement; c.setAttribute("aria-hidden", "true"); c.dataset.v = "all"; c.classList.remove("is-on");
  c.querySelectorAll("[data-pop], canvas, audio, .bk-dove, .bk-pen, [data-late].bk-portal").forEach((n) => ((n as HTMLElement).style.cssText = "visibility:hidden"));
  c.querySelectorAll("[id]").forEach((n) => n.removeAttribute("id")); c.inert = true; return c;
}

function makeLeaf(host: HTMLElement, box: { x: number; y: number; w: number; h: number }, front: HTMLElement | null, back: HTMLElement | null, n: number): Leaf {
  const root = el("bk-leaf", host); Object.assign(root.style, { left: `${box.x}px`, top: `${box.y}px`, height: `${box.h}px` });
  const sw = box.w / n, strips: { s: HTMLElement; f: HTMLElement; b: HTMLElement }[] = [];
  const pf = print(front), pb = print(back); let into = root;
  for (let i = 0; i < n; i++) {
    const s = el("bk-strip", into); s.style.left = i ? `${sw}px` : "0"; s.style.width = `${sw}px`;
    const faces = ([["f", pf, -i * sw], ["b", pb, -(box.w - (i + 1) * sw)]] as const).map(([k, p, x]) => {
      const f = el(`bk-face is-${k}`, s), c = i === n - 1 ? p : (p.cloneNode(true) as HTMLElement); f.style.width = `${sw + 1.2}px`; c.inert = true;
      const hold = el("bk-hold", f); Object.assign(hold.style, { left: `${k === "b" ? x + 1.2 : x}px`, width: `${box.w}px`, height: `${box.h}px` }); hold.append(c);
      return el("bk-shade", f);
    });
    strips.push({ s, f: faces[0], b: faces[1] }); into = s;
  }
  return {
    root,
    bend(q) {
      const lift = Math.sin(Math.PI * q), hinge = -180 * q + 34 * lift, each = (-68 * lift) / (n - 1); let a = 0;
      strips.forEach(({ s, f, b }, i) => {
        const r = i ? each : hinge; a += r; s.style.transform = `rotateY(${r}deg)`;
        const dark = (x: number, s: number) => clamp((1 - s * Math.cos((x * Math.PI) / 180)) * 0.36), p = i ? a - r / 2 : a, n2 = i < n - 1 ? a + each / 2 : a;
        // the shade runs on from strip to strip, so the paper reads as one curve
        f.style.background = `linear-gradient(90deg, rgb(96 60 16 / ${dark(p, 1)}), rgb(96 60 16 / ${dark(n2, 1)}))`; b.style.background = `linear-gradient(270deg, rgb(96 60 16 / ${dark(p, -1)}), rgb(96 60 16 / ${dark(n2, -1)}))`;
      });
      root.style.setProperty("--lift", String(lift));
    },
  };
}

export type Turner = ReturnType<typeof createTurner>;

export function createTurner(book: HTMLElement, o: {
  sheet: (i: number) => HTMLElement | null; mount: (i: number) => void; settled: (i: number) => void; count: number; single: () => boolean; calm: () => boolean;
}) {
  let cur = 0, run: { to: number; p: number; set(p: number): void; done(ok: boolean): void } | null = null, flying: gsap.core.Tween | null = null, held = false;
  const show = (i: number, v: string) => { const s = o.sheet(i); if (s) s.dataset.v = v; };
  const settle = (i: number) => { book.querySelectorAll<HTMLElement>(".bk-sheet").forEach((s) => { if (!s.closest(".bk-leaf")) s.dataset.v = ""; }); cur = i; show(i, "all"); };

  function begin(to: number) {
    o.mount(to);
    const A = o.sheet(cur)!, B = o.sheet(to)!, fwd = to > cur, one = o.single(), low = fwd ? A : B, high = fwd ? B : A;
    const half = (s: HTMLElement, k: string) => s.querySelector<HTMLElement>(`:scope > .bk-half.is-${k}`);
    const r = low.getBoundingClientRect(), k = r.width / low.offsetWidth || 1, w = low.offsetWidth, h = low.offsetHeight; void k;
    const box = one ? { x: low.offsetLeft, y: low.offsetTop, w, h } : { x: low.offsetLeft + w / 2, y: low.offsetTop, w: w / 2, h };
    A.dispatchEvent(new Event("still"));
    const pops = [...A.querySelectorAll<HTMLElement>("[data-pop]")].filter((p) => p.offsetParent !== null);
    const late = { amount: 0.18, from: "end" as const }, fold = gsap.timeline({ paused: true }).to(pops, { rotationX: 90, transformOrigin: "50% 100%", duration: 0.5, stagger: late, ease: "power2.in" }, 0).to(pops, { opacity: 0, duration: 0.14, stagger: late }, 0.36);
    const birds = gsap.to([...A.querySelectorAll<HTMLElement>(".bk-dove, .bk-pen, .bk-portal")], { opacity: 0, duration: 0.4, paused: true });
    const leaf = makeLeaf(book, box, one ? low : half(low, "b"), one ? null : half(high, "a"), one ? 12 : 14), cast = el("bk-cast", book);
    leaf.root.style.visibility = "hidden"; let up = false;
    const set = (p: number) => {
      run!.p = p; fold.progress(clamp(p / 0.24)); birds.progress(clamp(p / 0.2));
      const q = clamp((p - 0.17) / 0.83), air = q > 0;
      if (air !== up) {
        up = air; leaf.root.style.visibility = air ? "visible" : "hidden";
        if (!air) { show(to, ""); A.dataset.v = "all"; } else if (one) { low.dataset.v = ""; high.dataset.v = "all"; } else { low.dataset.v = "a"; high.dataset.v = "b"; }
      }
      const e = fwd ? q : 1 - q; leaf.bend(e); cast.style.opacity = String(Math.sin(Math.PI * e) * 0.6); cast.style.setProperty("--at", String(e));
    };
    const done = (ok: boolean) => {
      flying = null; run = null; leaf.root.remove(); cast.remove();
      if (ok) { settle(to); o.settled(to); fold.kill(); birds.kill(); gsap.set(birds.targets(), { clearProps: "opacity" }); gsap.set(pops, { clearProps: "transform,transformOrigin,opacity" }); }
      else { settle(cur); fold.progress(0).kill(); birds.progress(0).kill(); A.dispatchEvent(new Event("go")); }
    };
    run = { to, p: 0, set, done }; set(0);
  }
  const glide = (ok: boolean, dur: number, ease: string) => { const r = run!, s = { p: r.p }; held = false; flying = gsap.to(s, { p: ok ? 1 : 0, duration: dur, ease, onUpdate: () => r.set(s.p), onComplete: () => r.done(ok) }); };

  return {
    get cur() { return cur; }, get busy() { return !!run; }, settle,
    go(to: number) {
      if (run || to === cur || to < 0 || to >= o.count) return;
      if (o.calm()) { o.mount(to); settle(to); o.settled(to); return; }
      begin(to); glide(true, 1.75, "sine.inOut");
    },
    /** The page follows the finger. dx is how far it has gone, negative towards the left. */
    drag(dx: number, width: number) {
      if (flying || o.calm()) return;
      if (!run) { const to = cur + (dx < 0 ? 1 : -1); if (to < 0 || to >= o.count) return; begin(to); held = true; }
      if (held && run) { const f = run.to > cur ? -dx : dx; run.set(clamp(f / (width * 0.95), 0.001, 0.98)); }
    },
    drop(v: number) { if (!held || !run) return; const f = run.to > cur ? -v : v; const ok = run.p > 0.33 || f > 0.35; glide(ok, ok ? 0.35 + 1.0 * (1 - run.p) : 0.6, ok ? "sine.out" : "power2.out"); },
    end() { flying?.kill(); if (run) run.done(false); },
  };
}
