const SCRIPT_URL = import.meta.env.VITE_SCRIPT_URL as string | undefined;

/**
 * Saves a reply and resolves only when the sheet itself answers "Success".
 * A form-encoded POST needs no CORS preflight, and Apps Script lets the page read its answer.
 * The sheet has the columns name, guests and dietary; the personal message goes in the last one.
 */
export async function saveReply(d: { name: string; coming: string; guests: string; message: string }) {
  if (!SCRIPT_URL) throw new Error("VITE_SCRIPT_URL is not defined");
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 30_000);
  try {
    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      signal: stop.signal,
      body: new URLSearchParams({
        formType: "rsvp",
        name: d.name.trim(),
        guests: d.coming === "yes" ? d.guests : "0",
        dietary: d.message.trim() ? `Message: ${d.message.trim()}` : "",
      }),
    });
    const answer = (await res.text()).trim();
    if (!res.ok || answer !== "Success") throw new Error(`Reply not saved: ${answer.slice(0, 200)}`);
  } finally {
    clearTimeout(timer);
  }
}
