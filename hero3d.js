// 2.5D character: the flat render is bent over a hand-made depth shape and turned in WebGL.
// Expressions are heads from the emotion sheet, placed onto the half-body render.

const W = 1100, H = 1190, SCALE = 0.862;
const FACE_CX = { happy: 240, laugh: 623, surprise: 1007, angry: 1390, sad: 1774 };

const load = (src) => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = no;
  i.src = src;
});
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

function compose(body, heads, cx) {
  const out = canvas(W, H);
  const g = out.getContext('2d');
  g.drawImage(body, 0, 0);
  g.clearRect(0, 0, W, 418); // remove the original head

  // cut one expression head out of the sheet with a soft mask
  const layer = canvas(400, 520);
  const l = layer.getContext('2d');
  const sx = cx - 1 - 190, sy = 10;
  l.drawImage(heads, sx, sy, 380, 505, 10, 0, 380, 505);
  const mask = canvas(400, 520);
  const m = mask.getContext('2d');
  m.filter = 'blur(2px)';
  m.beginPath();
  m.rect(0, 0, 400, 560 - 150 - sy);
  m.fill();
  m.beginPath();
  m.ellipse(200, 470 - 150 - sy, 165, 190, 0, 0, Math.PI * 2);
  m.fill();
  l.globalCompositeOperation = 'destination-in';
  l.drawImage(mask, 0, 0);

  // sheet coordinates to body coordinates
  const X = 551 + (sx - 10 - (cx - 1)) * SCALE;
  const Y = 28 + (sy + 150 - 168) * SCALE;
  g.drawImage(layer, X, Y, 400 * SCALE, 520 * SCALE);
  return out;
}

export async function buildFrames() {
  const [body, heads] = await Promise.all([load('assets/me/half.png'), load('assets/me/heads.png')]);
  const frames = { neutral: canvas(W, H) };
  frames.neutral.getContext('2d').drawImage(body, 0, 0);
  for (const [name, cx] of Object.entries(FACE_CX)) frames[name] = compose(body, heads, cx);
  return frames;
}

const VS = `
attribute vec2 p;
uniform vec2 head, body, shift;
uniform float breathe;
varying vec2 uv;
void main() {
  uv = p;
  vec2 q = p * vec2(1100.0, 1190.0);
  vec2 e = (q - vec2(551.0, 225.0)) / vec2(190.0, 235.0);
  float zHead = 165.0 * sqrt(max(0.0, 1.0 - dot(e, e)));
  vec2 n = (q - vec2(551.0, 270.0)) / vec2(38.0, 55.0);
  float zNose = 42.0 * exp(-dot(n, n));
  float t = (q.x - 551.0) / 420.0;
  float zBody = 105.0 * sqrt(max(0.0, 1.0 - t * t)) * smoothstep(380.0, 520.0, q.y);
  float z = max(zHead, zBody) + zNose;
  float w = 1.0 - smoothstep(370.0, 540.0, q.y);
  vec2 a = mix(body, head, w);
  vec3 v = vec3(q.x - 551.0, q.y - 430.0, z - 70.0);
  v = vec3(v.x * cos(a.x) + v.z * sin(a.x), v.y, v.z * cos(a.x) - v.x * sin(a.x));
  v = vec3(v.x, v.y * cos(a.y) + v.z * sin(a.y), v.z * cos(a.y) - v.y * sin(a.y));
  v.xy += shift * w;
  v.y -= breathe * (1.0 - smoothstep(500.0, 1190.0, q.y));
  float f = 2400.0 / (2400.0 - v.z);
  vec2 s = v.xy * f + vec2(551.0, 430.0);
  gl_Position = vec4((s.x / 1100.0 * 2.0 - 1.0) * 0.94, (1.0 - s.y / 1190.0 * 2.0) * 0.96, -v.z / 800.0, 1.0);
}`;

const FS = `
precision mediump float;
uniform sampler2D a, b;
uniform float k;
uniform vec2 light;
varying vec2 uv;
void main() {
  vec4 c = mix(texture2D(a, uv), texture2D(b, uv), k);
  if (c.a < 0.04) discard;
  // orange rim light on the side facing the cursor
  vec2 o = light * vec2(0.012, 0.010);
  float edge = clamp(c.a - mix(texture2D(a, uv + o), texture2D(b, uv + o), k).a, 0.0, 1.0);
  c.rgb += vec3(1.0, 0.56, 0.14) * edge * 0.9;
  float fade = 1.0 - smoothstep(0.88, 0.995, uv.y);
  gl_FragColor = c * fade;
}`;

export function createHero(el, frames, { still = false } = {}) {
  const gl = el.getContext('webgl', { premultipliedAlpha: true, antialias: true });
  if (!gl) return fallback(el, frames);

  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const NX = 110, NY = 120, verts = [], idx = [];
  for (let y = 0; y <= NY; y++) for (let x = 0; x <= NX; x++) verts.push(x / NX, y / NY);
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    const i = y * (NX + 1) + x;
    idx.push(i, i + 1, i + NX + 1, i + 1, i + NX + 2, i + NX + 1);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const tex = {};
  for (const [name, c] of Object.entries(frames)) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    tex[name] = t;
  }
  const U = Object.fromEntries(['head', 'body', 'shift', 'breathe', 'a', 'b', 'k', 'light'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.uniform1i(U.a, 0);
  gl.uniform1i(U.b, 1);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let from = 'happy', to = 'happy', k = 1;
  let tx = 0, ty = 0, x = 0, y = 0, visible = true, last = 0;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(el);

  function frame(now) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const dt = Math.min(50, now - last || 16);
    last = now;
    const ease = 1 - Math.pow(0.9, dt / 16);
    x += (tx - x) * ease;
    y += (ty - y) * ease;
    k = Math.min(1, k + dt / 170);

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(el.clientWidth * dpr), h = Math.round(el.clientHeight * dpr);
    if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
    gl.viewport(0, 0, el.width, el.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const sway = still ? 0 : Math.sin(now / 1700) * 0.025;
    gl.uniform2f(U.head, x * 0.34 + sway, -y * 0.17);
    gl.uniform2f(U.body, x * 0.12, -y * 0.04);
    gl.uniform2f(U.shift, x * 12, y * 8);
    gl.uniform1f(U.breathe, still ? 0 : (Math.sin(now / 620) + 1) * 2.5);
    gl.uniform2f(U.light, x, y - 0.4);
    gl.uniform1f(U.k, k);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex[from]);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex[to]);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
  }
  requestAnimationFrame(frame);

  return {
    look(nx, ny) { tx = Math.max(-1, Math.min(1, nx)); ty = Math.max(-1, Math.min(1, ny)); },
    emote(name) {
      if (name === to || !tex[name]) return;
      from = to; to = name; k = 0;
    },
  };
}

function fallback(el, frames) {
  el.width = W; el.height = H;
  const g = el.getContext('2d');
  const emote = (n) => { g.clearRect(0, 0, W, H); g.drawImage(frames[n], 0, 0); };
  emote('happy');
  return { look() {}, emote };
}
