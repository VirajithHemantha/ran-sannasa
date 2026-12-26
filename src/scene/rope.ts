export type Pt = { x: number; y: number; px: number; py: number };

const STEP = 1 / 120;
const GRAVITY = 2600;

/** Verlet rope. `head` pins the first point, `tail` (when set) pins the last. */
export class Rope {
  pts: Pt[];
  length: number;
  head: { x: number; y: number } | null;
  tail: { x: number; y: number } | null = null;

  constructor(n: number, x: number, y: number, length: number) {
    this.length = length;
    this.head = { x, y };
    this.pts = Array.from({ length: n }, (_, i) => {
      const py = y + (length * i) / (n - 1);
      return { x, y: py, px: x, py };
    });
  }

  /** Put the rope back at rest below its head. */
  settle(x: number, y: number) {
    this.head = { x, y };
    this.pts.forEach((p, i) => {
      p.x = p.px = x;
      p.y = p.py = y + (this.length * i) / (this.pts.length - 1);
    });
  }

  get end() {
    return this.pts[this.pts.length - 1];
  }

  private pin() {
    if (this.head) Object.assign(this.pts[0], this.head);
    if (this.tail) Object.assign(this.end, this.tail);
  }

  step(wind: number) {
    const { pts } = this;
    const seg = this.length / (pts.length - 1);
    for (const p of pts) {
      const vx = (p.x - p.px) * 0.988;
      const vy = (p.y - p.py) * 0.988;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + wind * STEP * STEP;
      p.y += vy + GRAVITY * STEP * STEP;
    }
    for (let k = 0; k < 14; k++) {
      this.pin();
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy) || 1e-4;
        const f = ((d - seg) / d) * 0.5;
        a.x += dx * f;
        a.y += dy * f;
        b.x -= dx * f;
        b.y -= dy * f;
      }
    }
    this.pin();
  }
}

export const ROPE_STEP = STEP;

let bead: HTMLCanvasElement | null = null;
function getBead() {
  if (bead) return bead;
  bead = document.createElement("canvas");
  bead.width = 48;
  bead.height = 28;
  const c = bead.getContext("2d")!;
  const g = c.createLinearGradient(0, 0, 0, 28);
  g.addColorStop(0, "#fff0b8");
  g.addColorStop(0.35, "#f7b93c");
  g.addColorStop(0.75, "#c77a14");
  g.addColorStop(1, "#6b3206");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(24, 14, 23, 13, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgba(84,34,4,.6)";
  c.lineWidth = 2;
  c.stroke();
  return bead;
}

/** Draws a plaited gold cord along a polyline. */
export function drawBraid(ctx: CanvasRenderingContext2D, path: { x: number; y: number }[], w: number) {
  if (path.length < 2) return;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let i = 1; i < path.length - 1; i++) {
      const mx = (path[i].x + path[i + 1].x) / 2;
      const my = (path[i].y + path[i + 1].y) / 2;
      ctx.quadraticCurveTo(path[i].x, path[i].y, mx, my);
    }
    ctx.lineTo(path[path.length - 1].x, path[path.length - 1].y);
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // cast shadow, then the dark core between the plaits
  ctx.save();
  ctx.translate(w * 0.35, w * 0.55);
  ctx.strokeStyle = "rgba(20,2,2,.32)";
  ctx.lineWidth = w * 1.25;
  trace();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = "#7a3d08";
  ctx.lineWidth = w * 1.08;
  trace();
  ctx.stroke();

  const img = getBead();
  const gap = w * 0.42;
  let carry = 0;
  let side = 1;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.01) continue;
    const ang = Math.atan2(dy, dx);
    for (let t = carry; t < d; t += gap) {
      ctx.save();
      ctx.translate(a.x + (dx * t) / d, a.y + (dy * t) / d);
      ctx.rotate(ang);
      ctx.translate(0, side * w * 0.2);
      ctx.rotate(side * 0.62);
      ctx.drawImage(img, -w * 0.46, -w * 0.27, w * 0.92, w * 0.54);
      ctx.restore();
      side = -side;
    }
    carry = (gap - ((d - carry) % gap)) % gap;
  }
}
