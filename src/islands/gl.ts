import MANIFEST from "./layers.json";

/** Every picture was cut out of a 941 x 1672 painting; the manifest keeps where each piece came from. */
export type Piece = keyof typeof MANIFEST;
const PIECES = MANIFEST as Record<Piece, { r: number[]; fx?: boolean }>;
export const SRC = { w: 941, h: 1672 };

/** The clouds share one sheet, largest first: x, y, w, h in its own pixels. */
export const SHEET = { w: 1340, h: 1310 };
export const CLOUDS = [
  [12, 12, 871, 377], [12, 401, 610, 275], [634, 401, 660, 278], [12, 691, 648, 247], [672, 691, 504, 197], [12, 950, 455, 214], [479, 950, 461, 149], [952, 950, 311, 124], [12, 1176, 314, 122], [338, 1176, 278, 100],
];

const QUAD = `#version 300 es
in vec2 p; out vec2 v;
uniform vec4 rect; uniform vec2 res; uniform float rot;
void main(){ v=p; vec2 d=(p-.5)*rect.zw; float c=cos(rot),s=sin(rot);
  vec2 q=rect.xy+rect.zw*.5+vec2(d.x*c-d.y*s,d.x*s+d.y*c);
  gl_Position=vec4(q/res*2.-1.,0,1); gl_Position.y*=-1.; }`;

const LAYER = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D tex, fx; uniform vec4 uv; uniform vec2 relief; uniform vec3 mul, haze, sway;
uniform float t, alpha, hasFx, hazeAmt, wipe, fall, lamps;
uniform vec2 fade;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
void main(){
  vec2 w=v;
  if(sway.x>0.){ vec2 a=w-sway.yz; float d=dot(a,a);
    w+=sway.x*d*vec2(sin(t*.9+w.y*5.)+.4*sin(t*2.1+w.x*17.),.6*sin(t*1.1+w.x*6.)); }
  vec3 m=vec3(0,0,.5);
  if(hasFx>.5){
    // nearer parts of the painting slide further than distant ones
    for(int i=0;i<3;i++) m.b=texture(fx,uv.xy+(w+(m.b-.5)*relief)*uv.zw).b;
    w+=(m.b-.5)*relief; m=texture(fx,uv.xy+w*uv.zw).rgb;
  }
  vec4 c;
  if(m.g>.02){ // still water: ripples and glints
    float r=sin(w.y*230.+t*1.7+4.*noise(w*vec2(18,40)+t*.25))+sin(w.y*410.-t*1.1+w.x*30.);
    w+=m.g*vec2(r*.0016,sin(w.x*60.+t*1.3)*.0007);
  }
  c=texture(tex,uv.xy+w*uv.zw,-.6);
  if(m.r>.02){ // falling water: two passes of the picture sliding down, each hidden while it jumps back
    float a=fract(t*.42), b=fract(t*.42+.5), k=abs(a*2.-1.);
    vec2 wa=w-vec2(0,fall*(a-.5)), wb=w-vec2(0,fall*(b-.5));
    float ma=texture(fx,uv.xy+wa*uv.zw).r, mb=texture(fx,uv.xy+wb*uv.zw).r;
    vec4 ca=mix(c,texture(tex,uv.xy+wa*uv.zw),smoothstep(.25,.8,ma)), cb=mix(c,texture(tex,uv.xy+wb*uv.zw),smoothstep(.25,.8,mb));
    c=mix(c,mix(ca,cb,k),smoothstep(.1,.6,m.r));
    float s=noise(vec2(w.x*150.,w.y*9.-t*2.6))*noise(vec2(w.x*64.+9.,w.y*5.-t*1.9));
    c.rgb+=c.a*m.r*vec3(.95,.98,1.)*(smoothstep(.34,.8,s)*.42-.03);
  }
  if(m.g>.02){ float g=noise(vec2(w.x*90.,w.y*260.)+vec2(t*.6,-t*.3))*noise(vec2(w.x*50.-t*.4,w.y*190.));
    c.rgb+=c.a*m.g*smoothstep(.5,.78,g)*vec3(1.,.93,.72)*.6; }
  if(lamps>0.){ float l=smoothstep(.62,1.,c.r)*smoothstep(.45,.85,c.g)*smoothstep(.72,.35,c.b)*c.a;
    c.rgb+=l*lamps*vec3(1.,.66,.24)*(.12+.12*sin(t*2.3+noise(w*9.)*22.)); }
  c.rgb*=mul; c.rgb=mix(c.rgb,haze*c.a,hazeAmt);
  float A=alpha;
  if(fade.y>0.) A*=1.-smoothstep(fade.x,fade.x+fade.y,v.y);
  if(wipe<1.){ float d=.5-abs(v.x-.5), e=wipe*.56; A*=smoothstep(e,e-.05,d);
    c.rgb+=c.a*vec3(1.,.78,.34)*smoothstep(.07,0.,abs(d-e+.05))*1.2; }
  c.rgb+=c.a*(hash(gl_FragCoord.xy)-.5)/170.; // a breath of grain, so the open sky never bands
  o=c*A;
}`;

const MIST = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform vec2 res, drift; uniform float t, cover; uniform vec3 lit, dim;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*abs(noise(p)*2.-1.); p=mat2(1.6,1.2,-1.2,1.6)*p+vec2(3.1,1.7); a*=.48; } return s; }
void main(){
  // rounded billows, lit from the upper left like the painted clouds
  vec2 p=v*res/min(res.x,res.y)*1.55+drift+vec2(t*.012,0.); float f=1.-fbm(p), l=1.-fbm(p+vec2(-.07,-.12));
  float a=smoothstep(1.02-cover*1.15,1.3-cover*1.15,f);
  float s=clamp(.50+(f-l)*1.5+(f-.68)*1.1+(.5-v.y)*.3,0.,1.);
  o=vec4(mix(dim,lit,s),1.)*a; }`;

const GLASS = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D tex; uniform vec2 at; uniform float t, alpha, heart, seed; uniform vec3 mul;
float hsd(vec2 p){ p.x=abs(p.x); p=p*.62+vec2(0,.52);
  if(p.y+p.x>1.) return sqrt(dot(p-vec2(.25,.75),p-vec2(.25,.75)))-.35355;
  vec2 a=p-vec2(0,1), b=p-.5*max(p.x+p.y,0.);
  return sqrt(min(dot(a,a),dot(b,b)))*sign(p.x-p.y); }
vec3 env(vec2 q){ return texture(tex,clamp(q,.02,.98)).rgb*mul; }
void main(){
  vec2 q=(v-.5)*2.12; float aa=fwidth(q.x)*1.5;
  if(heart>.5){
    q.y=-q.y; float d=hsd(q); if(d>.32){ o=vec4(0); return; }
    float in_=smoothstep(.012,-.012,d), h=clamp(-d*4.2,0.,1.);
    // a cut stone: flat facets around a table
    float a=atan(q.y+.02,q.x), n=12., fa=(floor(a/6.2832*n+.5))/n*6.2832; float ring=step(.42,h)+step(.85,h);
    vec2 dir=vec2(cos(fa+ring*.26),sin(fa+ring*.26));
    float tilt=ring<.5?.9:ring<1.5?.5:.06;
    vec2 nn=dir*tilt;
    float shine=pow(max(0.,dot(normalize(vec3(nn,1.)),normalize(vec3(-.4,.6,.9)))),10.);
    float tw=.5+.5*sin(t*1.1+fa*3.+ring*2.);
    vec3 r=env(at-nn*.34+q*.08);
    vec3 c=mix(r,vec3(1.,.56,.70),.42)+shine*vec3(1.,.93,.88)*.5+tw*vec3(1.,.72,.78)*.10-(1.-shine)*(ring<1.5?.13:.0);
    c+=exp(-dot(q,q)*2.6)*vec3(1.,.80,.66)*(.20+.08*sin(t*1.4));
    c=mix(c,vec3(1.,.90,.68),smoothstep(-.035,-.005,d));
    float glow=exp(-max(d,0.)*11.)*(.42+.1*sin(t*1.4))*(1.-in_)*smoothstep(.32,.1,d);
    o=vec4(c*.96,.96)*in_+vec4(vec3(1.,.72,.62)*glow,glow*.25); o*=alpha; return;
  }
  float r=length(q); if(r>1.06){ o=vec4(0); return; }
  float ed=smoothstep(1.+aa,1.-aa,r), z=sqrt(max(0.,1.-r*r)), f=pow(1.-z,2.4);
  vec2 bend=q*(.16+.30*r*r*r);
  vec3 inside=env(at-bend*vec2(1.,.62));            // the sky, upside down, as through a real ball of glass
  vec3 out_=env(at+q*.42*vec2(1.,.6)-vec2(0,.12));
  vec3 c=mix(inside,out_*1.12,f*.7);
  c=mix(c,vec3(1.,.965,.90),.74*exp(-r*r*2.1)+.10);  // light held inside
  c*=1.-.30*smoothstep(.55,.96,r)*smoothstep(-.6,.8,q.y);
  c+=smoothstep(.30,.0,length((q-vec2(-.42,-.56))*vec2(.9,1.7)+.0))*vec3(1)*.85;
  c+=smoothstep(.12,.0,abs(length(q-vec2(.06,.02))-.86))*smoothstep(.2,.9,dot(normalize(q),vec2(.6,.8)))*vec3(1.,.86,.62)*.75;
  c+=smoothstep(.05,.0,abs(length(q)-.90))*smoothstep(.35,1.,dot(normalize(q),vec2(-.75,-.66)))*.6;
  float g=.5+.5*sin(atan(q.y,q.x)*3.+t*.5+seed);
  c=mix(c,mix(vec3(.80,.56,.24),vec3(1.,.92,.68),g),smoothstep(.935,.975,r)*.92);
  o=vec4(c,1.)*ed*alpha*.97; }`;

const DUST_V = `#version 300 es
in vec4 s; uniform vec2 res; uniform float t, dpr, scroll, petals, size; out float a; out float k; out float r;
void main(){ float d=.35+s.z*.65; vec2 q; k=s.w;
  if(petals<.5){ q=vec2(fract(s.x+.03*sin(t*.23+s.w*40.)),fract(s.y-t*(.008+.012*s.z)-scroll*d*.5));
    a=(.25+.75*pow(.5+.5*sin(t*(.7+s.w)+s.x*50.),2.)); gl_PointSize=size*dpr*(2.+7.*s.z*s.z); r=0.; }
  else { q=vec2(fract(s.x+t*.012*(1.+s.z)+.03*sin(t*.5+s.w*30.)),fract(s.y+t*(.018+.022*s.z)-scroll*d*.8));
    a=1.; gl_PointSize=size*dpr*(9.+13.*s.z); r=t*(.4+s.w)+s.x*20.; }
  a*=smoothstep(0.,.06,q.y)*smoothstep(1.,.94,q.y);
  q=q*1.1-.05; gl_Position=vec4(q.x*2.-1.,1.-q.y*2.,0,1); }`;
const DUST_F = `#version 300 es
precision highp float; in float a,k,r; out vec4 o; uniform float petals, alpha;
void main(){ vec2 q=gl_PointCoord*2.-1.;
  if(petals<.5){ float d=dot(q,q); if(d>1.) discard; float g=exp(-d*7.)+.35*exp(-d*2.2)*(1.-d);
    o=vec4(vec3(1.,.83,.46)*g,g*.15)*a*alpha; return; }
  float c=cos(r),s=sin(r); q=vec2(q.x*c-q.y*s,q.x*s+q.y*c); q.y/=.34+.22*sin(r*1.7+k*9.);
  float w=.62*(1.-.35*q.x)*(1.-q.x*q.x); float d=smoothstep(w,w-.16,abs(q.y)); d*=step(abs(q.x),.98);
  vec3 col=mix(vec3(.93,.38,.55),vec3(1.,.78,.84),.5+.5*q.x+.25*q.y);
  o=vec4(col,1.)*d*a*alpha*.92; }`;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation> };
type Tex = { t: WebGLTexture; w: number; h: number };
export type RGB = [number, number, number];
export interface Put {
  uv?: number[]; rot?: number; alpha?: number; mul?: RGB; haze?: RGB; hazeAmt?: number; relief?: [number, number];
  sway?: RGB; wipe?: number; fall?: number; lamps?: number; fade?: [number, number]; flip?: boolean;
}

export interface Painter {
  /** Once something is moving, a new painting is handed over in small steps. */
  gentle: boolean;
  fetchAhead(names: string[]): Promise<void>;
  W: number; H: number; t: number;
  resize(scale: number): void;
  want(names: string[], keep: string[]): void;
  has(name: string): boolean;
  clear(): void;
  quad(name: string, x: number, y: number, w: number, h: number, o?: Put): void;
  mist(cover: number, dx: number, dy: number, lit: RGB, dim: RGB): void;
  glass(env: string, x: number, y: number, d: number, at: [number, number], alpha: number, seed: number, heart?: boolean): void;
  dust(petals: boolean, n: number, alpha: number, scroll: number): void;
  destroy(): void;
}

export const url = (n: string) => `/islands/${n}.webp`;
const MAX_DUST = 90;

export function createPainter(cv: HTMLCanvasElement, onChange: () => void): Painter | null {
  const gl = cv.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" })!;
  if (!gl) return null;
  let P: Record<"layer" | "mist" | "glass" | "dust", Prog>;
  let vao: WebGLVertexArrayObject, dustVao: WebGLVertexArrayObject, blank: WebGLTexture;
  const tex = new Map<string, Tex>();
  const loading = new Set<string>();
  let dead = false, dpr = 1, now: Prog | null = null;

  const program = (vs: string, fs: string): Prog => {
    const p = gl.createProgram()!;
    for (const [k, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const sh = gl.createShader(k)!;
      gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(sh) || "shader");
    }
    gl.bindAttribLocation(p, 0, vs === QUAD ? "p" : "s");
    gl.linkProgram(p);
    const u: Prog["u"] = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p, i)!.name;
      u[name] = gl.getUniformLocation(p, name)!;
    }
    return { p, u };
  };

  const setup = () => {
    P = { layer: program(QUAD, LAYER), mist: program(QUAD, MIST), glass: program(QUAD, GLASS), dust: program(DUST_V, DUST_F) };
    vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    dustVao = gl.createVertexArray()!; gl.bindVertexArray(dustVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: MAX_DUST * 4 }, Math.random), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    blank = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, blank);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 128, 255]));
    now = null;
  };
  setup();

  let wanted: string[] = [], turn: Promise<void> = Promise.resolve();
  const grab = async (src: string) => { const r = await fetch(src); if (!r.ok) throw new Error(String(r.status)); return r.blob(); };
  const load = async (name: string) => {
    if (loading.has(name) || tex.has(name)) return;
    loading.add(name);
    // decoded away from the main thread and handed over one per frame, so that no chapter arrives with a jolt
    let img: ImageBitmap | HTMLImageElement | null = null;
    for (let i = 0; i < 4 && !dead && !img; i++) {
      const src = url(name) + (i ? `?retry=${i}` : "");
      try {
        if (i < 2) {
          // index.html may have asked for it before this code arrived
          const early = i ? undefined : window.earlyArt?.[src];
          if (early) delete window.earlyArt![src];
          img = await createImageBitmap(await (early ?? grab(src)), { premultiplyAlpha: "premultiply" });
        } else { // older browsers take the picture itself
          const im = new Image(); im.src = src; await im.decode(); img = im;
        }
      } catch { await new Promise((r) => setTimeout(r, 500 * i)); }
    }
    const mine = turn, frame = () => new Promise<void>((r) => { let f = 0; const go = () => { cancelAnimationFrame(f); clearTimeout(id); r(); }; const id = setTimeout(go, 120); f = requestAnimationFrame(go); });
    let done = () => {}; turn = new Promise<void>((r) => (done = r));
    await mine;
    try {
      if (self.gentle) await frame();
      const gone = () => dead || !img || gl.isContextLost() || !wanted.includes(name);
      if (gone() || !img) return;
      const t = gl.createTexture()!, tw = img.width, th = img.height, levels = 1 + Math.floor(Math.log2(Math.max(tw, th)));
      const hold = () => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); };
      hold(); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, tw, th);
      // a large painting goes over in strips, one to a frame
      const rows = "close" in img ? Math.max(64, Math.ceil(700_000 / tw)) : th;
      for (let y = 0; y < th; y += rows) {
        if (y && self.gentle) { await frame(); if (gone()) { gl.deleteTexture(t); return; } hold(); }
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, tw, Math.min(rows, th - y), gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      }
      if ("close" in img) img.close();
      if (self.gentle) { await frame(); if (gone()) { gl.deleteTexture(t); return; } hold(); }
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      tex.set(name, { t, w: tw, h: th });
      onChange();
    } catch (e) { console.error(name, e); } finally { loading.delete(name); done(); }
  };

  /** Brings the files of later chapters into the browser's cache, one at a time and behind everything else. */
  const fetchAhead = async (names: string[]) => {
    for (const n of new Set(names.flatMap((n) => (PIECES[n as Piece]?.fx ? [n, `${n}-fx`] : [n])))) {
      while (loading.size && !dead) await new Promise((r) => setTimeout(r, 200));
      if (dead) return;
      if (!tex.has(n)) try { await (await fetch(url(n), { priority: "low" } as RequestInit)).blob(); } catch { return; }
    }
  };

  // phones drop the graphics context when the page is in the background; build it again on return
  const lost = (e: Event) => { e.preventDefault(); tex.clear(); };
  const back = () => { if (!dead) { setup(); wanted.forEach((n) => void load(n)); } };
  cv.addEventListener("webglcontextlost", lost);
  cv.addEventListener("webglcontextrestored", back);

  const use = (k: keyof typeof P, x: number, y: number, w: number, h: number, rot = 0) => {
    const g = P[k];
    if (now !== g) { gl.useProgram(g.p); now = g; gl.bindVertexArray(k === "dust" ? dustVao : vao); }
    gl.uniform2f(g.u.res, self.W, self.H);
    gl.uniform1f(g.u.t, self.t);
    if (g.u.rect) gl.uniform4f(g.u.rect, x, y, w, h);
    if (g.u.rot) gl.uniform1f(g.u.rot, rot);
    return g.u;
  };
  const bind = (unit: number, t: WebGLTexture, u: WebGLUniformLocation) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, unit);
  };

  const self: Painter = {
    W: 1, H: 1, t: 0, gentle: false, fetchAhead,
    resize(scale) {
      self.W = cv.clientWidth || innerWidth; self.H = cv.clientHeight || innerHeight; dpr = scale;
      cv.width = Math.round(self.W * dpr); cv.height = Math.round(self.H * dpr);
      gl.viewport(0, 0, cv.width, cv.height);
    },
    want(names, keep) {
      wanted = [...new Set([...names, ...keep])].flatMap((n) => (PIECES[n as Piece]?.fx ? [n, `${n}-fx`] : [n]));
      for (const [n, x] of tex) if (!wanted.includes(n)) { gl.deleteTexture(x.t); tex.delete(n); }
      wanted.forEach((n) => void load(n));
    },
    has: (n) => tex.has(n) && (!PIECES[n as Piece]?.fx || tex.has(`${n}-fx`)),
    clear() { gl.clearColor(0.86, 0.8, 0.86, 1); gl.clear(gl.COLOR_BUFFER_BIT); },
    quad(name, x, y, w, h, o = {}) {
      const T = tex.get(name);
      if (!T || (o.alpha ?? 1) <= 0.003) return;
      const m = Math.abs(o.rot || 0) > 0.001 ? Math.hypot(w, h) : 0;
      if (x > self.W + m || y > self.H + m || x + w < -m || y + h < -m) return;
      const u = use("layer", x, y, w, h, o.rot), fx = tex.get(`${name}-fx`);
      bind(0, T.t, u.tex); bind(1, fx?.t ?? blank, u.fx);
      const c = o.uv ?? [0, 0, 1, 1];
      if (o.flip) gl.uniform4f(u.uv, c[0] + c[2], c[1], -c[2], c[3]); else gl.uniform4f(u.uv, c[0], c[1], c[2], c[3]);
      gl.uniform2fv(u.relief, o.relief ?? [0, 0]);
      gl.uniform3fv(u.mul, o.mul ?? [1, 1, 1]); gl.uniform3fv(u.haze, o.haze ?? [1, 1, 1]); gl.uniform3fv(u.sway, o.sway ?? [0, 0, 0]);
      gl.uniform1f(u.alpha, o.alpha ?? 1); gl.uniform1f(u.hasFx, fx ? 1 : 0); gl.uniform1f(u.hazeAmt, o.hazeAmt ?? 0);
      gl.uniform1f(u.wipe, o.wipe ?? 1); gl.uniform1f(u.fall, o.fall ?? 0.05); gl.uniform1f(u.lamps, o.lamps ?? 0);
      gl.uniform2fv(u.fade, o.fade ?? [1, 0]);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    mist(cover, dx, dy, lit, dim) {
      if (cover <= 0.01) return;
      const u = use("mist", 0, 0, self.W, self.H);
      gl.uniform1f(u.cover, cover); gl.uniform2f(u.drift, dx, dy); gl.uniform3fv(u.lit, lit); gl.uniform3fv(u.dim, dim);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    glass(env, x, y, d, at, alpha, seed, heart = false) {
      const T = tex.get(env);
      if (!T || alpha <= 0.003) return;
      const u = use("glass", x - d / 2, y - d / 2, d, d);
      bind(0, T.t, u.tex);
      gl.uniform2fv(u.at, at); gl.uniform1f(u.alpha, alpha); gl.uniform1f(u.seed, seed); gl.uniform1f(u.heart, heart ? 1 : 0); gl.uniform3f(u.mul, 1.04, 1.02, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dust(petals, n, alpha, scroll) {
      if (alpha <= 0.01) return;
      const u = use("dust", 0, 0, 0, 0);
      gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.scroll, scroll); gl.uniform1f(u.petals, petals ? 1 : 0); gl.uniform1f(u.alpha, alpha);
      gl.uniform1f(u.size, self.W > 800 ? 1.35 : 1);
      gl.drawArrays(gl.POINTS, petals ? 0 : 20, Math.min(n, MAX_DUST - 20));
    },
    destroy() {
      dead = true;
      cv.removeEventListener("webglcontextlost", lost);
      cv.removeEventListener("webglcontextrestored", back);
      for (const x of tex.values()) gl.deleteTexture(x.t);
      tex.clear();
    },
  };
  return self;
}

export const rectOf = (n: Piece) => PIECES[n].r;
