import { ScrollCue } from "./ScrollCue";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createOpening, type SceneRefs } from "./scene/opening";
import { Invitation } from "./Invitation";
import { TEXT, type Lang } from "./wedding";

gsap.registerPlugin(ScrollTrigger);

/** The parchment art is a fixed head and foot with a mirrored strip repeated between them. */
function fitParchment(el: HTMLElement) {
  const w = el.clientWidth;
  const half = (w * 600) / 856;
  const mid = el.clientHeight - (w * (314 + 230)) / 856;
  let n = Math.max(1, Math.round(mid / half));
  if (n % 2 === 0) n += mid / half > n ? 1 : -1; // odd count, so the strip meets the foot seamlessly
  el.style.setProperty("--tile", `${(2 * mid) / n}px`);
}

function savedLang(): Lang {
  try {
    return localStorage.getItem("lang") === "si" ? "si" : "en";
  } catch {
    return "en"; // storage can be blocked in private browsing
  }
}

export function Sannasa() {
  const [lang, setLang] = useState<Lang>(savedLang);
  const t = TEXT[lang];
  const [params] = useSearchParams();
  const guest = params.get("to")?.trim() || "";
  const [ready, setReady] = useState(false);
  const [opened, setOpened] = useState(false);
  const [playing, setPlaying] = useState(false);
  const audio = useRef<HTMLAudioElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const parchment = useRef<HTMLDivElement>(null);

  const play = () => audio.current?.play().then(() => setPlaying(true)).catch(() => {});

  useEffect(() => {
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    document.documentElement.classList.add("is-sealed");
    const ac = new AbortController();
    let stop: (() => void) | null | undefined;
    const $ = (n: string) => root.current!.querySelector(`[data-s="${n}"]`) as HTMLElement;
    const refs = Object.fromEntries(
      ["silk", "overlay", "sannasa", "topRod", "topBody", "seal", "tasselL", "tasselR", "clip", "sheen", "roller", "rollerBody", "cord", "hint"]
        .map((k) => [k, $(k)]),
    ) as unknown as SceneRefs;

    const g = gsap.context(() => {
      gsap.set("[data-hero]", { autoAlpha: 0, y: 14 });
    }, root);

    createOpening(refs, {
      onReady: () => setReady(true),
      onUnveil: play,
      onOpened: () => {
        document.documentElement.classList.remove("is-sealed");
        setOpened(true);
        g.add(() => {
          gsap.to("[data-hero]", { autoAlpha: 1, y: 0, duration: 1.5, stagger: 0.26, ease: "power2.out" });
          gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((n) =>
            gsap.from(n, {
              autoAlpha: 0, y: 26, duration: 1.3, ease: "power2.out",
              scrollTrigger: { trigger: n, start: "top 88%", once: true },
            }),
          );
        });
      },
    }, ac.signal).then((s) => {
      if (ac.signal.aborted) s?.();
      else stop = s;
    }).catch((e) => {
      // never leave a guest locked out: if the artwork cannot load, show the invitation
      console.error("Opening unavailable", e);
      g.revert();
      document.documentElement.classList.remove("is-sealed");
      refs.clip.style.height = "";
      setReady(true);
      setOpened(true);
    });

    const ro = new ResizeObserver(() => fitParchment(parchment.current!));
    ro.observe(parchment.current!);
    // A touch only counts as a user gesture when the finger lifts, so ask again then.
    addEventListener("pointerup", () => {
      if (audio.current?.paused && refs.cord.dataset.pulled) play();
    }, { signal: ac.signal });

    return () => {
      ac.abort();
      stop?.();
      ro.disconnect();
      g.revert();
      document.documentElement.classList.remove("is-sealed");
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem("lang", lang); } catch { /* the choice just lasts this visit */ }
    ScrollTrigger.refresh();
  }, [lang]);

  const toggle = () => {
    if (playing) { audio.current?.pause(); setPlaying(false); } else play();
  };

  return (
    <div ref={root} className={`stage ${ready ? "is-ready" : ""} ${opened ? "is-open" : ""} lang-${lang}`}>
      <ScrollCue lang={lang} look="paper" />
      <audio ref={audio} src="/songs/sannasa.mp3" loop preload="none" />
      <div className="silk" aria-hidden="true">
        <canvas data-s="silk" />
        <i className="lotus lotus-t" /><i className="lotus lotus-b" />
        <i className="corner c-tl" /><i className="corner c-tr" /><i className="corner c-bl" /><i className="corner c-br" />
      </div>

      <main className="sannasa" data-s="sannasa">
        <div className="rod top-rod" data-s="topRod">
          <canvas className="rod-body" data-s="topBody" aria-hidden="true" />
          <i className="cap cap-l" /><i className="cap cap-r" />
          <i className="loop loop-l" /><i className="loop loop-r" />
          <i className="tassel tassel-l" data-s="tasselL" /><i className="tassel tassel-r" data-s="tasselR" />
          <button type="button" className="seal" data-s="seal" disabled={opened} tabIndex={-1} aria-label="Royal seal of the sun and moon" />
        </div>
        <div className="clip" data-s="clip" style={{ height: 0, overflow: "hidden" }}>
          <div className="parchment" ref={parchment}>
            <div className="paper" aria-hidden="true"><i className="p-mid" /><i className="p-top" /><i className="p-bot" /></div>
            <div inert={!opened}><Invitation guest={guest} lang={lang} /></div>
            <div className="sheen" data-s="sheen" aria-hidden="true" />
          </div>
        </div>
        <div className="rod roller" data-s="roller" aria-hidden="true">
          <canvas className="rod-body" data-s="rollerBody" />
          <i className="cap cap-l" /><i className="cap cap-r" />
        </div>
      </main>

      <canvas className="overlay" data-s="overlay" aria-hidden="true" />
      <div className="hint" data-s="hint" hidden={opened}>
        <div className="langs" role="group" aria-label="Language / භාෂාව">
          <button type="button" lang="si" aria-pressed={lang === "si"} onClick={() => setLang("si")}>සිංහල</button>
          <button type="button" lang="en" aria-pressed={lang === "en"} onClick={() => setLang("en")}>English</button>
        </div>
        {guest && <p className="hint-guest"><span>{t.dear}</span>{guest}</p>}
        <p className="hint-pull">{t.pull}</p>
      </div>
      <button type="button" className="cord" data-s="cord" hidden={opened} aria-label={t.pull} />

      {opened && (
        <button type="button" className="music" onClick={toggle} aria-pressed={playing} aria-label={playing ? t.pauseMusic : t.playMusic}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 17.5V5.2l10-2v12.3" /><ellipse cx="6.6" cy="17.6" rx="2.6" ry="2" /><ellipse cx="16.6" cy="15.6" rx="2.6" ry="2" />
            {!playing && <path d="M3 3l18 18" />}
          </svg>
        </button>
      )}
    </div>
  );
}
