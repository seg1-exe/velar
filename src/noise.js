/* ──────────────────────────────────────────────────────────────
   Fond animé : grain fin et aléatoire (comme un grain de film)
   révélé par une lumière douce qui erre et se déforme lentement,
   indépendamment de la page. Grain couleur --fg : blanc sur fond
   sombre, noir sur fond clair. Le grain est fixe (pas de
   scintillement) : seule la lumière bouge dessous, et chaque grain
   s'allume ou s'éteint selon elle.
   ────────────────────────────────────────────────────────────── */

const SETTINGS = {
  grain: 1, // taille d'un grain, en px CSS (1 = très fin, 2 = plus visible)
  speed: 0.8, // vitesse globale du mouvement
  fps: 24, // le mouvement est lent, inutile d'aller plus vite
  lightScale: 4, // la lumière (lisse) est calculée en 1/4 de résolution, le grain en pleine résolution
};

const VERT = `
attribute vec2 pos;
void main() { gl_Position = vec4(pos, 0.0, 1.0); }
`;

/* Deux passes :
   1. la lumière (bruit déformé, coûteux mais très lisse) dans une petite texture, 1/4 de résolution ;
   2. plein écran : la lumière agrandie (lissée par le GPU) + le grain net, presque gratuit.
   Avant, la lumière était recalculée pour chaque pixel de l'écran : c'était le plus lourd du site. */
const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

const LIGHT_FRAG = PRECISION + `
uniform vec2 res;
uniform float t;
// En dessous de ce niveau de lumière, rien (plus c'est haut, plus la lumière est resserrée)
#define COVER_FROM 0.08

// Bruit simplex 2D (d'après Ashima Arts / Stefan Gustavson, licence MIT) :
// formes rondes et sans orientation de grille, contrairement au value noise.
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
  m = m * m;
  m = m * m;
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

// Somme d'octaves tournées les unes par rapport aux autres : aucun axe privilégié.
// Renvoie environ -0.45 → 0.45.
float fbm(vec2 p) {
  const mat2 turn = mat2(0.8, 0.6, -0.6, 0.8);
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 3; i++) { v += a * snoise(p); p = turn * p * 2.02 + 7.3; a *= 0.5; }
  return v * 0.5;
}

// Paramètres de la lumière, calculés côté JS à chaque image (trajectoires organiques)
uniform vec2 c1;
uniform vec2 c2;
uniform float a1;
uniform float stretch;
uniform float size1;
uniform float size2;
uniform float amp2;

// Lumière : une grande tache douce et allongée + un halo secondaire.
// Le contour est déformé par un champ de bruit lui-même déformé (domain warping) :
// un mouvement de fumée plutôt qu'une translation.
float light(vec2 p) {
  float s = t * 0.035;

  vec2 w1 = vec2(fbm(p * 0.9 + vec2(s, -s * 0.7)), fbm(p * 0.9 + vec2(5.2 - s * 0.6, 1.3 + s)));
  vec2 w2 = vec2(fbm(p * 1.7 + w1 * 2.0 + vec2(1.7, 9.2) + s * 0.8), fbm(p * 1.7 + w1 * 2.0 + vec2(8.3, 2.8) - s * 0.5));
  vec2 q = p + w1 * 0.2 + w2 * 0.05;

  vec2 d1 = q - c1;
  d1 = mat2(cos(a1), sin(a1), -sin(a1), cos(a1)) * d1;
  d1.x *= stretch;
  float b1 = exp(-dot(d1, d1) / size1);

  vec2 d2 = q - c2;
  float b2 = exp(-dot(d2, d2) / size2) * amp2;

  return clamp(b1 + b2, 0.0, 1.0);
}

void main() {
  float l = light((gl_FragCoord.xy - 0.5 * res) / res.y);
  // Dégradé continu et doux ; rien hors de la lumière
  gl_FragColor = vec4(smoothstep(COVER_FROM, 1.0, l), 0.0, 0.0, 1.0);
}
`;

const GRAIN_FRAG = PRECISION + `
uniform vec2 res;
uniform vec3 col;
uniform sampler2D lightTex;  // lumière en basse résolution
uniform sampler2D grainTex;  // bruit blanc précalculé (fiable aussi sur mobile)
uniform float grainPx;       // taille d'un grain en pixels du canvas
// Intensité du grain posé sur le dégradé (0 = dégradé lisse, 0.5 = grain marqué)
#define GRAIN_AMOUNT 0.22

void main() {
  float d = texture2D(lightTex, gl_FragCoord.xy / res).r;
  // Léger grain par-dessus, qui texture la lumière sans la transformer en points.
  // Il s'efface dans le noir (multiplié par la lumière) pour ne pas salir le fond.
  float n = texture2D(grainTex, gl_FragCoord.xy / (256.0 * grainPx)).r - 0.5;
  float a = clamp(d + n * GRAIN_AMOUNT * sqrt(d), 0.0, 1.0);
  gl_FragColor = vec4(col * a, a);
}
`;

/* Bruit 1D lissé (valeur + fbm) pour les trajectoires : jamais de ligne droite
   ni d'aller-retour régulier, la lumière erre. Renvoie environ -1 → 1. */
const hash1 = (n) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const noise1 = (x) => {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash1(i) * (1 - u) + hash1(i + 1) * u;
};
const wander = (x, seed) => {
  let v = 0;
  let a = 0.5;
  let s = x + seed * 17.3;
  for (let k = 0; k < 3; k++) {
    v += a * noise1(s);
    s = s * 2.03 + 7.1;
    a *= 0.5;
  }
  return (v - 0.4375) * 2.6;
};

// Les deux lumières errent lentement sur tout le fond, bords et hors-champ compris.
// « push » les pousse vers les extrémités : elles passent plus de temps près des bords
// qu'au centre, où est le contenu, sans y être enfermées.
// aspect = largeur / hauteur de l'écran (les coordonnées vont de -aspect/2 à aspect/2 en x, -0.5 à 0.5 en y)
const push = (v) => Math.sign(v) * Math.min(1.1, Math.pow(Math.abs(v), 0.6) * 1.05);

function lightParams(t, aspect = 1.6) {
  const s = t * 0.035;
  const hx = aspect / 2;
  return {
    c1: [push(wander(s * 0.5, 3.1)) * hx, push(wander(s * 0.43, 8.7)) * 0.52],
    c2: [push(wander(s * 0.46, 31.7)) * hx, push(wander(s * 0.39, 44.1)) * 0.52],
    a1: 0.5 + wander(s * 0.3, 15.2) * 0.5,
    stretch: 0.6 + 0.12 * wander(s * 0.37, 21.4),
    size1: 0.1 + 0.025 * wander(s * 0.41, 4.4),
    size2: 0.065 + 0.02 * wander(s * 0.5, 52.9),
    amp2: 0.75 + 0.15 * wander(s * 0.33, 60.3),
  };
}

function parseColor(str) {
  const c = str.trim();
  if (c.startsWith('#')) {
    const h = c.length === 4 ? c.replace(/#(.)(.)(.)/, '#$1$1$2$2$3$3') : c;
    return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  }
  const m = c.match(/[\d.]+/g);
  return m ? m.slice(0, 3).map((v) => +v / 255) : [1, 1, 1];
}

export function initNoiseBackground() {
  const canvas = document.createElement('canvas');
  canvas.className = 'noise-bg';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false });
  if (!gl) {
    canvas.remove();
    return;
  }

  const shader = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  const vert = shader(gl.VERTEX_SHADER, VERT);
  const program = (frag) => {
    const prog = gl.createProgram();
    gl.attachShader(prog, vert);
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, frag));
    gl.linkProgram(prog);
    return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
  };
  const lightProg = program(LIGHT_FRAG);
  const grainProg = program(GRAIN_FRAG);
  if (!lightProg || !grainProg) {
    canvas.remove();
    return;
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  [lightProg, grainProg].forEach((prog) => {
    const loc = gl.getAttribLocation(prog, 'pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  });

  const L = (name) => gl.getUniformLocation(lightProg, name);
  const G = (name) => gl.getUniformLocation(grainProg, name);
  const uLightRes = L('res');
  const uT = L('t');
  const uLight = ['c1', 'c2', 'a1', 'stretch', 'size1', 'size2', 'amp2'].map((n) => [n, L(n)]);
  const uRes = G('res');
  const uCol = G('col');
  const uGrainPx = G('grainPx');

  // Texture de bruit blanc 256 × 256 (répétée), lue au plus proche : grain net (unité 1)
  const noisePx = new Uint8Array(256 * 256);
  crypto.getRandomValues(noisePx);
  gl.activeTexture(gl.TEXTURE1);
  const grainTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, grainTex);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 256, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, noisePx);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);

  // Lumière en basse résolution, rendue dans une texture lue en lissage linéaire (unité 0)
  gl.activeTexture(gl.TEXTURE0);
  const lightTex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, lightTex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();

  gl.useProgram(grainProg);
  gl.uniform1i(G('lightTex'), 0);
  gl.uniform1i(G('grainTex'), 1);

  let lw = 1;
  let lh = 1;

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = performance.now() - Math.random() * 600000; // chaque visite commence ailleurs
  let time = 0;

  const draw = () => {
    // 1. Lumière dans la petite texture
    gl.useProgram(lightProg);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.viewport(0, 0, lw, lh);
    gl.uniform1f(uT, time);
    const lp = lightParams(time, canvas.width / canvas.height);
    uLight.forEach(([n, l]) => (Array.isArray(lp[n]) ? gl.uniform2fv(l, lp[n]) : gl.uniform1f(l, lp[n])));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // 2. Plein écran : lumière agrandie + grain
    gl.useProgram(grainProg);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  // Pleine résolution (plafonnée) pour le grain, qui doit rester net ; lumière en 1/4
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(innerWidth * dpr));
    const h = Math.max(1, Math.round(innerHeight * dpr));
    canvas.width = w;
    canvas.height = h;
    lw = Math.max(1, Math.round(w / SETTINGS.lightScale));
    lh = Math.max(1, Math.round(h / SETTINGS.lightScale));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, lightTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lw, lh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lightTex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.useProgram(lightProg);
    gl.uniform2f(uLightRes, lw, lh);
    gl.useProgram(grainProg);
    gl.uniform2f(uRes, w, h);
    gl.uniform1f(uGrainPx, Math.max(1, Math.round(SETTINGS.grain * dpr)));
    draw();
  };

  const setColor = () => {
    gl.useProgram(grainProg);
    gl.uniform3fv(uCol, parseColor(getComputedStyle(document.documentElement).getPropertyValue('--fg')));
    draw();
  };

  time = (performance.now() - start) / 1000 * SETTINGS.speed;
  resize();
  setColor();
  addEventListener('resize', resize);
  // Changement de thème : le grain passe de blanc à noir (ou inversement)
  new MutationObserver(setColor).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  if (still) return; // « réduire les animations » : une seule image, fixe

  let last = 0;
  const loop = (now) => {
    if (now - last >= 1000 / SETTINGS.fps) {
      last = now;
      time = ((now - start) / 1000) * SETTINGS.speed;
      draw();
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
