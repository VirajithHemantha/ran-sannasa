import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Lang } from "./wedding";

/** "Scroll down" and three falling arrows at the foot of the screen, for as long as there is more of the invitation below. */
export function ScrollCue({ lang, look }: { lang: Lang; look: "paper" | "emerald" | "cloud" | "night" }) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const check = () => {
      const h = document.documentElement;
      const typing = document.activeElement?.matches("input:not([type=radio]), select, textarea");
      setOn(getComputedStyle(h).overflowY !== "hidden" && !typing && h.scrollHeight - innerHeight - scrollY > 90);
    };
    check();
    // the page also grows without a scroll: when the invitation opens, or a form gives way to its thanks
    const id = setInterval(check, 500);
    addEventListener("scroll", check, { passive: true });
    return () => { clearInterval(id); removeEventListener("scroll", check); };
  }, []);
  return createPortal(
    <div className={`cue is-${look}`} data-on={on} lang={lang} aria-hidden="true">
      <span>{lang === "si" ? "පහළට යන්න" : "Scroll down"}</span>
      <svg viewBox="0 0 24 25"><path d="M4 2l8 6 8-6" /><path d="M4 9l8 6 8-6" /><path d="M4 16l8 6 8-6" /></svg>
    </div>, document.body);
}
