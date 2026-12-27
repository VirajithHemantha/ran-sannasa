import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { TEXT, WEDDING as w, type Lang } from "../wedding";
import { saveReply } from "../treasure/save";
import { DIRECTIONS, EVENTS, PHOTOS, WORDS } from "./words";
import { createWorld, type World } from "./engine";
import "./islands.css";

function savedLang(): Lang {
  try { return localStorage.getItem("lang") === "si" ? "si" : "en"; } catch { return "en"; }
}

function useCountdown() {
  const target = new Date(w.start).getTime();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.floor((target - now) / 1000));
  return { over: target <= now, parts: [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60] };
}

function Orbs({ lang }: { lang: Lang }) {
  const t = TEXT[lang];
  const { over, parts } = useCountdown();
  return (
    <>
      <div className="fi-orbs" role="timer" aria-label={over ? t.arrived : undefined}>
        {parts.map((v, i) => (
          <div className="fi-orb" key={i}><b>{String(v).padStart(2, "0")}</b><span>{t.units[i]}</span></div>
        ))}
      </div>
      {over && <p className="fi-arrived">{t.arrived}</p>}
    </>
  );
}

function Person({ who, lang }: { who: "bride" | "groom"; lang: Lang }) {
  const t = TEXT[lang];
  const parents = who === "bride" ? t.brideParents : t.groomParents;
  const relation = who === "bride" ? t.daughter : t.son;
  // Sinhala reads parents first ("… ගේ ආදරණීය දියණිය"), English the other way round
  const lines = lang === "si" ? [...parents, relation] : [relation, ...parents];
  return (
    <article className={`fi-person is-${who}`}>
      {PHOTOS[who] && <img data-in src={PHOTOS[who]} alt={t[who]} />}
      <h3 data-in>{t[who]}</h3>
      <p data-in>{lines.map((l) => <span key={l}>{l}</span>)}</p>
    </article>
  );
}

function Wish({ guest, lang, onSaved }: { guest: string; lang: Lang; onSaved: () => void }) {
  const t = TEXT[lang];
  const x = WORDS[lang];
  const [d, setD] = useState({ name: guest, coming: "yes", guests: "1", message: "" });
  const [state, setState] = useState<"idle" | "sending" | "saved" | "error">("idle");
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
    if (state !== "saved") return;
    done.current?.focus({ preventScroll: true });
    onSaved(); // the lantern rises only now
  }, [state]);

  if (state === "saved")
    return <p className="fi-saved" role="status" tabIndex={-1} ref={done}>{d.coming === "yes" ? t.replyYes : t.replyNo}</p>;
  return (
    <form className="fi-form" data-state={state} onSubmit={submit}>
      <fieldset disabled={state === "sending"}>
        <label>{x.guestName}
          <input required autoComplete="name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </label>
        <div className="fi-choice" role="radiogroup" aria-label={x.attendance}>
          <span>{x.attendance}</span>
          {(["yes", "no"] as const).map((v) => (
            <label key={v}>
              <input type="radio" name="coming" value={v} checked={d.coming === v} onChange={() => setD({ ...d, coming: v })} />
              <i aria-hidden="true" />{v === "yes" ? x.yes : x.no}
            </label>
          ))}
        </div>
        {d.coming === "yes" && (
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
      {state === "error" && <p className="fi-error" role="alert">{x.notSaved}</p>}
      <button className="fi-send" disabled={state === "sending"}><span aria-live="polite">{state === "sending" ? x.sending : x.send}</span></button>
      <p className="fi-by">{t.rsvpBy}</p>
    </form>
  );
}

export function Islands() {
  const [lang, setLang] = useState<Lang>(savedLang);
  const t = TEXT[lang];
  const x = WORDS[lang];
  const and = lang === "si" ? "සහ" : "&";
  const [params] = useSearchParams();
  const guest = params.get("to")?.trim() || "";
  const [phase, setPhase] = useState<"loading" | "veiled" | "parting" | "open">("loading");
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const world = useRef<World | null>(null);
  const wish = useRef<HTMLElement>(null);

  const play = () => audio.current?.play().then(() => setPlaying(true)).catch(() => {});

  useLayoutEffect(() => {
    document.documentElement.classList.add("fi-page");
    history.scrollRestoration = "manual";
    scrollTo(0, 0);
    const e = createWorld(root.current!, {
      ready: () => setPhase("veiled"),
      parting: () => { setPhase("parting"); play(); },
      opened: () => setPhase("open"),
    });
    world.current = e;
    return () => {
      e.destroy();
      world.current = null;
      history.scrollRestoration = "auto";
      document.documentElement.classList.remove("fi-page");
    };
  }, []);

  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("lang", lang); } catch { /* private mode */ }
    world.current?.refresh();
  }, [lang]);

  // the journey exists only once the clouds have parted, so nobody can scroll past them
  useLayoutEffect(() => { if (phase === "open") world.current?.scenes(); }, [phase]);

  const toggleMusic = () => {
    if (!audio.current) return;
    if (playing) { audio.current.pause(); setPlaying(false); } else play();
  };
  const saved = () => {
    // bring the fountain into view, then let the lantern go
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    wish.current?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
    setTimeout(() => world.current?.lantern(), still ? 0 : 700);
  };
  const waiting = phase === "loading" || phase === "veiled";

  return (
    <div className="fi" ref={root} data-phase={phase} lang={lang}>
      <canvas className="fi-sky" aria-hidden="true" />
      <audio ref={audio} src="/paulyudin-wedding-485932.mp3" loop preload="none" />

      <nav className="fi-tools">
        <button type="button" lang={lang === "en" ? "si" : "en"} onClick={() => setLang(lang === "en" ? "si" : "en")}>{lang === "en" ? "සිංහල" : "English"}</button>
        {!waiting && (
          <button type="button" className="fi-music" aria-pressed={playing} aria-label={playing ? t.pauseMusic : t.playMusic} onClick={toggleMusic}><i /><i /><i /><i /></button>
        )}
      </nav>

      <main>
        <section className="fi-hero" data-chapter>
          <div className="fi-stage">
            <div className="fi-words" aria-hidden={waiting}>
              <p data-in>{t.together}</p>
              <h1>
                <span className="fi-name">{t.bride}</span> <span className="fi-amp" data-in>{and}</span> <span className="fi-name">{t.groom}</span>
              </h1>
              <p className="fi-date" data-in>{t.weekday}, {t.fullDate}</p>
            </div>
          </div>
        </section>
        {phase !== "open" && <button type="button" className="fi-swipe"><span>{x.swipe}</span></button>}

        <div className="fi-rest" hidden={phase !== "open"}>
          <section className="fi-garden" data-chapter>
            <div className="fi-stage">
              <div className="fi-letter">
                <svg viewBox="0 0 400 520" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="fi-paper" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor="#fffdf4" /><stop offset=".45" stopColor="#fdf3df" /><stop offset=".8" stopColor="#f8e6c8" /><stop offset="1" stopColor="#eed2a6" /></linearGradient>
                    <linearGradient id="fi-curl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d9b27a" /><stop offset=".35" stopColor="#fff7e2" /><stop offset="1" stopColor="#e2bd86" /></linearGradient>
                  </defs>
                  <path className="fi-sheet" d="M22 40C90 14 150 44 214 30C284 15 336 10 382 34C372 120 392 190 383 270C375 350 391 410 378 486C330 506 280 476 216 492C150 508 84 504 18 482C30 400 8 340 17 258C25 180 8 120 22 40Z" fill="url(#fi-paper)" />
                  <path d="M22 40C90 14 150 44 214 30C284 15 336 10 382 34C384 48 372 58 352 54C300 46 250 54 208 62C150 74 92 48 40 66C24 68 18 54 22 40Z" fill="url(#fi-curl)" />
                  <path d="M378 486C330 506 280 476 216 492C150 508 84 504 18 482C16 468 28 458 44 462C100 476 150 480 210 466C270 452 320 474 360 462C378 460 382 474 378 486Z" fill="url(#fi-curl)" />
                </svg>
                <div>
                  <h2 data-in>{x.dear(guest)}</h2>
                  <p data-in>{x.letter}</p>
                  <p data-in>{x.presence}</p>
                  <p className="fi-signed" data-in>{t.bride} {and} {t.groom}</p>
                </div>
              </div>
            </div>
          </section>

          <section className="fi-pair" data-chapter>
            <div className="fi-stage">
              <Person who="bride" lang={lang} />
              <Person who="groom" lang={lang} />
              <h2>{x.pair}</h2>
              <p className="fi-both" aria-hidden="true"><span>{t.bride}</span><span>{t.groom}</span></p>
            </div>
          </section>

          <section className="fi-time" data-chapter>
            <div className="fi-stage">
              <div className="fi-words"><h2>{x.time}</h2><p>{t.weekday}, {t.fullDate}</p></div>
              <Orbs lang={lang} />
            </div>
          </section>

          <section className="fi-road" data-chapter>
            <div className="fi-stage">
              <h2>{x.path}</h2>
              <ol>
                {EVENTS.map((e, i) => (
                  <li className="fi-stop" key={i}>
                    <h3>{x.events[i]}</h3>
                    <p>{e.from == null ? x.times[i] : t.timeline[e.from].time}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          <section className="fi-venue" data-chapter>
            <div className="fi-stage">
              <div className="fi-words">
                <p data-in>{x.arrive}</p>
                <h2 data-in>{x.venue}</h2>
                <address data-in>{x.address}</address>
              </div>
              <a className="fi-pin" data-in href={DIRECTIONS} target="_blank" rel="noreferrer">
                <svg viewBox="0 0 40 52" aria-hidden="true"><path d="M20 2C9.500 2 2 9.900 2 19.600 2 32 20 50 20 50s18-18 18-30.400C38 9.900 30.500 2 20 2Z" /><path className="h" d="M20 28s-8-4.800-8-10.200A4.300 4.300 0 0 1 20 15.600a4.300 4.300 0 0 1 8 2.200C28 23.200 20 28 20 28Z" /></svg>
                <span>{x.map}</span>
              </a>
            </div>
          </section>

          <section className="fi-wish" data-chapter ref={wish}>
            <header><h2>{x.wish}</h2><p>{x.wishSub}</p></header>
            <Wish guest={guest} lang={lang} onSaved={saved} />
          </section>

          <footer className="fi-end" data-chapter>
            <div className="fi-stage">
              <div className="fi-words">
                <blockquote data-in>{x.forever}</blockquote>
                <p className="fi-end-names" data-in>{t.bride} {and} {t.groom}</p>
              </div>
              <div className="fi-close">
                <p data-in>{x.thanks}</p>
                <p className="fi-credit" lang="en" data-in>
                  Want a beautiful wedding website like this? Create yours with{" "}
                  <a href="https://wa.me/94707819074" target="_blank" rel="noreferrer">invitemint</a>
                </p>
              </div>
            </div>
          </footer>
        </div>
      </main>
    </div>
  );
}
