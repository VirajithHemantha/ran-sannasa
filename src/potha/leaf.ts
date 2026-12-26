/** Leaves are bent by slicing them into hinged strips, each carrying a copy of the page art. */
const el = (cls: string, parent?: HTMLElement) => {
  const d = document.createElement("div");
  d.className = cls;
  parent?.append(d);
  return d;
};

/** A copy of a leaf that keeps what the guest typed but cannot be focused or announced. */
function copyOf(leaf: HTMLElement) {
  const c = leaf.cloneNode(true) as HTMLElement;
  const from = leaf.querySelectorAll<HTMLInputElement>("input,select,textarea");
  c.querySelectorAll<HTMLInputElement>("input,select,textarea").forEach((n, i) => { n.value = from[i].value; });
  c.removeAttribute("style");
  c.classList.add("is-copy");
  return c;
}

/** One rigid slice of a leaf: `y`..`y + h` on the front, plain leaf on the back. */
export function panel(leaf: HTMLElement, y: number, h: number, H: number) {
  const s = el("pp-strip");
  s.style.height = `${h}px`;
  const front = el("pp-face", s);
  const back = el("pp-face pp-back", s);
  const a = copyOf(leaf);
  a.style.height = `${H}px`;
  a.style.top = `${-y}px`;
  front.append(a);
  const b = el("pp-leaf is-copy", back);
  b.innerHTML = "<i class='l-plain'></i>";
  b.style.height = `${H}px`;
  b.style.top = `${-y}px`;
  return s;
}

export class Turning {
  readonly root = el("pp-turn");
  private strips: HTMLElement[] = [];
  private source: HTMLElement | null = null;

  constructor(host: HTMLElement, public count: number) {
    this.root.setAttribute("aria-hidden", "true");
    this.root.inert = true;
    host.append(this.root);
  }

  build(leaf: HTMLElement) {
    if (this.source === leaf) return;
    this.clear();
    this.source = leaf;
    const H = leaf.offsetHeight;
    const h = H / this.count;
    let parent: HTMLElement = this.root;
    for (let i = 0; i < this.count; i++) {
      const s = panel(leaf, i * h, h, H);
      s.style.top = i ? `${h}px` : "0";
      parent.append(s);
      this.strips.push(s);
      parent = s;
    }
  }

  /** p: 0 lying flat, 1 turned away. The loose edge leads and the hinge follows. */
  pose(p: number) {
    const lift = Math.sin(Math.PI * Math.min(1, p * 1.04));
    const hinge = 106 * p * p * (3 - 2 * p);
    let angle = hinge;
    const bends = this.strips.map((_, i) => (i ? (lift * (2.2 + (i / this.count) * 6.2) * 12) / this.count : 0));
    // light falls off smoothly along the bend, so each strip shades towards the next
    const light = (deg: number) => {
      const a = (deg * Math.PI) / 180;
      return [Math.min(0.5, 0.36 * Math.sin(a) ** 2 + 0.12 * Math.max(0, Math.min(1, (deg - 80) / 25))), 0.42 * Math.max(0, Math.sin(a * 2.6)) * lift];
    };
    this.strips.forEach((s, i) => {
      angle += bends[i];
      s.style.transform = `rotateX(${(i ? bends[i] : hinge).toFixed(3)}deg)`;
      // which side faces us is decided here as well as in CSS: some phones get backface-visibility wrong
      (s.firstElementChild as HTMLElement).style.visibility = angle > 95 ? "hidden" : "visible";
      (s.children[1] as HTMLElement).style.visibility = angle < 80 ? "hidden" : "visible";
      const [d1, g1] = light(angle - bends[i] / 2), [d2, g2] = light(angle + (bends[i + 1] ?? 0) / 2);
      s.style.setProperty("--dark", d1.toFixed(3));
      s.style.setProperty("--dark2", d2.toFixed(3));
      s.style.setProperty("--glow", g1.toFixed(3));
      s.style.setProperty("--glow2", g2.toFixed(3));
    });
    this.root.style.setProperty("--o", String(Math.max(0, Math.min(1, (1 - p) / 0.2))));
  }

  clear() {
    this.root.replaceChildren();
    this.strips = [];
    this.source = null;
  }
}
