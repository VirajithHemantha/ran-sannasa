/** Midnight sapphire silk, lit from above with warm gold. Falls back to CSS if WebGL is missing. */
const FRAG = `
precision highp float;
uniform vec2 r; uniform float t; uniform float glow;
float fold(vec2 p){
  p += .22*vec2(sin(p.y*1.7+t*.21), cos(p.x*1.3-t*.17));
  float a = sin(p.x*2.1 + p.y*1.15 + sin(p.y*1.4 + t*.24)*1.25 + t*.12);
  float b = sin(p.x*4.3 - p.y*.8 + a*1.1 - t*.16);
  float c = sin(p.x*8.2 + p.y*2.6 + b*1.3 + t*.2);
  return a*.62 + b*.26 + c*.07;
}
void main(){
  vec2 uv = gl_FragCoord.xy / r;
  vec2 p = (gl_FragCoord.xy - .5*r) / min(r.x, r.y) * 1.55;
  float e = .012;
  float h = fold(p);
  vec3 n = normalize(vec3(h-fold(p+vec2(e,0.)), h-fold(p+vec2(0.,e)), e*2.6));
  vec3 l = normalize(vec3(-.35,.75,.62));
  float dif = max(dot(n,l),0.);
  float spec = pow(max(dot(n,normalize(l+vec3(0.,0.,1.))),0.), 26.);
  vec3 col = mix(vec3(.008,.016,.045), vec3(.040,.105,.255), dif*.95 + h*.10);
  col += vec3(.30,.42,.70)*spec*.26;
  float d = length((uv-vec2(.5,.62))*vec2(1.,.85));
  col += vec3(.17,.15,.12)*exp(-d*d*7.)*(.34+glow*.4);
  col *= 1. - smoothstep(.35,.95,d)*.62;
  col += (fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)-.5)*.012;
  gl_FragColor = vec4(col,1.);
}`;

export function createSilk(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}"));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, "a");
  gl.vertexAttribPointer(gl.getAttribLocation(prog, "a"), 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n);
  const [ur, ut, ug] = [u("r"), u("t"), u("glow")];

  return {
    resize() {
      // silk is soft: a reduced buffer is indistinguishable and keeps phones cool
      const k = Math.min(1, 760 / Math.max(canvas.clientWidth, canvas.clientHeight));
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * k));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * k));
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    draw(time: number, glow: number) {
      gl.uniform2f(ur, canvas.width, canvas.height);
      gl.uniform1f(ut, time);
      gl.uniform1f(ug, glow);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
