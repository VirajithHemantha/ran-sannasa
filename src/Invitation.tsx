import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { TEXT, WEDDING as w, type Lang } from "./wedding";

export const LangContext = createContext<Lang>("en");
const useText = () => TEXT[useContext(LangContext)];

const SCRIPT_URL = import.meta.env.VITE_SCRIPT_URL as string | undefined;

async function send(data: Record<string, string>) {
  if (!SCRIPT_URL) throw new Error("VITE_SCRIPT_URL is not defined");
  await fetch(SCRIPT_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(data).toString(),
  });
}

function useSend() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const submit = async (data: Record<string, string>) => {
    if (state === "sending") return;
    setState("sending");
    try {
      await send(data);
      setState("sent");
    } catch (e) {
      console.error(e);
      setState("error");
    }
  };
  return { state, submit };
}

const Divider = () => <div className="divider" aria-hidden="true" data-reveal />;

function Heading({ children, sinhala }: { children: ReactNode; sinhala?: string }) {
  return (
    <header data-reveal>
      {sinhala && <p className="si-small gilt" lang="si">{sinhala}</p>}
      <h2>{children}</h2>
    </header>
  );
}

export function Countdown() {
  const t = useText();
  const target = new Date(w.start).getTime();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const left = target - now;
  if (left <= 0) return <p className="prose" data-reveal>{t.arrived}</p>;
  const sec = Math.floor(left / 1000);
  const parts = [
    [t.units[0], Math.floor(sec / 86400)],
    [t.units[1], Math.floor(sec / 3600) % 24],
    [t.units[2], Math.floor(sec / 60) % 60],
    [t.units[3], sec % 60],
  ] as const;
  return (
    <div className="countdown" role="timer" data-reveal>
      {parts.map(([label, v]) => (
        <div key={label}><b className="gilt">{String(v).padStart(2, "0")}</b><span>{label}</span></div>
      ))}
    </div>
  );
}

export function Rsvp({ guest }: { guest: string }) {
  const t = useText();
  const { state, submit } = useSend();
  const [d, setD] = useState({ name: guest, guests: "1", dietary: "" });
  if (state === "sent")
    return <p className="prose sent" role="status">{d.guests === "0" ? t.replyNo : t.replyYes}</p>;
  const onSubmit = (e: FormEvent) => { e.preventDefault(); submit({ ...d, formType: "rsvp" }); };
  return (
    <form onSubmit={onSubmit} data-reveal>
      <label>{t.fullName}
        <input required autoComplete="name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
      </label>
      <label>{t.attendance}
        <select value={d.guests} onChange={(e) => setD({ ...d, guests: e.target.value })}>
          <option value="1">{t.guests[1]}</option>
          <option value="2">{t.guests[2]}</option>
          <option value="3">{t.guests[3]}</option>
          <option value="4">{t.guests[4]}</option>
          <option value="0">{t.guests[0]}</option>
        </select>
      </label>
      <label>{t.dietary}
        <input value={d.dietary} onChange={(e) => setD({ ...d, dietary: e.target.value })} />
      </label>
      {state === "error" && <p className="error" role="alert">{t.sendError}</p>}
      <button className="royal" disabled={state === "sending"}>{state === "sending" ? t.sending : t.sendReply}</button>
    </form>
  );
}

export function Blessing() {
  const t = useText();
  const { state, submit } = useSend();
  const [d, setD] = useState({ name: "", message: "" });
  if (state === "sent") return <p className="prose sent" role="status">{t.blessThanks}</p>;
  const onSubmit = (e: FormEvent) => { e.preventDefault(); submit({ ...d, formType: "wish" }); };
  return (
    <form onSubmit={onSubmit} data-reveal>
      <label>{t.yourName}
        <input required autoComplete="name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
      </label>
      <label>{t.yourMessage}
        <textarea required rows={3} value={d.message} onChange={(e) => setD({ ...d, message: e.target.value })} />
      </label>
      {state === "error" && <p className="error" role="alert">{t.sendError}</p>}
      <button className="royal" disabled={state === "sending"}>{state === "sending" ? t.sending : t.sendBlessing}</button>
    </form>
  );
}

function Person({ name, relation, parents }: { name: string; relation: string; parents: string[] }) {
  const sinhala = useContext(LangContext) === "si";
  const rel = <p className="small">{relation}</p>;
  // Sinhala names the parents first: "...මහත්මියගේ ආදරණීය දියණිය"
  return (
    <div className="person" data-reveal>
      <h3>{name}</h3>
      {!sinhala && rel}
      <p className="parents">{parents[0]}<br />{parents[1]}</p>
      {sinhala && rel}
    </div>
  );
}

export function Invitation({ guest, lang }: { guest: string; lang: Lang }) {
  const t = TEXT[lang];
  return (
    <LangContext value={lang}>
    <div className="ink">
      <section className="hero">
        <p className="si-title gilt" lang="si" data-hero>මංගල ආරාධනා</p>
        <p className="together" data-hero>{t.together}</p>
        <h1 data-hero>
          <span>{t.bride}</span> <em className="gilt">&amp;</em> <span>{t.groom}</span>
        </h1>
        <p className="hero-date" data-hero>{t.fullDate}</p>
      </section>

      <section>
        <Divider />
        <p className="guest" data-reveal>{guest || t.honoured}</p>
        <p className="prose" data-reveal>
          {t.invite}
        </p>
      </section>

      <section>
        <Divider />
        <Person name={t.bride} relation={t.daughter} parents={t.brideParents} />
        <p className="amp gilt" aria-hidden="true" data-reveal>&amp;</p>
        <Person name={t.groom} relation={t.son} parents={t.groomParents} />
      </section>

      <section>
        <Divider />
        <Heading sinhala={t.daySub}>{t.dayTitle}</Heading>
        <div className="date" data-reveal>
          <span>{t.weekday}</span><b className="gilt">{w.day}</b><span>{t.month}</span>
        </div>
        <p className="year" data-reveal>{w.year}</p>
        <Countdown />
      </section>

      <section>
        <Divider />
        <Heading>{t.ceremonyTitle}</Heading>
        <ol className="timeline">
          {t.timeline.map((e) => (
            <li key={e.title} data-reveal>
              <time>{e.time}</time>
              <i aria-hidden="true" />
              <div><h3>{e.title}</h3>{e.sub && <p lang="si">{e.sub}</p>}</div>
            </li>
          ))}
        </ol>
      </section>

      <section>
        <Divider />
        <Heading>{t.venueTitle}</Heading>
        <p className="venue" data-reveal>{t.venue}<br /><span>{t.city}</span></p>
        <div className="map" data-reveal>
          <iframe src={w.mapEmbed} title={`Map to ${t.venue}, ${t.city}`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
        </div>
        <a className="royal" href={w.directions} target="_blank" rel="noopener noreferrer" data-reveal>{t.directions}</a>
      </section>

      <section>
        <Divider />
        <Heading>{t.rsvpTitle}</Heading>
        <p className="prose" data-reveal>{t.rsvpBy}</p>
        <Rsvp guest={guest} />
      </section>

      <section>
        <Divider />
        <Heading>{t.blessTitle}</Heading>
        <Blessing />
      </section>

      <footer>
        <p className="si-title gilt" lang="si" data-reveal>ස්තුතියි</p>
        <p className="foot-names" data-reveal>{t.bride} &amp; {t.groom}</p>
        <p className="small" data-reveal>{t.fullDate}</p>
      </footer>
    </div>
    </LangContext>
  );
}
