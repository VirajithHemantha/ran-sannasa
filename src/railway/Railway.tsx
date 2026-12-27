import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { TEXT as SHARED, WEDDING as w, type Lang } from "../wedding";
import { saveReply } from "../treasure/save";
import { COUPLE, DIRECTIONS, EVENTS, PHOTOS, WORDS } from "./words";
import { createWorld, type World } from "./engine";
import "./railway.css";

const TEXT = { en: { ...SHARED.en, ...COUPLE.en }, si: { ...SHARED.si, ...COUPLE.si } };

function savedLang(): Lang {
  try { return localStorage.getItem("lang") === "si" ? "si" : "en"; } catch { return "en"; }
}

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

/** One leaf of the departure board: the old figure falls and the new one follows it down. */
function Flap({ v }: { v: string }) {
  const [pair, setPair] = useState([v, v]);
  if (pair[0] !== v) setPair([v, pair[0]]);
  const [now, was] = pair;
  return (
    <span className="rw-flap">
      <i className="t"><b>{now}</b></i><i className="u"><b>{was}</b></i>
      <i className="t f" key={`a${now}`}><b>{was}</b></i><i className="u f" key={`b${now}`}><b>{now}</b></i>
    </span>
  );
}

function Board({ lang }: { lang: Lang }) {
  const t = TEXT[lang];
  const left = Math.floor((new Date(w.start).getTime() - useNow()) / 1000);
  const s = Math.max(0, left);
  const parts = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60];
  if (left <= 0) return <div className="rw-board is-over"><p>{t.arrived}</p></div>;
  return (
    <div className="rw-board" role="timer" aria-label={`${parts[0]} ${t.units[0]}`}>
      {parts.map((v, i) => (
        <div key={i} aria-hidden="true">
          <span className="rw-unit">{t.units[i]}</span>
          <span className="rw-flaps">{[...String(v).padStart(2, "0")].map((c, j, a) => <Flap key={a.length - j} v={c} />)}</span>
        </div>
      ))}
    </div>
  );
}

const ROMAN = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];

/** The royal blue face laid over the great clock; its hands keep the hour of the wedding's own country. */
function Dial() {
  const s = (useNow() / 1000 + 5.5 * 3600) % 43200;
  return (
    <svg className="rw-dial" viewBox="-160 -160 320 320" aria-hidden="true">
      <defs>
        <radialGradient id="rw-face" cx=".38" cy=".3" r=".85"><stop offset="0" stopColor="#3a59b8" /><stop offset=".5" stopColor="#172c77" /><stop offset="1" stopColor="#070f35" /></radialGradient>
        <linearGradient id="rw-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff4c4" /><stop offset=".4" stopColor="#e7b64c" /><stop offset=".7" stopColor="#a86a1c" /><stop offset="1" stopColor="#ffe29a" /></linearGradient>
      </defs>
      <circle r="156" fill="url(#rw-face)" stroke="url(#rw-g)" strokeWidth="7" />
      <circle r="141" fill="none" stroke="url(#rw-g)" strokeWidth="1.5" /><circle r="88" fill="none" stroke="url(#rw-g)" strokeWidth="1.2" opacity=".8" />
      {Array.from({ length: 60 }, (_, i) => <line key={i} y1="-141" y2={i % 5 ? "-135" : "-130"} transform={`rotate(${i * 6})`} stroke="#ffe19a" strokeWidth={i % 5 ? 1.2 : 3} />)}
      {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30})`} d="M0-84C10-62 9-46 0-30C-9-46-10-62 0-84ZM0-30C5-22 5-14 0-6" fill="none" stroke="#f0c765" strokeWidth="1.3" opacity=".55" />)}
      {ROMAN.map((n, i) => { const a = (i * Math.PI) / 6; return <text key={n} x={Math.sin(a) * 109} y={-Math.cos(a) * 109} dy=".35em" textAnchor="middle">{n}</text>; })}
      <g className="rw-hands">
        <path d="M-5 14L-6-12C-13-30-9-44 0-52C9-44 13-30 6-12L5 14ZM0-50L4-60L0-78L-4-60Z" transform={`rotate(${s / 120})`} />
        <path d="M-4 20L-4.500-40C-9-54-6-64 0-72C6-64 9-54 4.500-40L4 20ZM0-70L3-90L0-124L-3-90Z" transform={`rotate(${(s % 3600) / 10})`} />
        <path d="M-1.200 30L-.8-122H.8L1.200 30Z" transform={`rotate(${Math.floor(s % 60) * 6})`} />
        <circle r="9" />
      </g>
      <path d="M-120-78A143 143 0 0 1 60-130C-10-118-80-80-112-20A143 143 0 0 1-120-78Z" fill="#fff" opacity=".09" />
    </svg>
  );
}

/** A leaf of the station gates in wrought gold; it is as many bars wide as the screen asks for. */
function Leaf({ side, wide }: { side: "l" | "r"; wide: number }) {
  const n = Math.max(3, Math.round(wide / 34)), gap = (wide - 20) / n, bars = Array.from({ length: n - 1 }, (_, i) => 10 + gap * (i + 1));
  const arc = (x: number) => 34 + 74 * (1 - Math.sin((x / wide) * (Math.PI / 2))); // the two leaves meet in one rising arch
  const top = `M10 556V${arc(0)}C${wide * 0.3} ${arc(wide * 0.2) - 2} ${wide * 0.6} ${arc(wide)} ${wide - 8} ${arc(wide)}V556Z`;
  const scroll = (x: number, y: number, k: number, f = 1) => `translate(${x} ${y}) scale(${k * f} ${k})`;
  const S = "M0 30C-16 30-26 18-24 4C-22-9-6-13-1-3C2 5-6 11-11 6M0 30C16 30 26 18 24 4C22-9 6-13 1-3C-2 5 6 11 11 6M0 30V44";
  const metal = (
    <>
      <path d={top} strokeWidth="9" />
      <path d={`M10 176H${wide - 8}M10 208H${wide - 8}M10 396H${wide - 8}M10 424H${wide - 8}`} strokeWidth="5" />
      {bars.map((x) => <path key={x} d={`M${x} ${arc(x) - 26}V556`} strokeWidth="4.500" />)}
      {[10, ...bars].map((x) => <path key={x} d={S} transform={scroll(x + gap / 2, 292, gap / 58)} strokeWidth="5" />)}
      {[10, ...bars].map((x) => <path key={x} d={S} transform={`${scroll(x + gap / 2, 330, gap / 58)} scale(1 -1)`} strokeWidth="5" />)}
      {[10, ...bars].map((x) => <circle key={x} cx={x + gap / 2} cy="192" r={Math.min(10, gap / 4)} strokeWidth="3.500" />)}
      {[10, ...bars].map((x) => <circle key={x} cx={x + gap / 2} cy="410" r={Math.min(8, gap / 5)} strokeWidth="3" />)}
      {[10, ...bars].map((x) => <path key={x} d={S} transform={scroll(x + gap / 2, 484, gap / 54)} strokeWidth="5" />)}
    </>
  );
  return (
    <svg className={`rw-leaf is-${side}`} viewBox={`0 0 ${wide} 560`} preserveAspectRatio="none" aria-hidden="true">
      <g transform={side === "r" ? `matrix(-1 0 0 1 ${wide} 0)` : undefined}>
      <g fill="none" stroke="#4d2a07" transform="translate(1.500 2.500)">{metal}</g>
      <g fill="none" stroke="#c18a2e">{metal}</g>
      <g fill="none" stroke="#fff0b8" className="hi" transform="translate(-.9 -1.100)">{metal}</g>
      {bars.map((x) => <path key={x} d={`M${x} ${arc(x) - 54}C${x + 8} ${arc(x) - 38} ${x + 6} ${arc(x) - 32} ${x} ${arc(x) - 24}C${x - 6} ${arc(x) - 32} ${x - 8} ${arc(x) - 38} ${x} ${arc(x) - 54}Z`} fill="#ecc05c" stroke="#7a4a10" />)}
      </g>
    </svg>
  );
}

/** Engraved corners and rules of every paper ticket. */
function Engraving() {
  return (
    <div className="rw-engrave" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <svg key={i} viewBox="0 0 90 90"><path d="M4 88V26C4 12 12 4 26 4H88M10 70C10 40 14 30 30 30C44 30 46 14 32 14C22 14 20 26 30 28M70 10C40 10 30 14 30 30M10 70C18 62 20 52 14 44M70 10C62 18 52 20 44 14M30 30L46 46M46 46C52 40 60 44 58 52C50 58 42 54 46 46Z" /></svg>
      ))}
    </div>
  );
}

function Person({ who, lang }: { who: "bride" | "groom"; lang: Lang }) {
  const t = TEXT[lang];
  const parents = who === "bride" ? t.brideParents : t.groomParents;
  const relation = who === "bride" ? t.daughter : t.son;
  // Sinhala reads parents first ("… ගේ ආදරණීය දියණිය"), English the other way round
  const lines = lang === "si" ? [...parents, relation] : [relation, ...parents];
  return (
    <article className={`rw-person is-${who}`}>
      <figure>
        <span className={PHOTOS[who] ? "is-photo" : undefined}><img src={PHOTOS[who] || `/railway/${who}.webp`} alt={t[who]} /></span>
        <img src="/railway/ring.webp" alt="" />
      </figure>
      <div>
        <h3>{t[who]}</h3>
        <p>{lines.map((l) => <span key={l}>{l}</span>)}</p>
      </div>
    </article>
  );
}

type State = "idle" | "sending" | "saved" | "error";

function Pass({ guest, lang, onSaved }: { guest: string; lang: Lang; onSaved: (el: HTMLElement) => void }) {
  const t = TEXT[lang];
  const x = WORDS[lang];
  const [d, setD] = useState({ name: guest, coming: "yes", guests: "1", message: "" });
  const [state, setState] = useState<State>("idle");
  const done = useRef<HTMLParagraphElement>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "sending" || state === "saved") return;
    setState("sending");
    try {
      await saveReply(d); // resolves only when the sheet itself answers that it kept the reply
      setState("saved");
    } catch (err) {
      console.error(err);
      setState("error");
    }
  };
  useEffect(() => {
    if (state !== "saved" || !done.current) return;
    done.current.focus({ preventScroll: true });
    onSaved(done.current.parentElement!);
  }, [state]);

  const yes = d.coming === "yes";
  return (
    <div className="rw-pass" data-state={state}>
      <div className="rw-paper"><Engraving /></div>
      <header>
        <img src="/railway/seal.webp" alt="" />
        <h3>{x.pass}</h3>
        <p>{t.bride} {lang === "si" ? "සහ" : "&"} {t.groom}</p>
        <p>{t.fullDate}</p>
      </header>
      {state === "saved" ? (
        <div className="rw-kept">
          <dl>
            <div><dt>{x.guestName}</dt><dd>{d.name}</dd></div>
            <div><dt>{x.attendance}</dt><dd>{yes ? x.yes : x.no}</dd></div>
            {yes && <div><dt>{x.guestCount}</dt><dd>{t.guests[+d.guests]}</dd></div>}
          </dl>
          {/* the stamp falls only now, when the seat really is kept */}
          <strong className="rw-stamp" aria-hidden="true"><b>{yes ? x.reserved : x.noted}</b></strong>
          <p role="status" tabIndex={-1} ref={done}>{yes ? t.replyYes : t.replyNo}</p>
        </div>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={state === "sending"}>
            <label>{x.guestName}
              <input required autoComplete="name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
            </label>
            <div className="rw-choice" role="radiogroup" aria-label={x.attendance}>
              <span>{x.attendance}</span>
              {(["yes", "no"] as const).map((v) => (
                <label key={v}>
                  <input type="radio" name="coming" value={v} checked={d.coming === v} onChange={() => setD({ ...d, coming: v })} />
                  <i aria-hidden="true" />{v === "yes" ? x.yes : x.no}
                </label>
              ))}
            </div>
            {yes && (
              <label>{x.guestCount}
                <select value={d.guests} onChange={(e) => setD({ ...d, guests: e.target.value })}>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{t.guests[n]}</option>)}
                </select>
              </label>
            )}
            <label>{x.message}
              <textarea rows={2} maxLength={600} value={d.message} onChange={(e) => setD({ ...d, message: e.target.value })} />
            </label>
          </fieldset>
          <div className="rw-tear" aria-hidden="true" />
          {state === "error" && <p className="rw-error" role="alert">{x.notSaved}</p>}
          <button className="rw-send" disabled={state === "sending"}>
            <img src="/railway/seal.webp" alt="" /><span aria-live="polite">{state === "sending" ? x.sending : x.send}</span>
          </button>
          <p className="rw-by">{t.rsvpBy}</p>
        </form>
      )}
    </div>
  );
}

export function Railway() {
  const [lang, setLang] = useState<Lang>(savedLang);
  const t = TEXT[lang];
  const x = WORDS[lang];
  const and = lang === "si" ? "සහ" : "&";
  const [params] = useSearchParams();
  const guest = params.get("to")?.trim() || "";
  const [phase, setPhase] = useState<"loading" | "ready" | "boarding" | "open">("loading");
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const world = useRef<World | null>(null);
  const leaf = useMemo(() => Math.max(118, (560 * innerWidth) / 2 / (innerHeight * 0.86)), []);

  const play = () => audio.current?.play().then(() => setPlaying(true)).catch(() => {});

  useLayoutEffect(() => {
    const title = document.title;
    document.documentElement.classList.add("rw-page");
    history.scrollRestoration = "manual";
    scrollTo(0, 0);
    const e = createWorld(root.current!, {
      ready: () => setPhase("ready"),
      boarding: () => { setPhase("boarding"); play(); },
      opened: () => setPhase("open"),
    });
    world.current = e;
    return () => {
      e.destroy();
      world.current = null;
      document.title = title;
      history.scrollRestoration = "auto";
      document.documentElement.classList.remove("rw-page");
    };
  }, []);

  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${t.bride} ${and} ${t.groom} · ${x.title}`;
    try { localStorage.setItem("lang", lang); } catch { /* private mode */ }
    world.current?.refresh();
  }, [lang]);

  // the line exists only once the gates have opened, so nobody can scroll past them
  useLayoutEffect(() => { if (phase === "open") world.current?.scenes(); }, [phase]);

  const toggleMusic = () => {
    if (!audio.current) return;
    if (playing) { audio.current.pause(); setPlaying(false); } else play();
  };
  const saved = (el: HTMLElement) => el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  const waiting = phase === "loading" || phase === "ready";

  return (
    <div className="rw" ref={root} data-phase={phase} lang={lang}>
      <canvas className="rw-sky" aria-hidden="true" />
      <audio ref={audio} src="/paulyudin-wedding-485932.mp3" loop preload="none" />

      <nav className="rw-tools">
        <button type="button" lang={lang === "en" ? "si" : "en"} onClick={() => setLang(lang === "en" ? "si" : "en")}>{lang === "en" ? "සිංහල" : "English"}</button>
        {!waiting && (
          <button type="button" className="rw-music" aria-pressed={playing} aria-label={playing ? t.pauseMusic : t.playMusic} onClick={toggleMusic}><i /><i /><i /><i /></button>
        )}
      </nav>

      <main>
        <section className="rw-hero" data-chapter>
          <div className="rw-stage">
            <div className="rw-words" aria-hidden={waiting}>
              <p data-in>{t.together}</p>
              <h1>
                <span className="rw-name">{t.bride}</span> <span className="rw-amp" data-in>{and}</span> <span className="rw-name">{t.groom}</span>
              </h1>
              <p className="rw-date" data-in>{t.weekday}, {t.fullDate}</p>
            </div>
          </div>
        </section>

        {/* the station the journey starts from; the engine moves it, so it stays mounted */}
        <div className="rw-gatehouse" hidden={phase === "open"}>
          <div className="rw-gates" aria-hidden="true">
            <Leaf side="l" wide={leaf} /><Leaf side="r" wide={leaf} />
            <div className="rw-arch"><span>{x.title}</span></div>
          </div>
          <div className="rw-tray">
            <button type="button" className="rw-ticket" aria-label={x.insert}>
              <img src="/railway/ticket.webp" alt="" draggable={false} />
              <span className="rw-to"><b>{t.bride} {and} {t.groom}</b><small>{x.invitation}</small>{guest && <small className="rw-guest">{guest}</small>}</span>
              <img className="rw-punch" src="/railway/seal.webp" alt="" />
            </button>
          </div>
          <p className="rw-hint">{x.begin}</p>
        </div>

        <div className="rw-rest" hidden={phase !== "open"}>
          <section className="rw-seat" data-chapter>
            <div className="rw-stage">
              <div className="rw-letter">
                <div className="rw-paper"><Engraving /></div>
                <img className="rw-letter-seal" src="/railway/seal.webp" alt="" />
                <h2 data-in>{x.dear(guest)}</h2>
                <p data-in>{x.seat}</p>
                <p data-in>{x.join}</p>
                <div className="rw-tear" aria-hidden="true" />
                <p className="rw-signed" data-in>{t.bride} {and} {t.groom}</p>
              </div>
            </div>
          </section>

          <section className="rw-pair" data-chapter>
            <div className="rw-stage">
              <svg className="rw-rails" viewBox="0 0 1086 1448" aria-hidden="true">
                <path className="a" pathLength="1" d="M540,735C440,745 385,765 385,790C385,830 470,850 487,905L160,1440" />
                <path className="b" pathLength="1" d="M546,735C650,745 712,765 712,790C712,830 620,850 600,905L935,1440" />
                <path className="c" d="M543,900V1448" />
              </svg>
              <Person who="bride" lang={lang} />
              <Person who="groom" lang={lang} />
              <div className="rw-union">
                <h2>{x.pair}</h2>
                <p>{t.bride} {and} {t.groom}</p>
              </div>
            </div>
          </section>

          <section className="rw-time" data-chapter>
            <div className="rw-stage">
              <div className="rw-words"><h2 data-in>{x.time}</h2><p data-in>{t.weekday}, {t.fullDate}</p></div>
              <Dial />
              <Board lang={lang} />
            </div>
          </section>

          <section className="rw-line" data-chapter>
            <div className="rw-stage">
              <h2>{x.line}</h2>
              <ol>
                {EVENTS.map((e, i) => (
                  <li className="rw-halt" key={i}>
                    <small>{x.station(i + 1)}</small>
                    <h3>{x.events[i]}</h3>
                    <p>{e.from == null ? x.times[i] : t.timeline[e.from].time}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section className="rw-venue" data-chapter>
            <div className="rw-stage">
              <div className="rw-words">
                <p data-in>{x.arrive}</p>
                <h2 data-in>{x.venue}</h2>
                <address data-in>{x.address}</address>
              </div>
              <a className="rw-sign" href={DIRECTIONS} target="_blank" rel="noreferrer">
                <img src="/railway/sign.webp" alt="" /><span>{x.map}</span>
              </a>
            </div>
          </section>

          <section className="rw-desk" data-chapter>
            <h2>{x.reserve}</h2>
            <Pass guest={guest} lang={lang} onSaved={saved} />
          </section>

          <footer className="rw-end" data-chapter>
            <div className="rw-stage">
              <div className="rw-words">
                <h2 data-in>{x.next}</h2>
                <p className="rw-end-names" data-in>{t.bride} {and} {t.groom}</p>
                <p data-in>{x.thanks}</p>
              </div>
              <p className="rw-credit" lang="en" data-in>
                Want a beautiful wedding website like this? Create yours with{" "}
                <a href="https://wa.me/94707819074" target="_blank" rel="noreferrer">invitemint</a>
              </p>
            </div>
          </footer>
        </div>
      </main>

      {/* Every engraved, glowing and stamped thing is painted once, unseen, while the ticket waits:
          a graphics card stalls the first time it meets a new effect, and that must not happen mid-journey. */}
      {phase === "ready" && (
        <div className="rw-warm" aria-hidden="true" inert>
          <div className="rw-letter"><div className="rw-paper"><Engraving /></div><img className="rw-letter-seal" src="/railway/seal.webp" alt="" /><h2>{x.dear("")}</h2><div className="rw-tear" /></div>
          <svg className="rw-rails" viewBox="0 0 1086 1448"><path className="b" pathLength="1" style={{ strokeDashoffset: 0.4 }} d="M546,735C650,745 712,765 712,790C712,830 620,850 600,905L935,1440" /><path className="c" style={{ opacity: 1 }} d="M543,900V1448" /></svg>
          <Person who="bride" lang={lang} /><Person who="groom" lang={lang} />
          <div className="rw-time"><Dial /><Board lang={lang} /></div>
          <div className="rw-end"><div className="rw-words"><h2>{x.next}</h2></div><p className="rw-credit">{x.thanks}</p></div>
          <a className="rw-sign"><img src="/railway/sign.webp" alt="" /><span>{x.map}</span></a>
          <strong className="rw-stamp"><b>{x.reserved}</b></strong>
        </div>
      )}
    </div>
  );
}
