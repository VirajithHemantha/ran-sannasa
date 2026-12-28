import { ScrollCue } from "../ScrollCue";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { TEXT, WEDDING as w, type Lang } from "../wedding";
import { DIRECTIONS, EVENTS, PHOTOS, WORDS } from "./words";
import { saveReply } from "./save";
import { createTreasure, type Treasury } from "./engine";
import "./treasure.css";

const art = (name: string) => `/treasure/${name}.webp`;
const Img = ({ n, c, lazy = true }: { n: string; c?: string; lazy?: boolean }) => (
  <img src={art(n)} alt="" className={c} draggable={false} decoding="async" loading={lazy ? "lazy" : "eager"} />
);

function savedLang(): Lang {
  try { return localStorage.getItem("lang") === "si" ? "si" : "en"; } catch { return "en"; }
}

const initial = (name: string) => [...new Intl.Segmenter("si", { granularity: "grapheme" }).segment(name)][0].segment;
const letterOf = (name: string) => { try { return initial(name); } catch { return name[0]; } };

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

function Gems({ lang }: { lang: Lang }) {
  const t = TEXT[lang];
  const { over, parts } = useCountdown();
  return (
    <>
      <div className="tr-gems" role="timer">
        {parts.map((v, i) => (
          <div className="tr-gem" key={i}>
            <b>{String(v).padStart(2, "0")}</b>
            <span>{t.units[i]}</span>
          </div>
        ))}
      </div>
      {over && <p className="tr-arrived">{t.arrived}</p>}
    </>
  );
}

function Medallion({ who, lang }: { who: "bride" | "groom"; lang: Lang }) {
  const t = TEXT[lang];
  const name = t[who];
  const photo = PHOTOS[who];
  const parents = who === "bride" ? t.brideParents : t.groomParents;
  const relation = who === "bride" ? t.daughter : t.son;
  // Sinhala reads parents first ("… ගේ ආදරණීය දියණිය"), English the other way round
  const lines = lang === "si" ? [...parents, relation] : [relation, ...parents];
  return (
    <article className={`tr-medal is-${who}`}>
      <div className={`tr-cameo ${photo ? "has-photo" : ""}`}>
        {photo ? <img src={photo} alt={name} loading="lazy" /> : <span className="tr-initial" aria-hidden="true">{letterOf(name)}</span>}
        <div className="tr-cameo-text">
          <h3>{name}</h3>
          <p>{lines.map((l) => <span key={l}>{l}</span>)}</p>
        </div>
      </div>
      <Img n="medallion" c="tr-medal-ring" />
    </article>
  );
}

function Reply({ guest, lang }: { guest: string; lang: Lang }) {
  const t = TEXT[lang];
  const x = WORDS[lang];
  const [d, setD] = useState({ name: guest, coming: "yes", guests: "1", message: "" });
  const [state, setState] = useState<"idle" | "sending" | "saved" | "error">("idle");
  const done = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (state === "saved") done.current?.focus({ preventScroll: true }); }, [state]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (state === "sending" || state === "saved") return;
    setState("sending");
    const pressed = new Promise((r) => setTimeout(r, 900));
    try {
      // the seal takes a moment to come down; never confirm before it has, or before the sheet answers
      await saveReply(d);
      await pressed;
      setState("saved");
    } catch (err) {
      console.error(err);
      await pressed;
      setState("error");
    }
  };

  return (
    <form className="tr-parchment" data-state={state} onSubmit={submit}>
      <h2>{x.rsvp}</h2>
      {state === "saved" ? (
        <p className="tr-saved" role="status" tabIndex={-1} ref={done}>{d.coming === "yes" ? t.replyYes : t.replyNo}</p>
      ) : (
        <fieldset disabled={state === "sending"}>
          <p className="tr-by">{t.rsvpBy}</p>
          <label>{x.guestName}
            <input required autoComplete="name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
          </label>
          <div className="tr-choice" role="radiogroup" aria-label={x.attendance}>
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
      )}
      <div className="tr-sealing">
        <Img n="pressed" c="tr-pressed" />
        <button className="tr-seal" aria-label={x.seal} disabled={state === "sending" || state === "saved"}>
          <Img n="seal" />
        </button>
      </div>
      {state !== "saved" && (
        <p className="tr-seal-text" aria-live="polite">{state === "sending" ? x.sealing : x.seal}</p>
      )}
      {state === "error" && <p className="tr-error" role="alert">{x.notSaved}</p>}
    </form>
  );
}

export function Treasure() {
  const [lang, setLang] = useState<Lang>(savedLang);
  const t = TEXT[lang];
  const x = WORDS[lang];
  const [params] = useSearchParams();
  const guest = params.get("to")?.trim() || "";
  const [phase, setPhase] = useState<"loading" | "sealed" | "opening" | "open">("loading");
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const engine = useRef<Treasury | null>(null);

  const play = () => audio.current?.play().then(() => setPlaying(true)).catch(() => {});

  useLayoutEffect(() => {
    document.documentElement.classList.add("tr-page");
    history.scrollRestoration = "manual";
    scrollTo(0, 0);
    const e = createTreasure(root.current!, {
      ready: () => setPhase("sealed"),
      unlock: () => { setPhase("opening"); play(); },
      opened: () => setPhase("open"),
    });
    engine.current = e;
    return () => {
      e.destroy();
      engine.current = null;
      history.scrollRestoration = "auto";
      document.documentElement.classList.remove("tr-page");
    };
  }, []);

  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("lang", lang); } catch { /* private mode */ }
    engine.current?.refresh();
  }, [lang]);

  // the rest of the page exists only once the chest is open, so a sealed chest cannot be scrolled past
  useLayoutEffect(() => { if (phase === "open") engine.current?.scenes(); }, [phase]);

  const toggleMusic = () => {
    if (!audio.current) return;
    if (playing) { audio.current.pause(); setPlaying(false); } else play();
  };

  const n = letterOf(t.bride), a = letterOf(t.groom);

  return (
    <div className="tr" ref={root} data-phase={phase} lang={lang}>
      <ScrollCue lang={lang} look="emerald" />
      <div className="tr-velvet" aria-hidden="true" />
      <canvas className="tr-motes" aria-hidden="true" />
      <audio ref={audio} src="/paulyudin-wedding-485932.mp3" loop preload="none" />

      <nav className="tr-tools">
        <button type="button" lang={lang === "en" ? "si" : "en"} onClick={() => setLang(lang === "en" ? "si" : "en")}>{lang === "en" ? "සිංහල" : "English"}</button>
        {phase !== "loading" && phase !== "sealed" && (
          <button type="button" className="tr-music" aria-pressed={playing} aria-label={playing ? t.pauseMusic : t.playMusic} onClick={toggleMusic}>
            <i /><i /><i /><i />
          </button>
        )}
      </nav>

      <main>
        {/* 01 + 02: the chest, the key and the card it holds */}
        <section className="tr-hero">
          <div className="tr-scene">
            <picture className="tr-hall">
              <source media="(min-aspect-ratio: 1/1)" srcSet={art("hall-w")} />
              <img src={art("hall-m")} alt="" draggable={false} />
            </picture>
            <div className="tr-dusk" aria-hidden="true" />
            <div className="tr-rig">
              <div className="tr-shadow" />
              <div className="tr-chest" aria-hidden="true">
                <Img n="base" c="tr-reflect" lazy={false} />
                <div className="tr-halo" />
                <Img n="open-lid" c="ch-olid" lazy={false} />
                <Img n="open-in" c="ch-oin" lazy={false} />
              </div>
              <div className="tr-card-slot">
                <div className="tr-card" aria-hidden={phase === "loading" || phase === "sealed"}>
                  <Img n="card" c="tr-card-art" lazy={false} />
                  <div className="tr-card-text">
                    <p className="ln">{t.title}</p>
                    <h1>
                      <span className="tr-name">{t.bride}</span>
                      <span className="tr-amp">{lang === "si" ? "සහ" : "&"}</span>
                      <span className="tr-name">{t.groom}</span>
                    </h1>
                    <p className="ln">{x.request}</p>
                    <p className="ln tr-date">{t.fullDate}</p>
                  </div>
                </div>
              </div>
              <div className="tr-chest tr-front" aria-hidden="true">
                <div className="tr-beam" />
                <Img n="open-base" c="ch-obase" lazy={false} />
                <Img n="base" c="ch-base" lazy={false} />
                <Img n="lid" c="ch-lid" lazy={false} />
                <Img n="lock" c="ch-lock" lazy={false} />
                <i className="tr-hole" />
              </div>
            </div>
            <button type="button" className="tr-key" aria-label={x.unlock} disabled={phase !== "sealed"}>
              <span className="tr-key-body"><Img n="key" lazy={false} /></span>
              <Img n="key-tassel" c="tr-tassel" lazy={false} />
            </button>
            <p className="tr-unlock">{x.unlock}</p>
          </div>
        </section>

        <div className="tr-rest" hidden={phase !== "open"}>
          {/* 03 */}
          <section className="tr-track tr-letter-track">
            <div className="tr-stage">
              <div className="tr-coffer">
                <Img n="crown" c="tr-crown" />
                <div className="tr-coffer-in">
                  <div className="tr-letter">
                    <h2>{lang === "si" ? <>{guest || t.honoured}{guest && " වෙත"},</> : <>Dear {guest || "Honoured Guest"},</>}</h2>
                    <p>{x.letter}</p>
                    <p>{x.presence}</p>
                    <Img n="ivory-medallion" c="tr-emboss" />
                  </div>
                  <div className="tr-door is-l" aria-hidden="true"><Img n="leaf-l" c="tr-carve is-top" /><Img n="leaf-l" c="tr-carve" /><Img n="clasp" c="tr-clasp" /></div>
                  <div className="tr-door is-r" aria-hidden="true"><Img n="leaf-l" c="tr-carve is-top" /><Img n="leaf-l" c="tr-carve" /><Img n="clasp" c="tr-clasp" /></div>
                </div>
              </div>
            </div>
          </section>

          {/* 04 */}
          <section className="tr-track tr-pair-track" aria-label={x.pair}>
            <div className="tr-stage">
              <div className="tr-pair">
                <Medallion who="bride" lang={lang} />
                <div className="tr-inf" aria-hidden="true"><Img n="infinity" /></div>
                <Medallion who="groom" lang={lang} />
              </div>
            </div>
          </section>

          {/* 05 */}
          <section className="tr-time">
            <h2>{x.time}</h2>
            <div className="tr-clock">
              <Img n="clock" c="tr-clock-face" />
              <i className="tr-hand is-hour" /><i className="tr-hand is-min" /><i className="tr-hand is-sec" />
              <Img n="hub" c="tr-hub" />
              <i className="tr-glass" />
              <div className="tr-plaque"><p><span>{t.weekday}</span>{t.fullDate}</p></div>
            </div>
            <Gems lang={lang} />
          </section>

          {/* 06 */}
          <section className="tr-path">
            <h2>{x.path}</h2>
            <div className="tr-road">
              <svg className="tr-vine" aria-hidden="true">
                <defs>
                  <linearGradient id="tr-gold" x1="0" x2="1"><stop offset="0" stopColor="#8a5512" /><stop offset=".35" stopColor="#f7d98a" /><stop offset=".6" stopColor="#c98f2c" /><stop offset="1" stopColor="#7a4a0e" /></linearGradient>
                </defs>
                <path className="v-bed" /><path className="v-gold" /><path className="v-lit" />
              </svg>
              <ol>
                {EVENTS.map((e, i) => (
                  <li className="tr-event" key={e.art}>
                    <div className="tr-nest" aria-hidden="true">
                      <i className="tr-well" />
                      <div className="tr-lift"><Img n={e.art} /></div>
                      <i className="tr-lip" />
                    </div>
                    <i className="tr-node" />
                    <div className="tr-when">
                      <h3>{e.from == null ? x.events[i] : t.timeline[e.from].title}</h3>
                      <p>{e.from == null ? x.times[i] : t.timeline[e.from].time}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* 07 */}
          <section className="tr-track tr-palace-track">
            <div className="tr-stage">
              <div className="tr-palace">
                <h2>{x.palace}</h2>
                <div className="tr-casket">
                  <div className="tr-casket-in">
                    <div className="tr-model"><i /><img src={PHOTOS.venue} alt={`${x.venue}, ${x.city}`} loading="lazy" draggable={false} /></div>
                  </div>
                  <div className="tr-casket-lid" aria-hidden="true"><Img n="leaf-l" /><Img n="sunmoon" /><Img n="leaf-l" /></div>
                </div>
                <address><b>{x.venue}</b>{x.city}</address>
                <a className="tr-compass" href={DIRECTIONS} target="_blank" rel="noreferrer"><Img n="compass" /><span>{t.directions}</span></a>
              </div>
            </div>
          </section>

          {/* 08 */}
          <section className="tr-rsvp"><Reply guest={guest} lang={lang} /></section>

          {/* 09 */}
          <footer className="tr-end">
            <div className="tr-end-chest" aria-hidden="true">
              <Img n="open-lid" /><Img n="open-in" />
              <i className="tr-ring-glow" />
              <Img n="rings" c="tr-rings is-dim" /><Img n="rings" c="tr-rings is-lit" />
              <Img n="open-base" />
              <span className="tr-monogram"><Img n="disc" /><b>{n}<i>{lang === "si" ? "·" : "&"}</i>{a}</b></span>
            </div>
            <blockquote>{x.quote}</blockquote>
            <p className="tr-end-names">{t.bride} {lang === "si" ? "සහ" : "&"} {t.groom}</p>
            <p>{x.thanks}</p>
            <p className="tr-credit" lang="en">
              Want a beautiful wedding website like this? Create yours with{" "}
              <a href="https://wa.me/94707819074" target="_blank" rel="noreferrer">invitemint</a>
            </p>
          </footer>
        </div>
      </main>
    </div>
  );
}
