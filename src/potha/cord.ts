type P = { x: number; y: number };

/** Lays the photographed braid along a path, slice by slice. */
export function layCord(ctx: CanvasRenderingContext2D, tile: HTMLImageElement, path: P[], w: number, off = 0) {
  if (path.length < 2) return;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.save();
  ctx.translate(w * 0.3, w * 0.55);
  ctx.beginPath();
  path.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.strokeStyle = "rgba(38,12,2,.2)";
  ctx.lineWidth = w * 1.5;
  ctx.stroke();
  ctx.lineWidth = w * 1.05;
  ctx.stroke();
  ctx.restore();

  const k = tile.height / w; // source px per screen px
  const step = Math.max(2, w * 0.3);
  let run = off;
  let carry = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.01) continue;
    const c = dx / d, s = dy / d;
    let t = carry;
    for (; t < d; t += step) {
      const sw = (step + 0.9) * k;
      const sx = (run * k) % (tile.width - sw);
      ctx.save();
      ctx.transform(c, s, -s, c, a.x + c * t, a.y + s * t);
      ctx.drawImage(tile, sx, 0, sw, tile.height, -0.45, -w / 2, step + 0.9, w);
      ctx.restore();
      run += step;
    }
    carry = t - d;
  }
}

/** Bakes an image and its soft shadow once, so frames never pay for the blur. */
export function sprite(img: HTMLImageElement, w: number, h: number, blur: number, dy: number) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const pad = blur * 2 + dy;
  const c = document.createElement("canvas");
  c.width = (w + pad * 2) * dpr;
  c.height = (h + pad * 2) * dpr;
  const x = c.getContext("2d")!;
  x.scale(dpr, dpr);
  x.shadowColor = "rgba(48,18,2,.5)";
  x.shadowBlur = blur * dpr;
  x.shadowOffsetY = dy * dpr;
  x.shadowOffsetX = dy * 0.4 * dpr;
  x.imageSmoothingQuality = "high";
  x.drawImage(img, pad, pad, w, h);
  return { c, pad, w: w + pad * 2, h: h + pad * 2 };
}
