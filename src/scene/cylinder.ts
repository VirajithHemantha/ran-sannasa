/**
 * Paints the engraved gold relief onto a horizontal cylinder.
 * The texture is one full, seamless circumference, so changing `angle`
 * genuinely rolls the rod instead of sliding a picture.
 */
const SLICES = 44;

export class Cylinder {
  private ctx: CanvasRenderingContext2D;
  private wrap: HTMLCanvasElement;
  private w = 0;
  private h = 0;
  private last = NaN;

  constructor(private canvas: HTMLCanvasElement, relief: HTMLImageElement) {
    this.ctx = canvas.getContext("2d")!;
    // two circumferences stacked, so a slice never straddles the seam
    this.wrap = document.createElement("canvas");
    this.wrap.width = relief.naturalWidth;
    this.wrap.height = relief.naturalHeight * 2;
    const c = this.wrap.getContext("2d")!;
    c.drawImage(relief, 0, 0);
    c.drawImage(relief, 0, relief.naturalHeight);
  }

  resize(w: number, h: number) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = this.canvas.width = Math.round(w * dpr);
    this.h = this.canvas.height = Math.round(h * dpr);
    this.last = NaN;
  }

  draw(angle: number) {
    if (!this.w || Math.abs(angle - this.last) < 0.002) return;
    this.last = angle;
    const { ctx, w, h, wrap } = this;
    const turn = wrap.height / 2;
    const sw = Math.min(wrap.width, (w / h) * (turn / Math.PI));
    const sx = (wrap.width - sw) / 2;

    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < SLICES; i++) {
      const y0 = i / SLICES;
      const y1 = (i + 1) / SLICES;
      const a0 = Math.asin(y0 * 2 - 1);
      const a1 = Math.asin(y1 * 2 - 1);
      let v = ((a0 - angle) / (Math.PI * 2) + 0.5) % 1;
      if (v < 0) v += 1;
      const sh = Math.max(1, ((a1 - a0) / (Math.PI * 2)) * turn);
      ctx.drawImage(wrap, sx, v * turn, sw, sh, 0, y0 * h, w, h / SLICES + 1);
    }

    const shade = ctx.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, "#5b3a14");
    shade.addColorStop(0.07, "#f7e2b4");
    shade.addColorStop(0.26, "#ffffff");
    shade.addColorStop(0.5, "#fff0cc");
    shade.addColorStop(0.78, "#c9a266");
    shade.addColorStop(0.92, "#8f6228");
    shade.addColorStop(1, "#2a1505");
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, w, h);

    const shine = ctx.createLinearGradient(0, 0, 0, h);
    shine.addColorStop(0.08, "rgba(255,226,150,0)");
    shine.addColorStop(0.24, "rgba(255,238,190,.5)");
    shine.addColorStop(0.42, "rgba(255,226,150,0)");
    shine.addColorStop(0.86, "rgba(255,180,90,0)");
    shine.addColorStop(0.94, "rgba(255,180,90,.2)");
    shine.addColorStop(1, "rgba(255,180,90,0)");
    ctx.globalCompositeOperation = "screen";
    ctx.fillStyle = shine;
    ctx.fillRect(0, 0, w, h);
  }
}
