import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "react-router-dom";
import gsap from "gsap";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { air } from "./air";
import { CHAPTERS, PHOTOS, SONG, WEDDING as w } from "./details";
import { Album, Clock, Dove, Ever, Guestbook, Hearts, Journey, Letter, Matrimony, Pair, Reception, Road, Tales, Verse } from "./sheets";
import { createTurner, type Turner } from "./turn";
import "./book.css";

const SHEETS = [Verse, Hearts, Letter, Pair, ...Tales, Album, Clock, Journey, Matrimony, Road, Reception, Guestbook, Ever];
const FONTS = "https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,500;0,600;1,500&family=Petit+Formal+Script&display=swap";
const single = () => matchMedia("(max-aspect-ratio: 1/1)").matches;
/** Where the page lies in the picture of the closed book. */
const QUAD = { x: 0.145, y: 0.0166, w: 0.789, h: 0.826 };

/** How small the closed book waits, before the touch brings it to full size. */
const REST = 0.72;

function Gallery({ at, onClose }: { at: number; onClose: () => void }) {
  const [i, setI] = useState(at), dlg = useRef<HTMLDialogElement>(null), img = useRef<HTMLImageElement>(null), x0 = useRef<number | null>(null);
  const go = (d: number) => {
    const to = (i + d + PHOTOS.length) % PHOTOS.length;
    gsap.to(img.current, { x: -d * 90, rotationY: d * 26, opacity: 0, duration: 0.24, ease: "power2.in", onComplete: () => { flushSync(() => setI(to)); gsap.fromTo(img.current, { x: d * 110, rotationY: -d * 26, opacity: 0 }, { x: 0, rotationY: 0, opacity: 1, duration: 0.45, ease: "power3.out" }); } });
  };
  useEffect(() => { const d = dlg.current!; d.showModal(); gsap.fromTo(img.current, { scale: 0.5, rotationX: -50 }, { scale: 1, rotationX: 0, duration: 0.7, ease: "back.out(1.3)" }); return () => d.close(); }, []);
  return (
    <dialog ref={dlg} className="bk-gallery" onClose={onClose} onClick={(e) => { if (e.target === dlg.current) onClose(); }} aria-label="Photographs"
      onKeyDown={(e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); }}
      onPointerDown={(e) => { x0.current = e.clientX; }} onPointerUp={(e) => { const d = e.clientX - (x0.current ?? e.clientX); x0.current = null; if (Math.abs(d) > 40) go(d < 0 ? 1 : -1); }}>
      <img ref={img} src={PHOTOS[i].src} alt={PHOTOS[i].alt} draggable={false} />
      <button type="button" className="x" onClick={onClose} aria-label="Close">×</button>
      <button type="button" className="p" onClick={() => go(-1)} aria-label="Previous photograph">‹</button><button type="button" className="n" onClick={() => go(1)} aria-label="Next photograph">›</button>
    </dialog>
  );
}

export function Book() {
  const [params] = useSearchParams(), guest = (params.get("to") || "").trim().slice(0, 60);
  const [phase, setPhase] = useState<"loading" | "closed" | "opening" | "open" | "closing">("loading"), [cur, setCur] = useState(-1), [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  const [read, setRead] = useState(false), [list, setList] = useState(false), [photo, setPhoto] = useState<number | null>(null), [music, setMusic] = useState(false), [calm, setCalm] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  const root = useRef<HTMLDivElement>(null), book = useRef<HTMLDivElement>(null), tome = useRef<HTMLDivElement>(null), turner = useRef<Turner | null>(null), song = useRef<HTMLAudioElement>(null), dust = useRef<HTMLCanvasElement>(null);
  const live = useRef({ phase, calm, busy: false }); live.current.phase = phase; live.current.calm = calm;

  useEffect(() => {
    const html = document.documentElement, title = document.title; html.classList.add("bk-page"); document.title = `${w.bride} & ${w.groom} | The Book of Divine Love`;
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]'), was = theme?.content; if (theme) theme.content = "#cdaa78";
    const l = document.createElement("link"); l.rel = "stylesheet"; l.href = FONTS; document.head.append(l);
    const mq = matchMedia("(prefers-reduced-motion: reduce)"), f = () => setCalm(mq.matches); mq.addEventListener("change", f);
    let off = false; const get = (n: string) => new Promise<void>((ok) => { const i = new Image(); i.onload = () => { i.decode?.().then(() => ok(), () => ok()); }; i.onerror = () => ok(); i.src = `/book/${n}.webp`; });
    const need = Promise.all([`cover-${single() ? "t" : "m"}`, `base-${single() ? "t" : "m"}`, "page", "s-nave-b"].map(get)), type = Promise.race([new Promise<void>((ok) => { l.onload = () => { Promise.all([document.fonts.load("20px 'Petit Formal Script'"), document.fonts.load("500 20px 'EB Garamond'")]).then(() => ok(), () => ok()); }; l.onerror = () => ok(); }), new Promise<void>((ok) => setTimeout(ok, 3500))]);
    Promise.all([need, type]).then(() => { if (!off) setPhase("closed"); });
    return () => { off = true; html.classList.remove("bk-page"); document.title = title; if (theme && was) theme.content = was; l.remove(); mq.removeEventListener("change", f); };
  }, []);
  useEffect(() => { if (!calm && dust.current) return air(dust.current); }, [calm]);

  useLayoutEffect(() => {
    const b = book.current!; const t = turner.current = createTurner(b, {
      count: SHEETS.length, single, calm: () => live.current.calm, sheet: (i) => b.querySelector<HTMLElement>(`.bk-sheet[data-n="${i}"]`),
      mount: (i) => flushSync(() => setSeen((s) => (s.has(i) ? s : new Set(s).add(i)))),
      settled: (i) => { flushSync(() => setCur(i)); b.style.setProperty("--read", String(i / (SHEETS.length - 1))); },
    });
    t.settle(0); return () => t.end();
  }, []);
  // the neighbours are made ready while a spread is being read
  useEffect(() => { if (cur < 0) return; const id = setTimeout(() => setSeen((s) => new Set([...s, Math.min(cur + 1, SHEETS.length - 1), Math.max(cur - 1, 0)])), 1200); return () => clearTimeout(id); }, [cur]);

  /** The cover lifts, the book comes to meet the reader, and the real pages take over from the picture. */
  function opening() {
    const b = book.current!, tm = tome.current!, s = b.querySelector<HTMLElement>('.bk-sheet[data-v="all"]')!; // a second reading starts from an untouched book
    gsap.set([b, tm, ...tm.children, ...tm.querySelectorAll(".bk-base"), ".bk-birds", ".bk-nave"], { clearProps: "transform,transformOrigin,clipPath,opacity,visibility" });
    const T = { x: tm.offsetLeft, y: tm.offsetTop, w: tm.offsetWidth, h: tm.offsetHeight }, one = single(), W = b.offsetWidth, H = b.offsetHeight;
    const pw = one ? s.offsetWidth : s.offsetWidth / 2, px = s.offsetLeft + (one ? 0 : pw), py = s.offsetTop, qw = T.w * QUAD.w, qx = T.x + T.w * QUAD.x, qy = T.y + T.h * QUAD.y, k = qw / pw, z = 1 / k, zy = one ? z : s.offsetHeight / (T.h * QUAD.h);
    const q = (c: string) => tm.querySelectorAll(c), clip = `inset(${py}px ${W - px - pw}px ${Math.max(0, H - py - (T.h * QUAD.h) / k)}px ${px}px)`, wide = "inset(-60px -60px -60px -60px)";
    return gsap.timeline({ paused: true })
      .set(b, { transformOrigin: "0 0", x: qx - px * k - b.offsetLeft, y: qy - py * k - b.offsetTop, scale: k, clipPath: clip, autoAlpha: 0 }, 0).set(tm, { transformOrigin: "0 0" }, 0)
      .fromTo(tm, { x: (T.w * (1 - REST)) / 2, y: (T.h * (1 - REST)) / 2, scale: REST }, { x: 0, y: 0, scale: 1, duration: 1.1, ease: "power2.inOut" }, 0)
      .to(q(".bk-touch, .bk-mark"), { autoAlpha: 0, duration: 0.4 }, 0)
      .fromTo(q(".bk-glow"), { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1.15, duration: 1, ease: "sine.out" }, 0)
      .to(q(".bk-lid"), { rotationY: -174, duration: 2.5, ease: "power2.inOut" }, 1)
      .to(q(".bk-glow"), { opacity: 0, duration: 0.5 }, 1.5)
      .to(b, { autoAlpha: 1, duration: 0.5 }, 2.05)
      .to(q(".bk-base"), { opacity: 0, duration: 0.7 }, 2.5)
      .to(b, { x: 0, y: 0, scale: 1, duration: 1.9, ease: "power2.inOut" }, 2.1).to(b, { clipPath: one ? wide : `inset(-60px -60px -60px ${px}px)`, duration: 1.5, ease: "power2.inOut" }, 2.4)
      .to(tm, { x: px + b.offsetLeft - (T.x + T.w * QUAD.x * z), y: py + b.offsetTop - (T.y + T.h * QUAD.y * zy), scaleX: z, scaleY: zy, duration: 1.9, ease: "power2.inOut" }, 2.1)
      .set(b, { clipPath: wide }, 3.95).to(tm, { autoAlpha: 0, duration: 0.45 }, 3.9)
      .to(".bk-birds", { opacity: 0, duration: 0.8 }, 3).to(".bk-nave", { opacity: 0.35, duration: 1.6 }, 2.4).fromTo(".bk-tag", { scaleY: 0, transformOrigin: "50% 0%" }, { scaleY: 1, duration: 1.1, ease: "back.out(1.6)" }, 3.7);
  }
  const play = () => song.current?.play().then(() => setMusic(true)).catch(() => {});
  function open() {
    if (phase !== "closed") return; play(); turner.current!.settle(0); book.current!.style.setProperty("--read", "0");
    const done = () => { gsap.set(book.current, { clearProps: "transform,clipPath" }); flushSync(() => { setPhase("open"); setCur(0); }); };
    if (calm) { done(); return; }
    setPhase("opening"); opening().eventCallback("onComplete", done).play();
  }
  function close() {
    if (phase !== "open" || turner.current?.busy) return; setRead(true);
    if (calm) { setCur(-1); setPhase("closed"); return; }
    setPhase("closing"); const pops = [...book.current!.querySelectorAll<HTMLElement>('.bk-sheet[data-v="all"] [data-pop]')];
    gsap.to(pops, { rotationX: 90, opacity: 0, transformOrigin: "50% 100%", duration: 0.7, stagger: 0.1, ease: "power2.in", onComplete: () => {
      flushSync(() => setCur(-1)); gsap.set(pops, { clearProps: "transform,transformOrigin,opacity" });
      const tl = opening(); tl.progress(1).eventCallback("onReverseComplete", () => { gsap.set([book.current, tome.current], { clearProps: "transform,transformOrigin,clipPath,opacity,visibility" }); flushSync(() => setPhase("closed")); }).reverse();
    } });
  }

  const go = (to: number) => { if (live.current.phase === "open") turner.current!.go(to); };
  useEffect(() => {
    const el = root.current!; let sum = 0, quiet = 0, p: { id: number; x: number; y: number; t: number; on: boolean; lx: number; lt: number; v: number } | null = null;
    const ok = () => live.current.phase === "open" && !document.querySelector("dialog[open]");
    const wheel = (e: WheelEvent) => { if (!ok()) return; const now = performance.now(); if (now < quiet) return; sum = Math.sign(e.deltaY) === Math.sign(sum) ? sum + e.deltaY : e.deltaY; if (Math.abs(sum) > 70) { go(turner.current!.cur + (sum > 0 ? 1 : -1)); sum = 0; quiet = now + 2000; } };
    const key = (e: KeyboardEvent) => { if (!ok() || (e.target as HTMLElement).closest("input,textarea,select")) return; const d = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key]; if (d) go(turner.current!.cur + d); };
    const down = (e: PointerEvent) => { if (!ok() || !e.isPrimary || (e.target as HTMLElement).closest("input,textarea,select,.bk-list")) return; if (e.pointerType === "mouse" && (e.button || (e.target as HTMLElement).closest("p,h1,h2,h3,address,blockquote,cite"))) return; p = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, on: false, lx: e.clientX, lt: e.timeStamp, v: 0 }; };
    const wide = () => { const s = el.querySelector<HTMLElement>('.bk-sheet[data-v="all"], .bk-sheet'); return (s?.offsetWidth || innerWidth) * (single() ? 1 : 0.9); };
    const move = (e: PointerEvent) => { if (!p || e.pointerId !== p.id) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (!p.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { p = null; return; } if (Math.abs(dx) < 10) return; p.on = true; el.setPointerCapture(p.id); el.classList.add("is-drag"); getSelection()?.removeAllRanges(); } if (e.timeStamp > p.lt) { p.v = p.v * 0.5 + ((e.clientX - p.lx) / (e.timeStamp - p.lt)) * 0.5; p.lx = e.clientX; p.lt = e.timeStamp; } turner.current!.drag(dx, wide()); };
    const up = (e: PointerEvent) => { if (!p || e.pointerId !== p.id) return; el.classList.remove("is-drag"); if (p.on) { turner.current!.drop(p.v); const eat = (c: Event) => { c.stopPropagation(); c.preventDefault(); }; el.addEventListener("click", eat, { capture: true, once: true }); setTimeout(() => el.removeEventListener("click", eat, true), 60); } p = null; };
    let ww = innerWidth; const size = () => { if (innerWidth !== ww) { ww = innerWidth; turner.current!.end(); } };
    el.addEventListener("wheel", wheel, { passive: true }); addEventListener("keydown", key); el.addEventListener("pointerdown", down); el.addEventListener("pointermove", move); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); addEventListener("resize", size);
    return () => { el.removeEventListener("wheel", wheel); removeEventListener("keydown", key); el.removeEventListener("pointerdown", down); el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); removeEventListener("resize", size); };
  }, []);
  const toggle = () => { if (music) { song.current?.pause(); setMusic(false); } else play(); };

  return (
    <div ref={root} className={`bk ${calm ? "is-calm" : ""}`} data-phase={phase}>
      <audio ref={song} src={SONG} loop preload="none" />
      <div className="bk-air-back" aria-hidden="true"><div className="bk-nave" /><i className="bk-beam a" /><i className="bk-beam b" /><i className="bk-glass" /></div>

      <main ref={book} className="bk-book" inert={phase !== "open"}>
        <div className="bk-board" aria-hidden="true" /><div className="bk-block" aria-hidden="true" /><div className="bk-facing" aria-hidden="true" />
        {SHEETS.map((S, i) => seen.has(i) && <S key={i} on={cur === i} calm={calm} guest={guest} close={close} look={setPhoto} />)}
        <button type="button" className="bk-corner next" tabIndex={-1} aria-hidden="true" onClick={() => go(turner.current!.cur + 1)} disabled={cur >= SHEETS.length - 1} />
      </main>

      <nav className="bk-bar" aria-label="Pages" hidden={phase !== "open"}>
        <button type="button" onClick={() => go(turner.current!.cur - 1)} disabled={cur <= 0}><ArrowLeft aria-hidden="true" />Previous Page</button>
        <span className="bk-count-at" aria-live="polite">{Math.max(cur, 0) + 1} / {SHEETS.length}</span>
        <button type="button" onClick={() => go(turner.current!.cur + 1)} disabled={cur >= SHEETS.length - 1}>Next Page<ArrowRight aria-hidden="true" /></button>
      </nav>

      <div ref={tome} className="bk-tome" hidden={phase === "open"}>
        <picture><source media="(max-aspect-ratio: 1/1)" srcSet="/book/base-t.webp" /><img className="bk-base" src="/book/base-m.webp" alt="" draggable={false} /></picture>
        <span className="bk-mark" aria-hidden="true" />
        <div className="bk-lid"><picture><source media="(max-aspect-ratio: 1/1)" srcSet="/book/cover-t.webp" /><img src="/book/cover-m.webp" alt="A closed ivory wedding book with a golden cross" draggable={false} /></picture><span className="bk-lining bk-paper" /><i className="bk-sweep" /></div>
        <i className="bk-glow" />
        <button type="button" className="bk-open" onClick={open} aria-label="Touch to open our story" />
        <p className="bk-touch">{read ? "Open Our Story Again" : "Touch to Open Our Story"}</p>
      </div>
      <div className="bk-birds" hidden={phase === "open" || calm} aria-hidden="true"><Dove n={1} /><Dove n={2} /></div>
      {!calm && <canvas ref={dust} className="bk-dust" aria-hidden="true" />}

      <button type="button" className="bk-tag" onClick={() => setList(true)} hidden={phase === "loading" || phase === "closed"} aria-label="Chapters"><svg viewBox="0 0 20 28" aria-hidden="true"><path d="M8 0h4v8h8v4h-8v16H8V12H0V8h8z" /></svg></button>
      <button type="button" className={`bk-music ${music ? "is-on" : ""}`} onClick={toggle} hidden={phase !== "open"} aria-label={music ? "Pause music" : "Play music"}><i /><i /><i /></button>
      {list && <div className="bk-list" role="dialog" aria-label="Chapters" onClick={() => setList(false)}><ol>{CHAPTERS.map((c, i) => <li key={c}><button type="button" autoFocus={i === cur} aria-current={i === cur || undefined} onClick={() => go(i)}>{c}</button></li>)}</ol></div>}
      {photo !== null && <Gallery at={photo} onClose={() => setPhoto(null)} />}
    </div>
  );
}
