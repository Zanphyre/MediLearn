// Petit moteur 3D (WebGL 2, sans bibliothèque) pour les scènes assets/3d/<id>.m3d.
// Format : voir tools/build-3d.mjs. Gestes : un doigt ou clic = tourner, deux doigts ou molette
// = zoomer, deux doigts qui glissent ou clic droit = déplacer.
import { MeshoptDecoder } from '../vendor/meshopt_decoder.js';

const VS = `#version 300 es
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
uniform mat4 vp; uniform mat4 view; out vec3 vn; out vec3 vv;
void main(){ vec4 q = view*vec4(p,1.); vv=q.xyz; vn = mat3(view)*n; gl_Position = vp*vec4(p,1.); }`;
const FS = `#version 300 es
precision highp float; in vec3 vn; in vec3 vv; out vec4 o; uniform vec4 col; uniform float glow; uniform float ghost;
void main(){
  vec3 N = normalize(vn); vec3 V = normalize(-vv); if (dot(N,V) < 0.) N = -N;
  float k = .42 + .48*max(dot(N, normalize(vec3(.35,.6,.75))),0.) + .18*max(dot(N, normalize(vec3(-.7,.1,.4))),0.);
  float s = pow(max(dot(N, normalize(V + vec3(.35,.6,.75))),0.), 40.) * .16;
  float rim = pow(1. - max(dot(N,V),0.), 2.5);
  vec3 c = col.rgb*k + s; c = mix(c, vec3(1.,.93,.45), glow*(.18 + .6*rim));
  float a = mix(col.a, clamp(col.a*(.35 + 2.4*rim), 0., 1.), ghost);
  o = vec4(c*a, a);
}`;
const FSID = `#version 300 es
precision highp float; in vec3 vn; in vec3 vv; out vec4 o; uniform vec4 col; void main(){ o = col; }`;

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };

export async function loadModel(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`modèle introuvable (${res.status})`);
  const buf = await res.arrayBuffer();
  await MeshoptDecoder.ready;
  const n = new DataView(buf).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const base = 4 + n;
  return head.parts.map((d) => {
    const raw = new Uint8Array(d.vc * 8);
    MeshoptDecoder.decodeVertexBuffer(raw, d.vc, 8, new Uint8Array(buf, base + d.v[0], d.v[1]));
    const q = new Int16Array(raw.buffer);
    const pos = new Float32Array(d.vc * 3);
    for (let i = 0; i < d.vc; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = q[i * 4 + k] * d.s + d.o[k];
    const ib = new Uint8Array(d.ic * 4);
    MeshoptDecoder.decodeIndexBuffer(ib, d.ic, 4, new Uint8Array(buf, base + d.i[0], d.i[1]));
    const idx = new Uint32Array(ib.buffer);
    const nor = new Float32Array(d.vc * 3);
    const min = [Infinity, Infinity, Infinity]; const max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      const ux = pos[b] - pos[a]; const uy = pos[b + 1] - pos[a + 1]; const uz = pos[b + 2] - pos[a + 2];
      const wx = pos[c] - pos[a]; const wy = pos[c + 1] - pos[a + 1]; const wz = pos[c + 2] - pos[a + 2];
      const nx = uy * wz - uz * wy; const ny = uz * wx - ux * wz; const nz = ux * wy - uy * wx;
      for (const v of [a, b, c]) { nor[v] += nx; nor[v + 1] += ny; nor[v + 2] += nz; for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], pos[v + k]); max[k] = Math.max(max[k], pos[v + k]); } }
    }
    for (let i = 0; i < nor.length; i += 3) { const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
    return { k: d.k, pos, nor, idx, min, max };
  });
}

export class Viewer {
  // colors : { clé: '#rrggbb' } ; state par structure : 'plein' | 'fantome' | 'cache'
  constructor(canvas, parts, colors, { onPick } = {}) {
    this.cv = canvas; this.onPick = onPick;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
    if (!gl) throw new Error('la 3D (WebGL 2) n\'est pas disponible dans ce navigateur');
    this.gl = gl;
    this.az = 0; this.el = 0; this.zoom = 1; this.pan = [0, 0]; this.glow = null; this.dirty = true;
    this.initGL(parts, colors);
    this.events();
    this.ro = new ResizeObserver(() => { this.dirty = true; this.request(); }); this.ro.observe(canvas);
    this.lost = (e) => e.preventDefault();
    this.restored = () => { this.initGL(parts, colors, true); this.request(); };
    canvas.addEventListener('webglcontextlost', this.lost); canvas.addEventListener('webglcontextrestored', this.restored);
    this.request();
  }

  initGL(parts, colors, keep) {
    const gl = this.gl;
    const prog = (fs) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('erreur d\'affichage 3D');
      const u = {}; for (const x of ['vp', 'view', 'col', 'glow', 'ghost']) u[x] = gl.getUniformLocation(p, x);
      return { p, u };
    };
    this.main = prog(FS); this.idp = prog(FSID);
    const old = this.parts;
    this.parts = parts.map((m, i) => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      [m.pos, m.nor].forEach((arr, loc) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 3, gl.FLOAT, false, 0, 0); });
      const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.idx, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      return { k: m.k, vao, n: m.idx.length, col: hex(colors[m.k] || '#cccccc'), min: m.min, max: m.max, state: keep ? old[i].state : 'plein' };
    });
    if (!keep) this.frame();
  }

  frame(keys) {
    const ps = this.parts.filter((p) => (!keys || keys.includes(p.k)) && p.state !== 'cache');
    const list = ps.length ? ps : this.parts;
    const min = [0, 1, 2].map((q) => Math.min(...list.map((p) => p.min[q]))); const max = [0, 1, 2].map((q) => Math.max(...list.map((p) => p.max[q])));
    this.center = min.map((m, q) => (m + max[q]) / 2); this.half = min.map((m, q) => (max[q] - m) / 2);
    this.radius = Math.hypot(...this.half);
    this.zoom = 1; this.pan = [0, 0]; this.request();
  }

  view(az, el = 0) { this.az = az; this.el = el; this.pan = [0, 0]; this.request(); }

  setStates(fn) { for (const p of this.parts) p.state = fn(p.k) || 'plein'; this.request(); }

  highlight(k) { this.glow = k; this.request(); }

  request() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }

  matrices() {
    const w = this.cv.clientWidth || 1; const h = this.cv.clientHeight || 1; const asp = w / h;
    const f = 1 / Math.tan(0.26); // angle de vue d'environ 30°
    const [ca, sa, ce, se] = [Math.cos(this.az), Math.sin(this.az), Math.cos(this.el), Math.sin(this.el)];
    // distance pour cadrer la hauteur et la largeur de l'objet
    const wide = Math.hypot(this.half[0], this.half[2]); const tall = this.half[1] * Math.abs(ce) + wide * Math.abs(se);
    const dist = (Math.max(tall * f, (wide * f) / asp) * 1.08 + wide) / this.zoom;
    const c = this.center;
    const X = [ca, 0, -sa]; const Y = [sa * se, ce, ca * se]; const Z = [sa * ce, -se, ca * ce];
    const dot = (a) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    const view = new Float32Array([X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0, -dot(X) + this.pan[0], -dot(Y) + this.pan[1], -dot(Z) - dist, 1]);
    const near = Math.max(dist - this.radius * 1.6, dist * 0.02); const far = dist + this.radius * 2;
    const proj = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
    this.perPixel = (2 * dist) / (f * h);
    return { view, vp: mul(proj, view) };
  }

  draw() {
    const gl = this.gl; if (this.dead || gl.isContextLost()) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.cv.clientWidth * dpr); const h = Math.round(this.cv.clientHeight * dpr);
    if (!w || !h) return;
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    const { view, vp } = this.matrices(); const { p, u } = this.main;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p); gl.uniformMatrix4fv(u.vp, false, vp); gl.uniformMatrix4fv(u.view, false, view);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const paint = (x, a, ghost) => { gl.uniform4f(u.col, ...x.col, a); gl.uniform1f(u.glow, x.k === this.glow ? 1 : 0); gl.uniform1f(u.ghost, ghost); gl.bindVertexArray(x.vao); gl.drawElements(gl.TRIANGLES, x.n, gl.UNSIGNED_INT, 0); };
    for (const x of this.parts) if (x.state === 'plein') paint(x, 1, 0);
    // Structures transparentes : d'abord la profondeur, puis la couleur (une seule couche visible par structure)
    const ghosts = this.parts.filter((x) => x.state === 'fantome');
    if (ghosts.length) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
      gl.colorMask(false, false, false, false); for (const x of ghosts) paint(x, 1, 0);
      gl.colorMask(true, true, true, true); gl.depthMask(false); for (const x of ghosts) paint(x, 0.2, 1);
      gl.depthMask(true); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }

  // Structure sous un point de l'écran (rendu des identifiants dans une petite texture)
  pick(cx, cy) {
    const gl = this.gl; const r = this.cv.getBoundingClientRect(); const w = this.cv.clientWidth; const h = this.cv.clientHeight;
    const W = 9; const { vp, view } = this.matrices(); // fenêtre de 9 px : tolérance pour le doigt
    const x = ((cx - r.left) / w) * 2 - 1; const y = 1 - ((cy - r.top) / h) * 2;
    const sx = w / W; const sy = h / W;
    const crop = new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, 1, 0, -x * sx, -y * sy, 0, 1]);
    if (!this.fb) {
      this.fb = gl.createFramebuffer(); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, W, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      const d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, W, W);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, W); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { p, u } = this.idp; gl.useProgram(p); gl.uniformMatrix4fv(u.vp, false, mul(crop, vp)); gl.uniformMatrix4fv(u.view, false, view);
    this.parts.forEach((x2, i) => { if (x2.state !== 'plein') return; gl.uniform4f(u.col, (i + 1) / 255, 0, 0, 1); gl.bindVertexArray(x2.vao); gl.drawElements(gl.TRIANGLES, x2.n, gl.UNSIGNED_INT, 0); });
    gl.bindVertexArray(null);
    const px = new Uint8Array(W * W * 4); gl.readPixels(0, 0, W, W, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    let best = null; let bd = 1e9; const m = (W - 1) / 2;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const id = px[(j * W + i) * 4]; const dd = (i - m) ** 2 + (j - m) ** 2; if (id && dd < bd) { bd = dd; best = id; } }
    this.request();
    return best ? this.parts[best - 1].k : null;
  }

  events() {
    const c = this.cv; const pts = new Map(); let moved = 0; let last = null; let multi = false;
    c.style.touchAction = 'none';
    const info = () => { const a = [...pts.values()]; return a.length < 2 ? null : { x: (a[0].x + a[1].x) / 2, y: (a[0].y + a[1].y) / 2, d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) }; };
    c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) { moved = 0; multi = false; } else multi = true; last = info(); });
    c.addEventListener('pointermove', (e) => {
      const o = pts.get(e.pointerId); if (!o) return;
      const dx = e.clientX - o.x; const dy = e.clientY - o.y; o.x = e.clientX; o.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (pts.size >= 2) { const n = info(); if (last) { this.setZoom(this.zoom * (n.d / (last.d || 1))); this.pan[0] += (n.x - last.x) * this.perPixel; this.pan[1] -= (n.y - last.y) * this.perPixel; } last = n; }
      else if (e.buttons & 2 || e.shiftKey) { this.pan[0] += dx * this.perPixel; this.pan[1] -= dy * this.perPixel; }
      else { this.az -= dx * 0.01; this.el = Math.max(-1.5, Math.min(1.5, this.el - dy * 0.01)); }
      this.request();
    });
    const up = (e) => { if (!pts.delete(e.pointerId)) return; last = info(); if (e.type === 'pointerup' && !pts.size && !multi && moved < 8 && e.button === 0) this.onPick?.(this.pick(e.clientX, e.clientY)); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.setZoom(this.zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))); }, { passive: false });
    c.addEventListener('keydown', (e) => {
      const k = { ArrowLeft: [0.15, 0], ArrowRight: [-0.15, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
      if (k) { this.az += k[0]; this.el = Math.max(-1.5, Math.min(1.5, this.el + k[1])); } else if (e.key === '+' || e.key === '=') this.setZoom(this.zoom * 1.15); else if (e.key === '-') this.setZoom(this.zoom / 1.15); else return;
      e.preventDefault(); e.stopPropagation(); this.request();
    });
  }

  setZoom(z) { this.zoom = Math.max(0.6, Math.min(9, z)); this.request(); }

  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect();
    this.cv.removeEventListener('webglcontextlost', this.lost); this.cv.removeEventListener('webglcontextrestored', this.restored);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
