/* ──────────────────────────────────────────────────────────────
   Morphing des vidéos — même principe que les grands titres.

   L'effet porte sur la vidéo qui arrive : elle se forme par taches,
   comme les lettres (un bruit lisse coupé par un seuil qui descend).
   Les taches naissent d'abord sur ses zones claires, puis grossissent
   et fusionnent. Au début l'image ondule, granuleuse et un peu
   agrandie ; elle se pose et devient nette en même temps. Bords des
   taches : légère réfraction et grain fin, comme le grain des titres.

   Optionnellement, une image de départ (A) peut rester visible entre
   les taches ; sinon c'est le fond de la page.

   Rendu WebGL dans un seul contexte partagé (shader compilé une fois),
   puis recopié dans un canvas posé sur la zone, seulement le temps de
   l'effet ; les vrais médias sont masqués dessous. Avant, chaque effet
   créait son contexte et recompilait le shader : trois à chaque
   changement de projet (vidéo + stills), d'où un à-coup.
   ────────────────────────────────────────────────────────────── */

const VERT = `
attribute vec2 p;
varying vec2 uv;
void main() {
  uv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
varying vec2 uv;
uniform sampler2D tA, tB;
uniform float prog, time, aspect, seed, lumMix, soft;

// Bruit simplex 2D (Ashima Arts / Stefan Gustavson, licence MIT)
vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
float fbm(vec2 p) {
  const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * snoise(p); p = turn * p * 2.02 + 7.3; a *= 0.5; }
  return v * 0.5;
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float lum(vec4 c) { return dot(c.rgb, vec3(0.299, 0.587, 0.114)); }

vec4 tex(sampler2D t, vec2 u) { return texture2D(t, clamp(u, 0.0, 1.0)); }

void main() {
  vec2 q = vec2(uv.x * aspect, uv.y);
  vec4 b0 = tex(tB, uv);

  // Taches : bruit lisse + zones claires de la vidéo qui arrive, coupés par un seuil qui descend
  // Le bruit est lui-même déformé par un bruit lent : les taches ondulent et changent de forme
  // en grandissant, comme une matière vivante
  vec2 drift = vec2(snoise(q * 0.9 + seed + time * 0.22), snoise(q * 0.9 - seed - time * 0.22));
  float field = mix(fbm(q * 1.7 + seed + drift * 0.45 + vec2(0.0, time * 0.2)) + 0.5, lum(b0), lumMix);
  // Le seuil passe lentement dans la zone où se trouvent la plupart des valeurs (autour de 0.5)
  // et vite aux extrêmes : la surface révélée grandit régulièrement sur toute la durée.
  // En toute fin, il descend sous 0 pour que l'image soit entière.
  float u = 1.0 - 2.0 * prog;
  float thr = 0.5 + 0.36 * sign(u) * pow(abs(u), 1.6) - 0.2 * smoothstep(0.85, 1.0, prog);
  // soft : largeur du bord des taches (net pour les images, flou pour le rideau)
  float m = smoothstep(thr - soft, thr + soft, field);

  // Bande étroite autour des bords : légère réfraction + grain fin (comme les titres)
  float edge = 1.0 - smoothstep(0.0, 0.035, abs(field - thr));
  vec2 bend = vec2(snoise(q * 6.0 + seed), snoise(q * 6.0 - seed)) * 0.006;
  vec2 cell = floor(uv * vec2(aspect, 1.0) * 320.0);
  vec2 grain = (vec2(hash(cell + seed), hash(cell - seed)) - 0.5) * 0.006;
  vec2 off = (bend + grain) * edge;

  // L'effet porte sur la vidéo qui arrive : au début elle ondule, granuleuse et un peu
  // agrandie, puis se pose et devient nette en même temps que les taches fusionnent
  float far = (1.0 - prog) * (1.0 - prog);
  vec2 wave = vec2(snoise(q * 2.4 + seed + time * 0.5), snoise(q * 2.4 - seed - time * 0.5));
  vec2 uvB = (uv - 0.5) / (1.0 + 0.08 * far) + 0.5;
  uvB += wave * 0.035 * far + grain * 2.0 * far;

  vec4 a = tex(tA, uv + off);
  vec4 b = tex(tB, uvB + off);

  // Alpha prémultiplié : là où une image est vide, le fond de la page apparaît
  gl_FragColor = mix(a, b, m);
}`;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Sources : ce qu'on dessine dans A et B ─────────────────── */

const posters = new Map();
const posterOf = (url) => {
  if (!posters.has(url)) {
    const img = new Image();
    img.src = url;
    posters.set(url, img);
  }
  return posters.get(url);
};
const ready = (el) =>
  !!el && (el.tagName === 'VIDEO' ? el.readyState >= 2 && el.videoWidth > 0 : el.complete && el.naturalWidth > 0);
const sizeOf = (el) => (el.tagName === 'VIDEO' ? [el.videoWidth, el.videoHeight] : [el.naturalWidth, el.naturalHeight]);

// Ce qu'affiche un conteneur : sa vidéo si elle a une image, sinon son affiche, sinon son image
function sourceOf(box) {
  const v = box.tagName === 'VIDEO' ? box : box.querySelector('video');
  if (ready(v)) return v;
  if (v?.poster && ready(posterOf(v.poster))) return posterOf(v.poster);
  const img = box.tagName === 'IMG' ? box : box.querySelector('img');
  return ready(img) ? img : null;
}

// Équivalent de object-fit: cover
function drawCover(ctx, el, x, y, w, h) {
  const [W, H] = sizeOf(el);
  if (!W || !H || w <= 0 || h <= 0) return;
  const s = Math.max(w / W, h / H);
  const sw = w / s;
  const sh = h / s;
  ctx.drawImage(el, (W - sw) / 2, (H - sh) / 2, sw, sh, x, y, w, h);
}

/** Un conteneur (carte, still) qui remplit toute la zone */
export const fill = (box) => (ctx, rect, s) => {
  const src = sourceOf(box);
  if (src) drawCover(ctx, src, 0, 0, rect.width * s, rect.height * s);
};

/* ── WebGL ──────────────────────────────────────────────────── */

function compile(gl) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  return prog;
}

function texture(gl, unit) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

// Courbe douce aux deux bouts : démarre tout de suite, sans à-coup, et se pose lentement
const ease = (k) => {
  const x = k ** 0.85;
  return x * x * (3 - 2 * x);
};

/* Contexte WebGL partagé par tous les effets (hors écran) : chaque image d'un effet y est
   rendue puis recopiée aussitôt dans le canvas de sa zone */
let shared = null;
function getShared() {
  if (shared && !shared.gl.isContextLost()) return shared;
  shared = null;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  let program;
  try {
    program = compile(gl);
  } catch (e) {
    console.warn('morph:', e.message);
    return null;
  }
  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const U = (n) => gl.getUniformLocation(program, n);
  gl.uniform1i(U('tA'), 0);
  gl.uniform1i(U('tB'), 1);
  const u = {};
  ['prog', 'time', 'aspect', 'seed', 'lumMix', 'soft'].forEach((n) => (u[n] = U(n)));
  shared = { canvas, gl, u };
  return shared;
}

/**
 * Transforme A en B dans la zone `host` (élément positionné).
 * @param {HTMLElement} host
 * @param {object} o
 * @param {Function} [o.from]  dessin de A (fill), pris une seule fois, tout de suite
 * @param {Function} [o.to]    dessin de B, redessiné à chaque image (la vidéo continue de jouer)
 * @param {number} [o.duration] ms
 * @param {number} [o.delay]    ms
 * @param {number} [o.lumMix]   part des zones claires de B dans la forme des taches (0 = bruit seul)
 * @param {number} [o.soft]     flou du bord des taches (0.008 = net)
 */
export function morph(host, { from = null, to = null, duration = 1600, delay = 0, lumMix = 0.35, soft = 0.008 } = {}) {
  host?._morph?.cancel();
  if (!host || (!from && !to) || reducedMotion()) return Promise.resolve();
  const rect0 = host.getBoundingClientRect();
  if (!rect0.width || !rect0.height) return Promise.resolve();
  const sh = getShared();
  if (!sh) return Promise.resolve();
  const { gl, u } = sh;

  // Canvas de la zone (2D) : reçoit la copie de chaque image rendue
  const canvas = document.createElement('canvas');
  canvas.className = 'morph';
  const out = canvas.getContext('2d');

  // Résolution de travail (limitée pour rester fluide sur les grands écrans)
  const scaleFor = (r) => Math.min(devicePixelRatio || 1, 1.25, Math.sqrt(1.2e6 / (r.width * r.height)));
  const s0 = scaleFor(rect0);
  const make = (r, s) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(r.width * s));
    c.height = Math.max(1, Math.round(r.height * s));
    return c;
  };
  // A est figé dès maintenant : l'ancienne page va être masquée ou mise en pause
  const cA = make(rect0, s0);
  if (from) from(cA.getContext('2d'), rect0, s0);
  let cB = make(rect0, s0);
  let ctxB = cB.getContext('2d');

  host.appendChild(canvas);
  host.classList.add('is-morphing');

  const seed = Math.random() * 50;
  const texA = texture(gl, 0);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cA);
  const texB = texture(gl, 1);

  const start = performance.now() + delay;
  let raf = 0;
  let done = false;
  let resolveFn;
  const finished = new Promise((r) => (resolveFn = r));
  let safety;
  const handle = {};

  const end = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(raf);
    clearTimeout(safety);
    canvas.remove();
    host.classList.remove('is-morphing');
    if (!gl.isContextLost()) {
      gl.deleteTexture(texA);
      gl.deleteTexture(texB);
    }
    if (host._morph === handle) host._morph = null;
    resolveFn();
  };

  const frame = (now) => {
    if (done) return;
    if (gl.isContextLost()) return end();
    const rect = host.getBoundingClientRect();
    const s = scaleFor(rect);
    const cw = Math.max(1, Math.round(rect.width * s));
    const ch = Math.max(1, Math.round(rect.height * s));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }
    if (sh.canvas.width !== cw || sh.canvas.height !== ch) {
      sh.canvas.width = cw;
      sh.canvas.height = ch;
    }
    if (cB.width !== cw || cB.height !== ch) {
      cB = make(rect, s);
      ctxB = cB.getContext('2d');
    }
    gl.viewport(0, 0, cw, ch);

    // B est redessiné à chaque image : la vidéo d'arrivée joue pendant l'effet
    ctxB.clearRect(0, 0, cw, ch);
    if (to) to(ctxB, rect, s);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cB);

    const k = Math.min(1, Math.max(0, (now - start) / duration));
    gl.uniform1f(u.prog, ease(k));
    gl.uniform1f(u.time, now / 1000);
    gl.uniform1f(u.aspect, rect.width / Math.max(1, rect.height));
    gl.uniform1f(u.seed, seed);
    gl.uniform1f(u.lumMix, lumMix);
    gl.uniform1f(u.soft, soft);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // Copie immédiate dans la zone (le contexte partagé sert ensuite aux autres effets)
    out.clearRect(0, 0, cw, ch);
    out.drawImage(sh.canvas, 0, 0);

    if (k >= 1) end();
    else raf = requestAnimationFrame(frame);
  };
  // Première image dessinée tout de suite : pas une image vide entre l'appel et l'effet
  frame(performance.now());

  // Filet de sécurité : un onglet en arrière-plan gèle requestAnimationFrame
  safety = setTimeout(end, delay + duration + 2500);

  Object.assign(handle, { cancel: end, finished });
  host._morph = handle;
  return finished;
}
