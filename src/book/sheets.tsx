import { Credit } from "../Credit";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode, type RefObject } from "react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { saveReply } from "../treasure/save";
import { CHAPTERS, EVENTS, PHOTOS, STORY, WEDDING as w } from "./details";
import { paint, type Painting } from "./living";

gsap.registerPlugin(MotionPathPlugin);
gsap.config({ nullTargetWarn: false });

export type SheetProps = { on: boolean; calm: boolean; guest: string; close: () => void; look: (i: number) => void };
const pic = (n: string) => `/book/${n}.webp`;
type Q = (s: string) => HTMLElement[];

/** Plays a spread when it lies open: first everything stands up from the paper, then its own story begins. */
function useScene(on: boolean, calm: boolean, story?: (tl: gsap.core.Timeline, q: Q, root: HTMLElement) => void) {
  const root = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const el = root.current; if (!on || calm || !el) return;
    const q: Q = (s) => [...el.querySelectorAll<HTMLElement>(s)], all: gsap.core.Animation[] = [];
    const ctx = gsap.context(() => {
      const tl = gsap.timeline(); all.push(tl);
      q("[data-pop]").filter((p) => p.offsetParent !== null).forEach((p) => {
        const at = Number(p.dataset.pop || 0);
        tl.set(p, { visibility: "visible" }, at).fromTo(p, { rotationX: 90, transformOrigin: "50% 100%" }, { rotationX: 0, duration: 1.35, ease: "back.out(1.35)" }, at).fromTo(p, { opacity: 0 }, { opacity: 1, duration: 0.22, ease: "none" }, at);
      });
      story?.(tl, q, el);
    }, el);
    const each = (f: (a: gsap.core.Animation) => void) => ctx.getTweens().concat(all as gsap.core.Tween[]).forEach(f);
    const still = () => { each((a) => a.pause()); el.classList.add("is-still"); }, go = () => { all.forEach((a) => a.resume()); ctx.getTweens().forEach((a) => a.resume()); el.classList.remove("is-still"); };
    el.addEventListener("still", still); el.addEventListener("go", go);
    return () => { el.removeEventListener("still", still); el.removeEventListener("go", go); el.classList.remove("is-still"); ctx.revert(); };
  }, [on, calm]); // eslint-disable-line
  return root;
}

/** A painting that moves within itself; the plain picture shows wherever that is not possible. */
function Living({ name, on, focus = [0.5, 0.5], lamp, sun, hand }: { name: string; on: boolean; focus?: [number, number]; lamp?: boolean; sun?: number; hand?: RefObject<Painting | null> }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!on || !cv.current) return;
    // each visit gets a fresh canvas, because a lost one cannot be drawn on again
    const c = document.createElement("canvas"); c.className = "bk-living"; cv.current.after(c);
    const p = paint(c, name, focus, { lamp, sun }); if (hand) hand.current = p;
    return () => { p.stop(); c.remove(); if (hand) hand.current = null; };
  }, [on, name]); // eslint-disable-line
  return <><img className="bk-living" src={pic(`s-${name}`)} alt="" style={{ objectPosition: `${focus[0] * 100}% ${focus[1] * 100}%` }} draggable={false} /><canvas ref={cv} hidden /></>;
}

export function Dove({ n = 1, className = "", style }: { n?: 1 | 2 | 3; className?: string; style?: CSSProperties }) {
  return <span className={`bk-dove d${n} ${className}`} style={style} aria-hidden="true"><i><img src={pic(`dove${n}`)} alt="" /></i><i><img src={pic(`dove${n}`)} alt="" /></i></span>;
}

const at = ([x0, y0, x1, y1]: number[], W: number, H: number): CSSProperties => ({ left: `${(x0 / W) * 100}%`, top: `${(y0 / H) * 100}%`, width: `${((x1 - x0) / W) * 100}%`, height: `${((y1 - y0) / H) * 100}%` });

function Church() {
  const p = (b: number[]) => at(b, 1536, 1024);
  return (
    <div className="bk-church">
      <img src={pic("church")} alt="The church" draggable={false} />
      <img className="cd l" src={pic("cdoor-l")} alt="" style={p([730, 624, 806, 915])} /><img className="cd r" src={pic("cdoor-r")} alt="" style={p([803, 624, 886, 915])} />
      <img src={pic("urn")} alt="" style={p([725, 735, 800, 915])} /><img className="cb" src={pic("cbell")} alt="" style={p([1138, 234, 1204, 322])} />
      <i className="bk-glint" style={{ left: "52%", top: "6%" }} />
    </div>
  );
}
const ringBell = (tl: gsap.core.Timeline, q: Q, t: number) => { tl.fromTo(q(".cb"), { rotation: -13 }, { rotation: 13, transformOrigin: "42% 3%", duration: 0.75, ease: "sine.inOut", yoyo: true, repeat: 60 }, t); };
const openDoors = (tl: gsap.core.Timeline, q: Q, t: number) => { tl.to(q(".cd.l"), { rotationY: -76, transformOrigin: "4% 50%", duration: 2, ease: "power2.inOut" }, t).to(q(".cd.r"), { rotationY: 76, transformOrigin: "96% 50%", duration: 2, ease: "power2.inOut" }, t); };
const fly = (tl: gsap.core.Timeline, d: HTMLElement[], path: { x: string | number; y: string | number }[], dur: number, t: number) => { tl.set(d, { visibility: "visible" }, t).to(d, { motionPath: { path: path as { x: number; y: number }[], curviness: 1.4 }, duration: dur, ease: "sine.inOut" }, t); };

function Sheet({ n, r, cls, a, b, children }: { n: number; r: RefObject<HTMLElement | null>; cls: string; a: ReactNode; b: ReactNode; children?: ReactNode }) {
  return (
    <section ref={r} className={`bk-sheet bk-paper s-${cls}`} data-n={n} aria-label={CHAPTERS[n]}>
      <div className="bk-half is-a bk-paper">{a}<span className="bk-no">{2 * n + 1}</span></div>
      <div className="bk-half is-b bk-paper">{b}<span className="bk-no"><i>{2 * n + 2}</i><b>{n + 1}</b></span></div>
      {children}
    </section>
  );
}
const Head = ({ n }: { n: number }) => <h2 className="bk-head">{CHAPTERS[n]}</h2>;
const Rule = () => <span className="bk-rule" aria-hidden="true"><i /><svg viewBox="0 0 20 28"><path d="M8 0h4v8h8v4h-8v16H8V12H0V8h8z" /></svg><i /></span>;

/* 1 */
export function Verse({ on, calm }: SheetProps) {
  const r = useScene(on, calm, (tl, q) => {
    tl.fromTo(q(".bk-sun"), { scale: 0.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 2.6, ease: "power2.out" }, 0.9);
    openDoors(tl, q, 1.7); ringBell(tl, q, 1.4);
    fly(tl, q(".d1"), [{ x: "-70%", y: "160%" }, { x: "60%", y: "20%" }, { x: "150%", y: "-60%" }, { x: "210%", y: "-20%" }], 6, 1.6);
    fly(tl, q(".d3"), [{ x: "-140%", y: "260%" }, { x: "-20%", y: "120%" }, { x: "90%", y: "60%" }], 7, 2.2);
    tl.to(q(".bk-sun"), { rotation: 4, duration: 6, yoyo: true, repeat: 20, ease: "sine.inOut" }, 3.4);
  });
  return (
    <Sheet n={0} r={r} cls="verse" a={
      <div className="bk-stage"><img className="bk-sun" src={pic("ray")} alt="" /><div className="bk-pop" data-pop="0.1"><Church /></div><Dove n={1} /><Dove n={3} /></div>
    } b={<div className="bk-words"><Head n={0} /><Rule /><blockquote>“What God has joined together, let no one separate.”</blockquote><cite>Matthew 19:6</cite></div>} />
  );
}

/* 2 */
export function Hearts({ on, calm }: SheetProps) {
  const r = useScene(on, calm, (tl, q) => {
    tl.fromTo(q(".bk-pair"), { scale: 1.34, yPercent: 16, transformOrigin: "50% 100%" }, { scale: 1, yPercent: 0, duration: 4.6, ease: "power1.out" }, 0.8);
    tl.to(q(".bk-pair img"), { rotation: 0.7, skewX: -0.5, transformOrigin: "45% 100%", duration: 3.4, yoyo: true, repeat: 40, ease: "sine.inOut" }, 3);
    tl.fromTo(q(".bk-name b"), { "--cut": "0%" }, { "--cut": "100%", duration: 1.5, stagger: 1.1, ease: "power1.inOut" }, 1.2);
    tl.fromTo(q(".bk-amp"), { scale: 0, rotation: -40 }, { scale: 1, rotation: 0, duration: 0.9, ease: "back.out(2)" }, 2.1);
  });
  return (
    <Sheet n={1} r={r} cls="hearts" a={
      <div className="bk-stage">
        <div className="bk-pop bk-arch" data-pop="0.1"><Living name="nave" on={on && !calm} focus={[0.5, 0.72]} /></div>
        <div className="bk-pop bk-front" data-pop="0.45"><div className="bk-pair"><img src={pic("couple")} alt={`${w.bride} and ${w.groom}`} draggable={false} /></div></div>
      </div>
    } b={
      <div className="bk-words">
        <p className="bk-lead">Together with our families</p>
        <h1 className="bk-name"><b>{w.bride}</b><span className="bk-amp">&amp;</span><b>{w.groom}</b></h1>
        <p className="bk-date">{w.date}</p><Rule /><p className="bk-caps">Wedding Invitation</p>
      </div>
    } />
  );
}

/* 3 */
export function Letter({ on, calm, guest }: SheetProps) {
  const name = guest || "Honoured Guest";
  const r = useScene(on, calm, (tl, q) => {
    const to = q(".bk-guest")[0], pen = q(".bk-pen")[0], wide = to.offsetWidth, d = Math.min(4.2, 1.5 + name.length * 0.13), o = { p: 0 };
    const x0 = to.offsetLeft, y0 = to.offsetTop + to.offsetHeight * 0.66;
    tl.set(pen, { visibility: "visible" }, 0.7).fromTo(pen, { x: x0 + wide + 60, y: y0 - 190, rotation: 24 }, { x: x0, y: y0, rotation: 0, transformOrigin: "3% 97%", duration: 1.1, ease: "power2.inOut" }, 0.7)
      .fromTo(o, { p: 0 }, { p: 1, duration: d, ease: "none", onUpdate: () => { const s = o.p * name.length * 6.3; to.style.setProperty("--cut", `${o.p * 101}%`); gsap.set(pen, { x: x0 + wide * o.p, y: y0 + Math.sin(s) * 7, rotation: Math.sin(s * 0.5) * 2.4 }); } }, 1.8)
      .to(pen, { x: x0 + wide * 0.72, y: `+=${to.offsetHeight * 0.55 + 6}`, rotation: 5, duration: 0.5, ease: "power1.inOut" }, ">0.05")
      .to(pen, { x: "+=150", y: "-=230", rotation: 30, duration: 1.2, ease: "power2.in" }, ">").set(pen, { visibility: "hidden" });
    tl.fromTo(q(".bk-stroke path"), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: "power1.inOut" }, 1.8 + d);
    tl.to(q(".bk-silk"), { skewX: 3, y: 5, duration: 2.8, yoyo: true, repeat: 30, ease: "sine.inOut" }, 1);
  });
  useLayoutEffect(() => { if (!on) r.current?.querySelector<HTMLElement>(".bk-guest")?.style.setProperty("--cut", calm ? "101%" : "0%"); }, [on, calm]); // eslint-disable-line
  return (
    <Sheet n={2} r={r} cls="letter" a={
      <div className="bk-stage"><img className="bk-crest" src={pic("crest")} alt="" /><div className="bk-pop bk-spread-only" data-pop="0.2"><img className="bk-blessing" src={pic("pair")} alt="" /></div><img className="bk-silk" src={pic("silk2")} alt="" /></div>
    } b={
      <div className="bk-words">
        <p className="bk-dear">Dear</p>
        <p className="bk-guest" data-late style={{ "--fit": Math.min(1, Math.max(0.6, 14 / name.length)) } as CSSProperties}><span>{name}</span></p>
        <svg className="bk-stroke" viewBox="0 0 300 16" aria-hidden="true"><path pathLength={1} d="M4 9C60 2 90 15 140 8S230 3 296 9" /></svg>
        <p className="bk-letter">With joyful hearts and God’s blessings, we warmly invite you to celebrate the beginning of our forever.</p>
        <p className="bk-sign">{w.bride} &amp; {w.groom}</p>
        <img className="bk-pen" src={pic("pen")} alt="" />
      </div>
    }><div className="bk-pop bk-spray" data-pop="0.5"><img src={pic("spray")} alt="" /></div></Sheet>
  );
}

/* 4 */
const Vow = ({ d }: { d: string }) => <svg className="bk-vow" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={d} /><path className="hi" d={d} /></svg>;
function  Who({ k, name, of, parents }: { k: "bride" | "groom"; name: string; of: string; parents: string[] }) {
  return (
    <>
      <div className={`bk-pop bk-who is-${k}`} data-pop={k === "bride" ? "0.1" : "0.7"}><i className="bk-halo" /><img src={pic(k)} alt={name} draggable={false} /></div>
      <div className="bk-of"><p className="bk-caps">{k === "bride" ? "The Bride" : "The Groom"}</p><h3>{name}</h3><p>{of}</p><p><b>{parents[0]}</b><br />&amp; <b>{parents[1]}</b></p></div>
    </>
  );
}
export function Pair({ on, calm }: SheetProps) {
  const r = useScene(on, calm, (tl, q) => {
    q(".bk-vow").forEach((v, i) => tl.fromTo(v, { clipPath: i ? "inset(-9% 0% -9% 100%)" : "inset(-9% 100% -9% 0%)" }, { clipPath: "inset(-9% 0% -9% 0%)", duration: 1.7, ease: "power1.inOut" }, 1.2));
    tl.fromTo(q(".bk-join"), { scale: 0, rotation: -50 }, { scale: 1, rotation: 0, duration: 1.2, ease: "back.out(1.8)" }, 2.7);
    tl.to(q(".bk-who > img"), { rotation: 0.8, skewX: -0.6, transformOrigin: "50% 100%", duration: 3.2, yoyo: true, repeat: 40, ease: "sine.inOut", stagger: 0.7 }, 1.8);
  });
  return (
    <Sheet n={3} r={r} cls="pair" a={<><Head n={3} /><Vow d="M62 27C76 14 74 40 84 38S92 26 100 40" /><Who k="bride" name={w.brideFull} of="Beloved daughter of" parents={w.brideParents} /></>}
      b={<><Vow d="M40 27C24 14 26 40 16 38S8 26 0 40" /><Who k="groom" name={w.groomFull} of="Beloved son of" parents={w.groomParents} /></>}>
      <div className="bk-join" data-pop="0.2"><img src={pic("rings")} alt="" /></div>
    </Sheet>
  );
}

/* 5 to 8 */
const FOCUS: Record<string, [number, number]> = { meet: [0.4, 0.3], lake: [0.45, 0.22], prop: [0.5, 0.42], forever: [0.5, 0.62] };
function Tale({ on, calm, i }: SheetProps & { i: number }) {
  const s = STORY[i];
  const r = useScene(on, calm, (tl, q) => {
    if (i === 0) tl.fromTo(q(".bk-leafy"), { xPercent: 0 }, { xPercent: (k: number) => (k ? 58 : -58), duration: 2.6, ease: "power2.inOut" }, 0.8);
    if (i === 1) tl.fromTo(q(".bk-petal"), { x: 0, y: -40, rotation: 0 }, { x: (k) => (k % 2 ? -60 : 70), y: () => (q(".bk-window")[0]?.offsetHeight || 400) + 60, rotation: (k) => 300 + 80 * k, duration: (k) => 6 + k, stagger: 0.8, repeat: 8, ease: "sine.inOut" }, 0.8);
    if (i === 2) tl.fromTo(q(".bk-ring"), { yPercent: 130, scale: 0.2, rotationY: -240 }, { yPercent: 0, scale: 1, rotationY: 0, duration: 2.4, ease: "power3.out" }, 1.3).to(q(".bk-ring"), { y: -8, duration: 1.9, yoyo: true, repeat: 30, ease: "sine.inOut" }, 3.7);
    if (i === 3) { fly(tl, q(".d1"), [{ x: "0%", y: "0%" }, { x: "120%", y: "-120%" }, { x: "260%", y: "-190%" }, { x: "420%", y: "-330%" }], 7, 1); fly(tl, q(".d2"), [{ x: "0%", y: "0%" }, { x: "-120%", y: "-90%" }, { x: "-250%", y: "-240%" }], 8, 1.5); tl.fromTo(q(".bk-window .bk-living"), { scale: 1 }, { scale: 1.09, transformOrigin: "50% 45%", duration: 12, ease: "sine.out" }, 0.6); }
  });
  return (
    <Sheet n={4 + i} r={r} cls={`tale t${i}`} a={
      <div className="bk-stage"><div className="bk-pop bk-window" data-pop="0.05"><Living name={s.art} on={on && !calm} focus={FOCUS[s.art]} />
        {i === 0 && <><img className="bk-leafy l" src={pic("spray")} alt="" /><img className="bk-leafy r" src={pic("spray")} alt="" /></>}
        {i === 1 && [1, 2, 3, 4].map((k) => <img key={k} className="bk-petal" src={pic(`petal${k}`)} alt="" style={{ left: `${k * 19}%` }} />)}
        {i === 3 && <><Dove n={1} /><Dove n={2} /></>}
      </div>{i === 2 && <div className="bk-ring bk-pop" data-pop="1.2"><img src={pic("rings")} alt="" /></div>}</div>
    } b={
      <div className="bk-words"><p className="bk-caps bk-spread-only">Our Love Story</p><span className="bk-numeral bk-spread-only" aria-hidden="true">{["I", "II", "III", "IV"][i]}</span>
        <h2 className="bk-title">{s.title}</h2><p className="bk-when">{s.date}</p><p className="bk-line">{s.line}</p></div>
    } />
  );
}
export const Tales = [0, 1, 2, 3].map((i) => (p: SheetProps) => <Tale {...p} i={i} />);

/* 9 */
/** Where the opening lies inside each golden frame, and its shape. */
const FRAMES = [
  { n: 1, box: [17, 17, 83, 86], r: "50% 50% 0 0 / 46% 46% 0 0" }, { n: 2, box: [9.5, 11, 91, 88], r: "2%" }, { n: 3, box: [11, 12, 89, 90], r: "50%" },
  { n: 5, box: [13, 15, 88, 90], r: "50%" }, { n: 6, box: [8, 11, 92, 90], r: "2%" },
];
function Photo({ i, look }: { i: number; look: (i: number) => void }) {
    const f = FRAMES[i], p = PHOTOS[i]; if (!p) return null; const [a, b, c, d] = f.box;
    return (
      <div className={`bk-hang h${i}`}><div className="bk-pop" data-pop={0.1 + i * 0.22}>
        <button type="button" className="bk-photo" onClick={() => look(i)} aria-label={`Open photograph: ${p.alt}`}>
          <span style={{ left: `${a}%`, top: `${b}%`, right: `${100 - c}%`, bottom: `${100 - d}%`, borderRadius: f.r }}><img src={p.src} alt={p.alt} style={{ objectPosition: p.focus }} draggable={false} /></span>
          <img src={pic(`frame${f.n}`)} alt="" draggable={false} />
        </button>
      </div></div>
    );
  }
export function Album({ on, calm, look }: SheetProps) {
  const r = useScene(on, calm, (tl, q) => {
    q(".bk-photo").forEach((p, i) => tl.fromTo(p, { rotationY: i % 2 ? 82 : -82, scale: 0.7 }, { rotationY: 0, scale: 1, transformOrigin: i % 2 ? "100% 50%" : "0% 50%", duration: 1.5, ease: "power3.out" }, 0.5 + i * 0.28));
    tl.to(q(".bk-photo"), { y: (i) => (i % 2 ? -7 : -4), duration: 2.6, yoyo: true, repeat: 40, ease: "sine.inOut", stagger: 0.5 }, 3.4);
    tl.to(q(".bk-silk"), { skewX: 4, y: 6, duration: 3, yoyo: true, repeat: 30, ease: "sine.inOut" }, 1);
  });
  return (
    <Sheet n={8} r={r} cls="album" a={<><Head n={8} /><div className="bk-wall"><img className="bk-silk" src={pic("silk1")} alt="" /><Photo look={look} i={0} /><Photo look={look} i={1} /></div></>}
      b={<div className="bk-wall"><Photo look={look} i={2} /><Photo look={look} i={3} /><Photo look={look} i={4} /></div>} />
  );
}

/* 10 */
const useNow = (on: boolean) => { const [n, set] = useState(Date.now); useEffect(() => { if (!on) return; set(Date.now()); const id = setInterval(() => set(Date.now()), 1000); return () => clearInterval(id); }, [on]); return n; };
export function Clock({ on, calm }: SheetProps) {
  const now = useNow(on), s = Math.max(0, Math.floor((Date.parse(w.start) - now) / 1000)), over = Date.parse(w.start) <= now;
  const parts = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
  // the hands tell the present time in Sri Lanka
  const lk = Math.floor(now / 1000) + 19800, min = lk / 60, turn = (d: number) => ({ transform: `rotate(${d}deg)` });
  const r = useScene(on, calm, (tl, q) => {
    tl.from(q(".bk-hand.m .in"), { rotation: -720, duration: 3.4, ease: "power3.out" }, 0.4).from(q(".bk-hand.h .in"), { rotation: -120, duration: 3.4, ease: "power3.out" }, 0.4);
  });
  return (
    <Sheet n={9} r={r} cls="clock" a={
      <div className="bk-stage"><div className="bk-pop" data-pop="0.1"><div className="bk-clock">
        <img src={pic("clock")} alt="" draggable={false} />
        <span className="bk-hand h" style={turn((min * 0.5) % 360)}><span className="in"><img src={pic("hour")} alt="" /></span></span>
        <span className="bk-hand m" style={turn((Math.floor(min) * 6) % 360)}><span className="in"><img src={pic("minute")} alt="" /></span></span>
      </div></div></div>
    } b={
      <div className="bk-words"><Head n={9} /><Rule />
        {over ? <p className="bk-title">Our forever has begun</p> : (
          <div className="bk-count" role="timer" aria-label={`${parts[0]} days to go`}>{["Days", "Hours", "Minutes", "Seconds"].map((u, i) => <p key={u}><b key={i === 3 ? parts[i] : u}>{String(parts[i]).padStart(2, "0")}</b><span>{u}</span></p>)}</div>)}
        <p className="bk-date">{w.date}</p></div>
    } />
  );
}

/* 11 */
/** The golden vine: it finds every event on its page and grows from one to the next. */
function Vine({ on }: { on: boolean }) {
  const svg = useRef<SVGSVGElement>(null), [d, setD] = useState(""), [box, setBox] = useState([100, 100]);
  useLayoutEffect(() => {
    const host = svg.current!.parentElement!;
    const draw = () => {
      const pts = [...host.querySelectorAll<HTMLElement>(".bk-event")].filter((e) => e.offsetParent).map((e) => { const i = e.querySelector<HTMLElement>(".bk-icon")!; return [e.offsetLeft + i.offsetLeft + i.offsetWidth / 2, e.offsetTop + i.offsetTop + i.offsetHeight * 0.55]; });
      if (!pts.length) return; const [x0, y0] = pts[0], on2 = !!host.closest(".is-b"), far = host.offsetWidth - x0, up = y0 - host.offsetHeight / 3;
      // on a phone the second half carries straight on from the last event above it
      let s = !on2 ? `M${x0} ${y0}` : matchMedia("(max-aspect-ratio: 1/1)").matches ? `M${far} ${up}C${far} ${up + (y0 - up) * 0.62} ${x0} ${y0 - (y0 - up) * 0.62} ${x0} ${y0}` : `M${x0} ${y0}`;
      for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i], m = (y - b) * 0.62; s += `C${a} ${b + m} ${x} ${y - m} ${x} ${y}`; }
      setBox([host.offsetWidth, host.offsetHeight]); setD(s);
    };
    draw(); const o = new ResizeObserver(draw); o.observe(host); return () => o.disconnect();
  }, [on]);
  return <svg ref={svg} className="bk-vine" viewBox={`0 0 ${box[0]} ${box[1]}`} aria-hidden="true"><path pathLength={1} d={d} /><path className="hi" pathLength={1} d={d} /></svg>;
}
export function Journey({ on, calm }: SheetProps) {
  const r = useScene(on, calm, (tl, q) => {
    q(".bk-vine").forEach((v, i) => tl.fromTo(v.querySelectorAll("path"), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 3, ease: "none" }, 0.3 + i * 2.6));
    const ic = (n: string) => q(`.i-${n} img`), go = { yoyo: true, repeat: 60, ease: "sine.inOut" };
    tl.fromTo(ic("bells"), { rotation: -9 }, { rotation: 9, transformOrigin: "50% 8%", duration: 0.7, ...go }, 1.2)
      .fromTo(ic("altar"), { filter: "brightness(1)" }, { filter: "brightness(1.13)", duration: 1.6, ...go }, 2)
      .fromTo(ic("rings"), { rotationY: -28 }, { rotationY: 28, duration: 1.7, ...go }, 2.8)
      .fromTo(ic("cake"), { scale: 1, y: 0 }, { scale: 1.045, y: -3, transformOrigin: "50% 100%", duration: 1.5, ...go }, 3.6)
      .fromTo(ic("dance"), { rotation: -3.5, x: -5 }, { rotation: 3.5, x: 5, transformOrigin: "55% 96%", duration: 1.5, ...go }, 4.4)
      .fromTo(ic("pair"), { y: 5 }, { y: -8, duration: 1.3, ...go }, 5.2);
  });
  const list = (from: number, to: number) => EVENTS.slice(from, to).map((e, k) => {
    const i = from + k; return (
      <li key={e.title} className={`bk-event ${i % 2 ? "odd" : ""}`}><div className={`bk-icon i-${e.art}`}><div className="bk-pop" data-pop={0.4 + i * 0.78}><img src={pic(e.art)} alt="" draggable={false} /></div></div>
        <div className="bk-ev"><b>{e.time}</b><span>{e.title}</span></div></li>);
  });
  return (
    <Sheet n={10} r={r} cls="journey" a={<><Head n={10} /><ol className="bk-events"><Vine on={on} />{list(0, 3)}</ol></>} b={<ol className="bk-events" start={4}><Vine on={on} />{list(3, 6)}</ol>} />
  );
}

/* 12 */
const Way = ({ href, to }: { href: string; to: string }) => href
  ? <a className="bk-seal-link" href={href} target="_blank" rel="noreferrer" aria-label={`Get directions to ${to}`}>Get Directions</a>
  : <span className="bk-seal-link is-off" title="Add the church's Google Maps link in src/book/details.ts">[Church map link]</span>;
export function Matrimony({ on, calm }: SheetProps) {
  const r = useScene(on, calm, (tl, q) => {
    ringBell(tl, q, 1); openDoors(tl, q, 1.4);
    tl.to(q(".bk-church"), { scale: 5.2, transformOrigin: "52.6% 78%", duration: 2, ease: "power2.in" }, 3).to(q(".bk-church"), { opacity: 0, duration: 0.5 }, 4.5)
      .fromTo(q(".bk-portal"), { scale: 0.22, opacity: 0 }, { scale: 1, opacity: 1, transformOrigin: "50% 86%", duration: 1.9, ease: "power2.out" }, 3.9)
      .to(q(".gd.l"), { rotationY: -80, transformOrigin: "2% 50%", duration: 2.3, ease: "power2.inOut" }, 5).to(q(".gd.r"), { rotationY: 80, transformOrigin: "98% 50%", duration: 2.3, ease: "power2.inOut" }, 5)
      .fromTo(q(".bk-beyond img"), { scale: 1.02 }, { scale: 1.22, transformOrigin: "50% 40%", duration: 9, ease: "sine.out" }, 5)
      .fromTo(q(".bk-portal .bk-spill"), { opacity: 0 }, { opacity: 1, duration: 2 }, 5.6);
    fly(tl, q(".d1"), [{ x: "-60%", y: "90%" }, { x: "60%", y: "0%" }, { x: "170%", y: "-70%" }], 5, 5.4); fly(tl, q(".d2"), [{ x: "70%", y: "120%" }, { x: "0%", y: "20%" }, { x: "-60%", y: "-20%" }], 5.4, 5.8);
  });
  const p = (b: number[]) => at(b, 431, 518);
  return (
    <Sheet n={11} r={r} cls="matrimony" a={
      <div className="bk-stage"><div className="bk-pop" data-pop="0.1"><Church /></div>
        <div className="bk-portal" data-late><div className="bk-beyond" style={p([106, 109, 330, 498])}><img src={pic("s-nave")} alt="" /></div>
          <div className="bk-doors"><img className="gd l" src={pic("gdoor-l")} alt="" style={p([107, 110, 217, 497])} /><img className="gd r" src={pic("gdoor-r")} alt="" style={p([215, 110, 329, 497])} /></div><img src={pic("portal")} alt="" /><i className="bk-spill" /></div>
        <Dove n={1} /><Dove n={2} /></div>
    } b={
      <div className="bk-words"><p className="bk-lead">United in His blessings</p><Head n={11} /><Rule />
        <p className="bk-title">{w.church.name}</p><p className="bk-hour">{w.church.time}</p><p className="bk-date">{w.date}</p><address>{w.church.address}</address><Way href={w.church.map} to={w.church.name} /></div>
    } />
  );
}

/* 13 */
export function Road({ on, calm }: SheetProps) {
  const again = useRef<() => void>(() => {});
  const r = useScene(on, calm, (tl, q) => {
    const view = q(".bk-pano")[0], h = view.offsetHeight, go = 6 * h - view.offsetWidth, car = q(".bk-car")[0], turnOf = (dia: number) => (go / (Math.PI * dia)) * 360, W = car.offsetWidth;
    const trip = gsap.timeline().fromTo(q(".bk-world"), { x: 0 }, { x: -go, duration: 13, ease: "sine.inOut" }, 0)
      .fromTo(q(".bk-near"), { x: 0 }, { x: -go * 1.55, duration: 13, ease: "sine.inOut" }, 0).fromTo(q(".bk-clouds"), { x: 0 }, { x: -go * 0.16, duration: 13, ease: "sine.inOut" }, 0)
      .fromTo(q(".bk-wheel i"), { rotation: 0 }, { rotation: turnOf(W * 0.168), duration: 13, ease: "sine.inOut" }, 0)
      .fromTo(car, { x: -W * 0.16 }, { motionPath: { path: [{ x: -W * 0.16, y: 0 }, { x: W * 0.05, y: -1.5 }, { x: W * 0.02, y: 1 }, { x: W * 0.09, y: 0 }], curviness: 1.2 }, duration: 13, ease: "sine.inOut" }, 0)
      .to(q(".bk-bob"), { y: -1.6, rotation: 0.22, duration: 0.42, yoyo: true, repeat: 27, ease: "sine.inOut" }, 0.7);
    tl.add(trip, 1.3); again.current = () => { if (trip.progress() > 0.98) trip.restart(); };
  });
  return (
    <Sheet n={12} r={r} cls="road" a={<div className="bk-words"><p className="bk-lead">From the altar</p></div>} b={<div className="bk-words"><p className="bk-lead">to the celebration</p></div>}>
      <div className="bk-pop bk-pano" data-pop="0.05" onClick={() => again.current()}>
        <div className="bk-world"><img src={pic("s-road")} alt="" /><img className="flip" src={pic("s-road")} alt="" /><img className="ch" src={pic("church")} alt="The church" /><img className="ho" src={pic("hotel")} alt={w.reception.name} /></div>
        <div className="bk-clouds"><img src="/railway/cloud-a.webp" alt="" /><img src="/railway/cloud-b.webp" alt="" /><img src="/railway/cloud-c.webp" alt="" /></div>
        <div className="bk-car"><div className="bk-bob"><div className="bk-flip"><img src={pic("car")} alt="The wedding car" /><span className="bk-wheel w1"><i><img src={pic("wheel1")} alt="" /></i></span><span className="bk-wheel w2"><i><img src={pic("wheel2")} alt="" /></i></span></div></div></div>
        <div className="bk-near">{Array.from({ length: 11 }, (_, i) => <img key={i} src={pic(i % 3 ? "festoon" : "spray")} alt="" />)}</div>
      </div>
    </Sheet>
  );
}

/* 14 */
export function Reception({ on, calm }: SheetProps) {
  const hall = useRef<Painting | null>(null);
  const r = useScene(on, calm, (tl, q) => {
    const o = { lit: 0 };
    tl.fromTo(q(".bk-hall"), { clipPath: "inset(0% 50% 0% 50%)" }, { clipPath: "inset(0% 0% 0% 0%)", duration: 2.2, ease: "power2.inOut" }, 2.7)
      .to(q(".bk-hotel"), { scale: 0.9, transformOrigin: "50% 100%", duration: 2.2, ease: "power2.inOut" }, 2.7)
      .to(o, { lit: 1, duration: 4, ease: "sine.inOut", onUpdate: () => hall.current?.set(o) }, 4.1);
  });
  const v = w.reception;
  return (
    <Sheet n={13} r={r} cls="reception" a={
      <div className="bk-stage"><div className="bk-pop bk-hall" data-pop="2.6"><Living name="ball" on={on && !calm} focus={[0.5, 0.06]} lamp sun={0.25} hand={hall} /></div><div className="bk-pop bk-lodge" data-pop="0.1"><img className="bk-hotel" src={pic("hotel")} alt={v.name} draggable={false} /></div></div>
    } b={
      <div className="bk-words"><p className="bk-lead">Let love be celebrated</p><Head n={13} /><Rule />
        <p className="bk-title">{v.name}</p><p className="bk-caps">{v.room}</p><p className="bk-hour">{v.time}</p><p className="bk-date">{v.date}</p><address>{v.address}</address><Way href={v.map} to={v.name} /></div>
    } />
  );
}

/* 15 */
export function Guestbook({ on, calm, guest }: SheetProps) {
  const [d, setD] = useState({ name: guest, coming: "yes", guests: "1", message: "" }), [st, setSt] = useState<"idle" | "busy" | "bad" | "done">("idle");
  const r = useScene(on, calm, (tl, q) => { tl.to(q(".bk-quill"), { rotation: -5, y: -6, duration: 2.4, yoyo: true, repeat: 40, ease: "sine.inOut" }, 1.6); });
  const seal = useRef<HTMLImageElement>(null);
  const send = async (e: FormEvent) => { e.preventDefault(); if (st === "busy") return; setSt("busy"); try { await saveReply(d); setSt("done"); } catch (x) { console.error(x); setSt("bad"); } };
  useLayoutEffect(() => {
    if (st !== "done" || calm || !seal.current) return;
    const t = gsap.timeline().fromTo(seal.current, { scale: 3.2, rotation: -34, opacity: 0, y: -160 }, { scale: 0.94, rotation: -7, opacity: 1, y: 0, duration: 0.75, ease: "power3.in" }).to(seal.current, { scale: 1, duration: 0.5, ease: "elastic.out(1, .5)" });
    return () => { t.kill(); };
  }, [st, calm]);
  const yes = d.coming === "yes";
  return (
    <Sheet n={14} r={r} cls="guestbook" a={
      <><Head n={14} /><p className="bk-lead">{w.replyBy}</p><div className="bk-stage bk-spread-only"><div className="bk-pop" data-pop="0.15"><img className="bk-bookpic" src={pic("bells")} alt="" /></div><div className="bk-pop bk-quillbox" data-pop="0.5"><img className="bk-quill" src={pic("pen")} alt="" /></div></div></>
    } b={st === "done" ? (
      <div className="bk-words bk-thanks" role="status"><p className="bk-title">Thank you,</p><p className="bk-script">{d.name}</p><p className="bk-letter">{yes ? "Your place is kept with love. We cannot wait to celebrate with you." : "You will be missed, and held in our hearts and prayers."}</p><img ref={seal} className="bk-stamp" src={pic("seal")} alt="Sealed" /></div>
    ) : (
      <form className="bk-form" onSubmit={send}>
        <label>Your name<input required maxLength={80} autoComplete="name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} /></label>
        <fieldset><legend>Will you join us?</legend>{([["yes", "Joyfully accept"], ["no", "Regretfully decline"]] as const).map(([v, t]) => <label key={v}><input type="radio" name="coming" checked={d.coming === v} onChange={() => setD({ ...d, coming: v })} /><span>{t}</span></label>)}</fieldset>
        {yes && <label className="is-row">Number of guests<select value={d.guests} onChange={(e) => setD({ ...d, guests: e.target.value })}>{[1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>}
        <label>Your blessing<textarea rows={3} maxLength={500} value={d.message} onChange={(e) => setD({ ...d, message: e.target.value })} /></label>
        {st === "bad" && <p role="alert">Your reply was not saved. Please check your connection and try again.</p>}
        <button type="submit" className="bk-send" disabled={st === "busy"}><img src={pic("seal")} alt="" /><span>{st === "busy" ? "Sealing…" : "Seal your reply"}</span></button>
      </form>)} />
  );
}

/* 16 */
export function Ever({ on, calm, close }: SheetProps) {
  const r = useScene(on, calm, (tl, q) => {
    tl.fromTo(q(".bk-window .bk-living"), { scale: 1 }, { scale: 1.1, transformOrigin: "52% 40%", duration: 16, ease: "sine.out" }, 0.5);
    fly(tl, q(".d1"), [{ x: "0%", y: "0%" }, { x: "80%", y: "-140%" }, { x: "210%", y: "-230%" }, { x: "330%", y: "-420%" }], 8, 1); fly(tl, q(".d3"), [{ x: "0%", y: "0%" }, { x: "130%", y: "-90%" }, { x: "240%", y: "-260%" }], 9, 1.4);
  });
  return (
    <Sheet n={15} r={r} cls="tale ever" a={<div className="bk-stage"><div className="bk-pop bk-window" data-pop="0.05"><Living name="walk" on={on && !calm} focus={[0.55, 0.42]} /><Dove n={1} /><Dove n={3} /></div></div>}
      b={<div className="bk-words"><h2 className="bk-title">And so, our forever begins…</h2><p className="bk-line">Thank you for being part of our beautiful journey.</p><p className="bk-sign">{w.bride} &amp; {w.groom}</p><button type="button" className="bk-seal-link" onClick={close}>Close the book</button><Credit className="bk-credit" /></div>} />
  );
}
