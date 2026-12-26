import { Component, lazy, type ComponentType, type ReactNode } from "react";

const KEY = "reloaded-at";

/** Reload once, but never in a loop: a second failure within a minute shows the message instead. */
function reloadOnce() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    return false; // without storage we could not tell a first failure from a tenth
  }
  location.reload();
  return true;
}

/**
 * Loads a page's code, trying again on a weak signal. If the file is truly gone, the phone is
 * holding a page from before the last update, and a reload fetches the current one.
 */
export function lazyPage(get: () => Promise<{ default: ComponentType }>) {
  return lazy(async () => {
    for (let i = 0; ; i++) {
      try {
        return await get();
      } catch (e) {
        if (i < 2) await new Promise((r) => setTimeout(r, 700 * (i + 1)));
        else if (reloadOnce()) return new Promise<never>(() => {});
        else throw e;
      }
    }
  });
}

export class Resilient extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error("Page failed", e); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main style={{ minHeight: "100vh", display: "grid", placeContent: "center", gap: 18, padding: 24, textAlign: "center", background: "#ecd0a6", color: "#43200f", font: "600 20px/1.5 'Cormorant Garamond', 'Abhaya Libre', Georgia, serif" }}>
        <p lang="si">ආරාධනය විවෘත කිරීමට නොහැකි විය.<br />අන්තර්ජාල සම්බන්ධතාව පරීක්ෂා කරන්න.</p>
        <p>The invitation could not open. Please check your connection.</p>
        <button type="button" onClick={() => location.reload()} style={{ minHeight: 48, border: 0, borderBottom: "1.5px solid #a8701c", background: "none", color: "inherit", font: "inherit", cursor: "pointer", justifySelf: "center" }}>නැවත උත්සාහ කරන්න · Try again</button>
      </main>
    );
  }
}
