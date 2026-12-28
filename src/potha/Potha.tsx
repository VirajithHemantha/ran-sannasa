import { Credit } from "../Credit";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Blessing, Countdown, LangContext, Rsvp } from "../Invitation";
import { TEXT, WEDDING as w, type Lang } from "../wedding";
import { createPotha, type Engine } from "./engine";
import "./potha.css";

/** Lines that exist only in this edition; every wedding detail comes from ../wedding. */
const EXTRA = {
  en: {
    front: ["Wedding", "Invitation"],
    untie: "Untie the golden cord to discover our invitation.",
    venue: "ITC Ratnadipa",
    city: "Colombo",
    next: "Next page",
    prev: "Previous page",
    loading: "Your invitation is on its way",
    thanks: "Your presence and your blessings are the greatest gift we could receive.",
    leaf: (i: number) => `Leaf ${i} of 8`,
  },
  si: {
    front: ["මංගල", "ආරාධනා"],
    untie: "අපගේ ආරාධනය කියවීමට රන් පොට ලිහන්න.",
    venue: "ITC Ratnadipa",
    city: "කොළඹ",
    next: "ඊළඟ පිටුව",
    prev: "කලින් පිටුව",
    loading: "ඔබගේ ආරාධනය සූදානම් වෙමින් පවතී",
    thanks: "ඔබගේ පැමිණීමත් ආශීර්වාදයත් අපට ලැබෙන අගනාම තිළිණයයි.",
    leaf: (i: number) => `පිටුව ${i} / 8`,
  },
};

/** The venue of this edition, the hotel drawn on its leaf. */
const DIRECTIONS = "https://www.google.com/maps/search/?api=1&query=ITC+Ratnadipa+Colombo";

const Art = () => <><i className="l-top" /><i className="l-mid" /><i className="l-bot" /></>;

function Leaf({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className={`pp-leaf leaf-${name}`} data-page={name}>
      <Art />
      <div className="pp-ink">{children}</div>
    </section>
  );
}

const Rule = () => <span className="pp-rule" aria-hidden="true" />;

function savedLang(): Lang {
  try { return localStorage.getItem("lang") === "si" ? "si" : "en"; } catch { return "en"; }
}

export function Potha() {
  const [lang, setLang] = useState<Lang>(savedLang);
  const t = TEXT[lang];
  const and = lang === "si" ? "සහ" : "&";
  const x = EXTRA[lang];
  const [params] = useSearchParams();
  const guest = params.get("to")?.trim() || "";
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState(false);
  const [page, setPage] = useState(0);
  const [playing, setPlaying] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const engine = useRef<Engine | null>(null);

  const play = () => audio.current?.play().then(() => setPlaying(true)).catch(() => {});

  useEffect(() => {
    const html = document.documentElement;
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    html.classList.add("is-sealed", "is-potha");
    const theme = document.querySelector('meta[name="theme-color"]');
    const was = theme?.getAttribute("content");
    theme?.setAttribute("content", "#ecd0a6");
    const ac = new AbortController();
    const el = root.current!;
    createPotha(el, {
      onReady: () => setReady(true),
      onUntie: play,
      onOpened: () => setOpened(true),
      onPage: setPage,
    }, ac.signal).then((e) => {
      if (ac.signal.aborted) e?.destroy();
      else engine.current = e;
    }).catch((e) => {
      // if the artwork cannot load, the invitation still has to be readable
      console.error("Manuscript unavailable", e);
      html.classList.remove("is-sealed");
      el.toggleAttribute("data-plain", true);
      el.toggleAttribute("data-open", true);
      setReady(true);
      setOpened(true);
    });
    // on touch screens sound is only allowed once the finger lifts
    addEventListener("pointerup", () => {
      if (audio.current?.paused && el.dataset.untied === "1") { el.dataset.untied = "2"; play(); }
    }, { signal: ac.signal });
    return () => {
      ac.abort();
      engine.current?.destroy();
      engine.current = null;
      html.classList.remove("is-sealed", "is-potha");
      if (was) theme?.setAttribute("content", was);
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("lang", lang); } catch { /* the choice just lasts this visit */ }
    engine.current?.refresh();
  }, [lang]);

  const toggle = () => {
    if (playing) { audio.current?.pause(); setPlaying(false); } else play();
  };

  const names = <><span>{t.bride}</span> <em>{and}</em> <span>{t.groom}</span></>;
  const person = (emblem: "moon" | "sun", name: string, relation: string, parents: string[]) => (
    <div className="pp-person">
      <i className={`em-${emblem}`} aria-hidden="true" />
      <h3>{name}</h3>
      {/* Sinhala names the parents first */}
      {lang === "en" && <p className="pp-soft">{relation}</p>}
      <p className="pp-parents">{parents[0]}<br />{parents[1]}</p>
      {lang === "si" && <p className="pp-soft">{relation}</p>}
    </div>
  );

  return (
    <LangContext value={lang}>
      <div ref={root} className={`pp pp-${lang} ${ready ? "is-ready" : ""}`}>
        <audio ref={audio} src="/songs/potha.mp3" loop preload="none" />
        <div className="pp-probe" data-p="probe" aria-hidden="true" />
        <div className="pp-cloth" data-p="cloth" aria-hidden="true"><i className="pp-ray" /><i className="pp-ray ray-b" /></div>

        <main className="pp-book" data-p="book">
          <i className="pp-shadow" aria-hidden="true" />
          <i className="pp-shadow pp-shadow-leaf" aria-hidden="true" />
          <i className="pp-base" aria-hidden="true" />
          <div className="pp-scene" aria-hidden="true">
            <div className="pp-lid" data-p="lid">
              <div className="lid-front"><div className="pp-gilt gilt-lid"><i data-p="giltLid" /></div></div><i className="lid-inner" /><i className="lid-rim" />
            </div>
          </div>
          <i className="pp-glow" data-p="glow" aria-hidden="true" />
          <div className="pp-leaves" data-p="leaves">
            <div className="pp-under" data-p="under" aria-hidden="true"><i /><i /><i /><i /><i /></div>
            <div className="pp-blank" data-p="blank" aria-hidden="true" />

            <Leaf name="hero">
              <div className="pp-union" aria-hidden="true"><i className="em-sun" /><i className="em-moon" /></div>
              <p className="pp-title" lang={lang}>{t.title}</p>
              <h1>{names}</h1>
              <p className="pp-date">{t.fullDate}</p>
            </Leaf>

            <Leaf name="guest">
              {guest && <p className="pp-soft">{t.dear}</p>}
              <h2 className="pp-guest">{guest || t.honoured}</h2>
              <Rule />
              <p className="pp-prose">{t.invite}</p>
            </Leaf>

            <Leaf name="couple">
              {person("moon", t.bride, t.daughter, t.brideParents)}
              <p className="pp-amp" aria-hidden="true">{and}</p>
              {person("sun", t.groom, t.son, t.groomParents)}
            </Leaf>

            <Leaf name="date">
              <h2>{t.dayTitle}</h2>
              <div className="pp-day"><span>{t.weekday}</span><b>{w.day}</b><span>{t.month}</span></div>
              <p className="pp-year">{w.year}</p>
              <Countdown />
            </Leaf>

            <Leaf name="ceremony">
              <h2>{t.ceremonyTitle}</h2>
              <ol className="pp-times">
                {t.timeline.map((e) => (
                  <li key={e.title}>
                    <time>{e.time}</time>
                    <h3>{e.title}</h3>
                  </li>
                ))}
              </ol>
            </Leaf>

            <Leaf name="venue">
              <h2>{t.venueTitle}</h2>
              <p className="pp-venue">{x.venue} <span>{x.city}</span></p>
              <i className="pp-hotel" aria-hidden="true" />
              <a className="pp-link" href={DIRECTIONS} target="_blank" rel="noopener noreferrer">{t.directions}</a>
            </Leaf>

            <Leaf name="rsvp">
              <h2>{t.rsvpTitle}</h2>
              <p className="pp-soft">{t.rsvpBy}</p>
              <Rsvp guest={guest} />
            </Leaf>

            <Leaf name="thanks">
              <p className="pp-title" lang={lang}>{t.thankYou}</p>
              <p className="pp-prose">{x.thanks}</p>
              <p className="pp-sign">{names}</p>
              <Rule />
              <Blessing />
              <Credit className="pp-credit" />
            </Leaf>

            <div className="pp-gilt gilt-leaf" aria-hidden="true"><i data-p="giltLeaf" /></div>
            <i className="pp-cast" data-p="cast" aria-hidden="true" />
            <div className="pp-front" data-p="front" aria-hidden="true">
              <i className="fr-leaf" /><i className="fr-halo" />
              <div className="fr-title">
                <i className="em-moon" />
                <div>
                  <p className="fr-names">{t.bride} {and} {t.groom}</p>
                  <p className="fr-words">{x.front[0]}<br />{x.front[1]}</p>
                  <span className="fr-rule" />
                  <p className="fr-date">{t.fullDate}</p>
                </div>
                <i className="em-sun" />
              </div>
            </div>
            <i className="pp-shade" data-p="shade" aria-hidden="true" />
          </div>
        </main>

        <canvas className="pp-overlay" data-p="overlay" aria-hidden="true" />
        <div className="pp-hint" data-p="hint" hidden={opened}><p>{x.untie}</p></div>
        <button type="button" className="pp-seal" data-p="seal" tabIndex={-1} hidden={opened} aria-hidden="true" />
        <button type="button" className="pp-cord" data-p="cord" hidden={opened} aria-label={x.untie} />

        <button type="button" className="pp-flip is-prev" data-p="prev" hidden={!opened || page === 0}>
          <i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M14.5 5 8 12l6.5 7" /></svg></i><span>{x.prev}</span>
        </button>
        <button type="button" className="pp-flip is-next" data-p="next" hidden={!opened || page === 7}>
          <span>{x.next}</span><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9.5 5 16 12l-6.5 7" /></svg></i>
        </button>

        <nav className="pp-tools">
          {(["si", "en"] as const).map((l) => (
            <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>{l === "si" ? "සිංහල" : "EN"}</button>
          ))}
          {opened && (
            <button type="button" className="pp-music" onClick={toggle} aria-pressed={playing} aria-label={playing ? t.pauseMusic : t.playMusic}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 17.5V5.2l10-2v12.3" /><ellipse cx="6.6" cy="17.6" rx="2.6" ry="2" /><ellipse cx="16.6" cy="15.6" rx="2.6" ry="2" />
                {!playing && <path d="M3 3l18 18" />}
              </svg>
            </button>
          )}
        </nav>
        <p className="pp-sr" role="status">{opened ? x.leaf(page + 1) : ""}</p>
        {!ready && <p className="pp-loading" role="status"><i className="em-sun" aria-hidden="true" />{x.loading}</p>}
      </div>
    </LangContext>
  );
}
