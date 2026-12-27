/**
 * A painting that breathes. The small map beside each picture says what moves:
 * red is water or lamplight, green is what the breeze touches, blue is how near things stand.
 */
const VERT = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x,1.-a.y);gl_Position=vec4(a*2.-1.,0.,1.);}";
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D I,M;uniform vec2 S,O,T;uniform float t,lit,lamp,sun;
void main(){
  vec2 p=mix(vec2(.5),O+v*S,.965);
  float d=texture2D(M,p).b;p+=T*(d-.45)*.034;
  vec3 m=texture2D(M,p).rgb;
  float w=sin(t*1.05+p.y*13.+p.x*9.)+.5*sin(t*1.9+p.x*31.);
  p+=m.g*vec2(.0042*w,.0016*sin(t*1.4+p.x*22.));
  float r=m.r*(1.-lamp);
  p+=r*vec2(.0035*sin(p.y*230.+t*2.1),.0016*sin(p.y*160.-t*1.6));
  vec3 c=texture2D(I,p).rgb;
  c+=r*pow(max(0.,sin(p.x*110.+t*.9)*sin(p.y*290.-t*1.7)),5.)*.55*vec3(1.,.86,.6);
  float on=smoothstep(0.,1.,lit*1.7-abs(p.x-.5)*1.4);
  c*=mix(1.,mix(.40,1.,on),lamp);
  c+=lamp*on*m.r*c*(.20+.08*sin(t*3.1+p.x*40.));
  float b=(v.x*.9+v.y*.55)*7.-t*.10;
  float beam=pow(.5+.5*sin(b),5.)+.6*pow(.5+.5*sin(b*2.3+1.),7.);
  c+=sun*beam*(1.-v.y*.75)*vec3(1.,.84,.52)*.17;
  gl_FragColor=vec4(c,1.);
}`;

export type Painting = { set(o: Partial<{ lit: number }>): void; stop(): void };

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export function paint(cv: HTMLCanvasElement, name: string, focus: [number, number], o: { lamp?: boolean; sun?: number } = {}): Painting {
  const state = { lit: o.lamp ? 0 : 1 };
  let dead = false, raf = 0, gl: WebGLRenderingContext | null = null;
  const at = { x: 0, y: 0 }, to = { x: 0, y: 0 };
  const lean = (e: PointerEvent) => { to.x = e.clientX / innerWidth - 0.5; to.y = e.clientY / innerHeight - 0.5; };
  addEventListener("pointermove", lean, { passive: true });
  Promise.all([load(`/book/s-${name}.webp`), load(`/book/s-${name}-map.webp`)]).then(([img, map]) => {
    if (dead) return;
    const g = gl = cv.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" }); if (!g) return;
    const pr = g.createProgram()!;
    for (const [k, s] of [[g.VERTEX_SHADER, VERT], [g.FRAGMENT_SHADER, FRAG]] as const) { const h = g.createShader(k)!; g.shaderSource(h, s); g.compileShader(h); g.attachShader(pr, h); }
    g.linkProgram(pr); if (!g.getProgramParameter(pr, g.LINK_STATUS)) return; // the still picture beneath stays in view
    g.useProgram(pr); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    const a = g.getAttribLocation(pr, "a"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    [img, map].forEach((im, i) => {
      g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im);
      for (const [k, v] of [[g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
    });
    const u = (n: string) => g.getUniformLocation(pr, n), U = { S: u("S"), O: u("O"), T: u("T"), t: u("t"), lit: u("lit") };
    g.uniform1i(u("I"), 0); g.uniform1i(u("M"), 1); g.uniform1f(u("lamp"), o.lamp ? 1 : 0); g.uniform1f(u("sun"), o.sun ?? 1);
    const t0 = performance.now(), dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 1.75 : 2); let w = 0, h = 0;
    const frame = (now: number) => {
      if (dead) return; raf = requestAnimationFrame(frame); if (document.hidden) return;
      const cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return;
      if (cw !== w || ch !== h) {
        w = cw; h = ch; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); g.viewport(0, 0, cv.width, cv.height);
        const k = Math.max(w / img.width, h / img.height), sx = w / k / img.width, sy = h / k / img.height;
        g.uniform2f(U.S, sx, sy); g.uniform2f(U.O, (1 - sx) * focus[0], (1 - sy) * focus[1]);
      }
      const t = (now - t0) / 1000; at.x += (to.x - at.x) * 0.05; at.y += (to.y - at.y) * 0.05;
      g.uniform1f(U.t, t); g.uniform1f(U.lit, state.lit); g.uniform2f(U.T, Math.sin(t * 0.42) * 0.55 + at.x * 1.5, Math.cos(t * 0.33) * 0.28 + at.y * 0.8);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4); cv.style.opacity = "1";
    };
    raf = requestAnimationFrame(frame);
  }).catch(() => {});
  return {
    set: (p) => Object.assign(state, p),
    stop() { dead = true; cancelAnimationFrame(raf); removeEventListener("pointermove", lean); cv.style.opacity = ""; gl?.getExtension("WEBGL_lose_context")?.loseContext(); },
  };
}
