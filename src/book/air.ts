/** Gold dust and lily petals adrift in the light, on one small canvas. */
export function air(cv: HTMLCanvasElement) {
  const c = cv.getContext("2d"); if (!c) return () => {};
  const small = innerWidth < 700, R = Math.random; let W = 0, H = 0, raf = 0, last = 0;
  const pics = [1, 2, 3, 4].map((i) => { const m = new Image(); m.src = `/book/petal${i}.webp`; return m; });
  const dust = Array.from({ length: small ? 26 : 54 }, () => ({ x: R(), y: R(), r: 0.6 + R() * 1.7, v: 0.006 + R() * 0.014, s: R() * 9 }));
  const petals = Array.from({ length: small ? 5 : 9 }, (_, i) => ({ x: R(), y: R(), w: 11 + R() * 13, v: 0.022 + R() * 0.022, s: R() * 9, m: pics[i % 4] }));
  const glow = document.createElement("canvas"); glow.width = glow.height = 32; const g = glow.getContext("2d")!, q = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  q.addColorStop(0, "rgba(255,244,205,1)"); q.addColorStop(0.25, "rgba(255,214,120,.75)"); q.addColorStop(1, "rgba(240,180,70,0)"); g.fillStyle = q; g.fillRect(0, 0, 32, 32);
  const size = () => { const d = Math.min(devicePixelRatio || 1, small ? 1.5 : 2); W = innerWidth; H = innerHeight; cv.width = W * d; cv.height = H * d; c.setTransform(d, 0, 0, d, 0, 0); };
  size(); addEventListener("resize", size);
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame); if (document.hidden) return; const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now; c.clearRect(0, 0, W, H);
    for (const p of dust) { p.y -= p.v * dt * 2; if (p.y < -0.03) { p.y = 1.03; p.x = R(); } const s = p.r * 7; c.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(t * 0.8 + p.s)); c.drawImage(glow, (p.x + 0.02 * Math.sin(t * 0.4 + p.s)) * W - s / 2, p.y * H - s / 2, s, s); }
    for (const p of petals) {
      p.y += p.v * dt * 1.6; if (p.y > 1.06) { p.y = -0.06; p.x = R(); } if (!p.m.naturalWidth) continue;
      const h = (p.w * p.m.naturalHeight) / p.m.naturalWidth; c.globalAlpha = 0.9; c.save(); c.translate((p.x + 0.05 * Math.sin(t * 0.55 + p.s)) * W, p.y * H); c.rotate(Math.sin(t * 0.7 + p.s) * 1.3 + p.s); c.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 0.9 + p.s))); c.drawImage(p.m, -p.w / 2, -h / 2, p.w, h); c.restore();
    }
  };
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); removeEventListener("resize", size); };
}
