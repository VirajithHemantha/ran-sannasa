import { useState } from "react";
import { Link } from "react-router-dom";

const PREFIXES = ["Mr.", "Mrs.", "Ms.", "Mr. & Mrs.", "Dr.", "Family"];

export function Admin({ base = "/" }: { base?: string }) {
  const [prefix, setPrefix] = useState(PREFIXES[0]);
  const [name, setName] = useState("");
  const [copied, setCopied] = useState(false);
  const guest = `${prefix} ${name}`.trim();
  const link = name.trim() ? `${location.origin}${base}?to=${encodeURIComponent(guest)}` : "";

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <main className="admin ink">
      <h1>Guest links</h1>
      <p className="prose">Create a personal invitation link for each guest.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (link) copy(); }}>
        <label>Prefix
          <select value={prefix} onChange={(e) => setPrefix(e.target.value)}>
            {PREFIXES.map((p) => <option key={p}>{p}</option>)}
          </select>
        </label>
        <label>Guest name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>Invitation link
          <input readOnly value={link} placeholder="Enter a name above" onFocus={(e) => e.target.select()} />
        </label>
        <button className="royal" disabled={!link}>{copied ? "Copied" : "Copy link"}</button>
      </form>
      <p className="admin-links">
        {link && <a href={link} target="_blank" rel="noreferrer">Preview this invitation</a>}
        <Link to={base}>Back to the site</Link>
      </p>
    </main>
  );
}
