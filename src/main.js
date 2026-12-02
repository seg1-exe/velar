import { projects, clients, services, about, playground } from './data.js';
import { legalHTML } from './legal.js';
import { initNoiseBackground } from './noise.js';
import { initCursor } from './cursor.js';
import { morph, fill } from './morph.js';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';

/* ──────────────────────────────────────────────────────────────
   Utilitaires
   ────────────────────────────────────────────────────────────── */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad = (n) => String(n).padStart(2, '0');
const mod = (a, n) => ((a % n) + n) % n;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const isMobile = () => window.matchMedia('(max-width: 899px)').matches;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const fmtTime = (t) => {
  if (!isFinite(t)) t = 0;
  return `${pad(Math.floor(t / 60))}:${pad(Math.floor(t % 60))}`;
};

const store = {
  get(key, fallback) {
    try {
      return localStorage.getItem(key) ?? fallback;
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {
      /* stockage indisponible : l'état reste en mémoire */
    }
  },
};

const ICONS = {
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6z"/></svg>',
};

/* ──────────────────────────────────────────────────────────────
   Segments de texte : le texte est découpé en morceaux qui s'écrivent
   l'un après l'autre (machine à écrire), mais qui coulent normalement
   dans le paragraphe (pas de retrait, pas de retour à la ligne forcé).
   ────────────────────────────────────────────────────────────── */

function breakLines(text, max) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && (line + ' ' + word).length > max) {
      lines.push(line);
      line = word;
    } else line = line ? line + ' ' + word : word;
  }
  // Pas de mot orphelin sur la dernière ligne
  if (line && lines.length && line.length < 12) lines[lines.length - 1] += ' ' + line;
  else if (line) lines.push(line);
  return lines;
}

function lines(text, max, { typed = true, display = false } = {}) {
  return breakLines(text, max)
    .map((l) => `<span class="line"${typed ? ' data-type' : ''}>${display ? splitTitle(l) : esc(l)}</span>`)
    .join(' ');
}

/* ──────────────────────────────────────────────────────────────
   Effets texte (inspirés de project-cult.digital)
   ────────────────────────────────────────────────────────────── */

const SVGNS = 'http://www.w3.org/2000/svg';
const fxDefs = $('#fx-defs defs');
let fxCount = 0;
// Effets figés seulement si l'utilisateur a demandé à réduire les animations (mobile compris)
const fullMotion = () => !reducedMotion();

// Filtre propre à chaque titre :
// 1. seuil : flou gaussien puis alpha coupé net. En faisant varier le flou, les lettres
//    naissent de taches (flou fort → faible) ou fondent (faible → fort) ;
// 2. bruit : déplacement par une texture de turbulence (le grain des titres).
function createThreshold() {
  const id = 'th-' + ++fxCount;
  const filter = document.createElementNS(SVGNS, 'filter');
  const attrs = { id, x: '-20%', y: '-40%', width: '140%', height: '180%', 'color-interpolation-filters': 'sRGB' };
  Object.entries(attrs).forEach(([k, v]) => filter.setAttribute(k, v));
  filter.innerHTML =
    '<feGaussianBlur in="SourceGraphic" stdDeviation="1" result="b"/>' +
    '<feColorMatrix in="b" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 255 -140" result="t"/>' +
    '<feTurbulence type="fractalNoise" baseFrequency="0.4" numOctaves="1" seed="3" result="noise"/>' +
    '<feDisplacementMap in="t" in2="noise" scale="2" xChannelSelector="R" yChannelSelector="G"/>';
  fxDefs.appendChild(filter);
  const blur = filter.firstElementChild;
  let value = 1; // flou de base (formation / fonte)
  let raf = 0;

  const set = (v) => {
    value = v;
    blur.setAttribute('stdDeviation', v.toFixed(2));
  };

  const run = (target, factor) =>
    new Promise((resolve) => {
      cancelAnimationFrame(raf);
      if (!fullMotion()) {
        set(1);
        return resolve();
      }
      const tick = () => {
        let v = value * factor;
        const done = factor < 1 ? v <= target : v >= target;
        if (done) v = target;
        set(v);
        if (done) resolve();
        else raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });

  return {
    apply(...els) {
      els.forEach((el) => {
        el.style.setProperty('--th', `url(#${id})`);
        el.classList.add('fx');
      });
      return this;
    },
    hide() {
      if (fullMotion()) set(60);
      return this;
    },
    form(from = 50, decay = 0.92) {
      if (fullMotion()) set(Math.max(value, from));
      return run(1, decay);
    },
    melt(to = 36) {
      return run(to, 1.3);
    },
    destroy() {
      cancelAnimationFrame(raf);
      // Retrait différé : l'ancienne page reste affichée pendant la transition
      setTimeout(() => filter.remove(), 1500);
    },
  };
}

// Machine à écrire : la partie non tapée reste dans le flux (invisible), donc rien ne saute
function typeText(el, text, { cps = 70, max = 900, delay = 0 } = {}) {
  cancelAnimationFrame(el._twRaf);
  clearTimeout(el._twTimer);
  text = text ?? el.dataset.text ?? el.textContent;
  el.dataset.text = text;
  if (!fullMotion() || !text) {
    el.classList.remove('is-typing');
    el.textContent = text;
    return Promise.resolve();
  }
  el.innerHTML = '<span class="tw-typed"></span><span class="tw-ghost"></span>';
  const [typed, ghost] = el.children;
  ghost.textContent = text;
  el.classList.add('is-typing');
  const rate = Math.max(cps, text.length / (max / 1000));

  return new Promise((resolve) => {
    el._twTimer = setTimeout(() => {
      const start = performance.now();
      const tick = (now) => {
        const n = Math.min(text.length, Math.floor(((now - start) / 1000) * rate));
        typed.textContent = text.slice(0, n);
        ghost.textContent = text.slice(n);
        if (n < text.length) {
          el._twRaf = requestAnimationFrame(tick);
        } else {
          el._twTimer = setTimeout(() => {
            el.classList.remove('is-typing');
            el.textContent = text;
            resolve();
          }, 380);
        }
      };
      el._twRaf = requestAnimationFrame(tick);
    }, delay);
  });
}

// Avant d'être tapé, l'élément garde sa place mais n'affiche rien
function blankText(el) {
  el.dataset.text = el.dataset.text ?? el.textContent;
  if (!fullMotion()) return;
  el.innerHTML = '<span class="tw-ghost"></span>';
  el.firstChild.textContent = el.dataset.text;
}

function stopTyping(el) {
  cancelAnimationFrame(el._twRaf);
  clearTimeout(el._twTimer);
}

// Révèle à l'entrée dans l'écran : [data-fx] se forme, [data-type] s'écrit
function reveal(root, scroller, startDelay = 0) {
  const thresholds = new Map();
  const typed = [];
  $$('[data-fx]', root).forEach((el) => thresholds.set(el, createThreshold().apply(el).hide()));
  $$('[data-type]', root).forEach((el) => {
    blankText(el);
    typed.push(el);
  });

  let batch = 0;
  let fxBatch = 0; // titres entrés à l'écran ensemble : ils se forment l'un après l'autre
  let batchTimer;
  const fxTimers = [];
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const th = thresholds.get(en.target);
        if (th) fxTimers.push(setTimeout(() => th.form(55, 0.93), fxBatch++ * 90));
        else typeText(en.target, null, { delay: 120 + batch++ * 70 });
      });
      clearTimeout(batchTimer);
      batchTimer = setTimeout(() => (batch = fxBatch = 0), 200);
    },
    { root: scroller, threshold: 0 },
  );
  // Départ différé quand la page arrive sous le rideau de transition
  const startTimer = setTimeout(() => [...thresholds.keys(), ...typed].forEach((el) => io.observe(el)), startDelay);

  return () => {
    clearTimeout(startTimer);
    io.disconnect();
    clearTimeout(batchTimer);
    fxTimers.forEach(clearTimeout);
    thresholds.forEach((th) => th.destroy());
    typed.forEach(stopTyping);
  };
}

// Approches irrégulières dans les titres, comme sur la référence. Déterministe par titre.
const JITTER = ['-0.03em', '-0.015em', '0.02em', '0.04em'];
function hash(str) {
  let h = 2166136261;
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

// Titre avec retours à la ligne imposés (titleLines dans data.js)
const titleText = (p) => (p.titleLines || [p.title]).join('\n');
const titleMarkup = (text) => text.split('\n').map(splitTitle).join('<br>');

function splitTitle(text) {
  return text
    .split(' ')
    .map((word, wi) => {
      const chars = [...word];
      if (chars.length < 4) return `<span class="word">${esc(word)}</span>`;
      const h = hash(text + wi);
      const start = 1 + (h % (chars.length - 2));
      const len = 1 + ((h >> 4) % 2);
      const ls = JITTER[(h >> 8) % JITTER.length];
      const a = chars.slice(0, start).join('');
      const b = chars.slice(start, start + len).join('');
      const c = chars.slice(start + len).join('');
      return `<span class="word">${esc(a)}<span style="letter-spacing:${ls}">${esc(b)}</span>${esc(c)}</span>`;
    })
    .join(' ');
}

// Réduit la taille du titre tant qu'un mot dépasse la colonne ou que le titre fait plus de
// deux lignes
const TITLE_MAX_LINES = 2;
function fitTitle(el) {
  el.style.fontSize = '';
  const words = $$('.word', el);
  words.forEach((w) => (w.style.marginLeft = ''));
  let size = parseFloat(getComputedStyle(el).fontSize);
  const lineH = () => parseFloat(getComputedStyle(el).lineHeight) || size * 0.9;
  const tooWide = () =>
    words.some((w) => w.offsetWidth > el.clientWidth + 1) ||
    Math.round(el.offsetHeight / lineH()) > TITLE_MAX_LINES;
  while (tooWide() && size > 20) {
    size -= 2;
    el.style.fontSize = size + 'px';
  }
  alignTitle(el, words);
}

// Chaque lettre a une petite marge intérieure à gauche, qui grandit avec la taille du texte :
// sur un grand titre, la première lettre de chaque ligne commençait quelques pixels à droite
// du bord de la description. On la décale d'autant vers la gauche (mesure du dessin réel de
// la lettre). Largeur de la police (--display-wdth 112.5) = 'semi-expanded' pour le canvas.
const inkCtx = document.createElement('canvas').getContext('2d');
function alignTitle(el, words = $$('.word', el)) {
  const cs = getComputedStyle(el);
  inkCtx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  inkCtx.fontStretch = 'semi-expanded';
  const left = el.getBoundingClientRect().left;
  words
    .filter((w) => Math.abs(w.getBoundingClientRect().left - left) < 2) // débuts de ligne
    .forEach((w) => {
      const ch = (w.textContent.trim()[0] || '').toUpperCase();
      const bearing = ch ? -inkCtx.measureText(ch).actualBoundingBoxLeft : 0;
      if (bearing > 0) w.style.marginLeft = -bearing + 'px';
    });
}

const footerLinks = () => `<nav class="footer-links mono" aria-label="Legal">
  <a href="#/legal" data-type>Legal</a>
</nav>`;

/* ──────────────────────────────────────────────────────────────
   Molette pas à pas (home).
   Un geste = un pas : on attend que la molette se calme (inertie des trackpads
   comprise) avant d'accepter le pas suivant. L'état est global pour qu'un
   geste commencé sur une page ne déclenche pas un second pas sur la suivante.
   ────────────────────────────────────────────────────────────── */

const wheel = { acc: 0, locked: false, lockStart: 0, timer: 0, min: 650 };

function releaseWheel() {
  const elapsed = performance.now() - wheel.lockStart;
  if (elapsed < wheel.min) {
    wheel.timer = setTimeout(releaseWheel, wheel.min - elapsed);
    return;
  }
  wheel.locked = false;
  wheel.acc = 0;
}

function wheelStep(e, onStep, min = 650) {
  if (wheel.locked || transitioning) {
    clearTimeout(wheel.timer);
    wheel.timer = setTimeout(releaseWheel, 180);
    return;
  }
  wheel.acc += e.deltaY;
  if (Math.abs(wheel.acc) > 28) {
    const d = Math.sign(wheel.acc);
    Object.assign(wheel, { acc: 0, locked: true, lockStart: performance.now(), min });
    wheel.timer = setTimeout(releaseWheel, min);
    onStep(d);
  }
}

/* ──────────────────────────────────────────────────────────────
   Thème clair / sombre
   ────────────────────────────────────────────────────────────── */

const state = { workIndex: 0, enterDelay: 0 };

// Formation des vidéos et des stills (src/morph.js) : durée (ms) et flou du bord des taches
const MEDIA_MORPH = 650;
const MEDIA_SOFT = 0.05;

function initTheme() {
  const btns = $$('.theme-toggle');
  const sync = () => {
    const dark = document.documentElement.dataset.theme !== 'light';
    btns.forEach((btn) => {
      // Le bouton du menu mobile porte aussi un libellé
      const label = btn.classList.contains('theme-toggle--label') ? `<span>${dark ? 'light' : 'dark'} mode</span>` : '';
      btn.innerHTML = (dark ? ICONS.sun : ICONS.moon) + label;
      btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    });
  };
  const apply = () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    store.set('velar-theme', next);
    sync();
  };
  // Le nouveau thème se répand depuis l'icône en une tache aux bords granuleux
  // (View Transitions). Sans View Transitions, ou avant que la forme soit prête : bascule directe.
  let maskReady = false;
  let current = null; // bascule en cours
  let pending = false; // nombre impair de clics pendant la bascule : thème à inverser à la fin
  let restUntil = 0; // temps de repos après une bascule
  const THEME_REST = 350;
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 600));
  idle(() => themeMask().then(() => (maskReady = true)));

  // Pendant une bascule, le navigateur ne transmet plus les clics aux éléments de la page
  // (ils arrivent tous sur <html>, même avec pointer-events: none sur les couches de la
  // transition) : un clic rapide sur le bouton était perdu. On retrouve donc le bouton
  // à partir de la position du clic.
  document.addEventListener(
    'click',
    (e) => {
      if (!current || e.target !== document.documentElement) return;
      const btn = btns.find((b) => {
        const r = b.getBoundingClientRect();
        return r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      });
      if (btn) toggle(btn);
    },
    true,
  );

  btns.forEach((btn) => btn.addEventListener('click', () => toggle(btn)));

  function toggle(btn) {
    {
      if (!document.startViewTransition || reducedMotion() || !maskReady) return apply();
      // Clics en rafale : interrompre la bascule (skipTransition) et en relancer une, chacune
      // capturant toute la page, faisait planter Chrome / Brave (STATUS_BREAKPOINT). Donc :
      // - pendant une bascule, rien n'est interrompu : les clics sont comptés et le thème
      //   final est appliqué directement à la fin (nombre pair de clics : rien ne change) ;
      // - juste après une bascule (temps de repos), le clic change le thème directement,
      //   sans nouvelle capture.
      if (current) {
        pending = !pending;
        return;
      }
      if (performance.now() < restUntil) return apply();
      $$('.card__media').forEach((el) => (el.style.viewTransitionName = ''));
      const r = btn.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      const size = far / THEME_MASK_MIN_R; // à la fin, même le creux le plus profond dépasse l'écran
      // Les vidéos en lecture sont sorties de la capture de la page : elles restent vivantes
      // au-dessus de la tache (une vidéo ne change pas avec le thème), au lieu d'être figées
      // dans l'image de l'ancien thème
      // Seulement les vidéos réellement visibles : sortie de la capture, une vidéo passe
      // par-dessus tout le reste. Sur mobile, le bouton est dans le menu, qui recouvre la
      // vidéo : elle passait devant le menu, le header et le titre pendant la bascule.
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return !!hit && el.contains(hit);
      };
      const live = document.body.classList.contains('menu-open')
        ? []
        : $$('video')
            .filter((v) => !v.paused && v.getClientRects().length)
            .map((v) => v.closest('.card__media'))
            .filter((el, k, all) => el && all.indexOf(el) === k && visible(el))
            .slice(0, 8);
      live.forEach((el, k) => (el.style.viewTransitionName = `vt-media-${k}`));
      const vt = document.startViewTransition(apply);
      current = vt;
      pending = false;
      let maskAnim = null;
      vt.finished.finally(() => {
        current = null;
        maskAnim?.cancel(); // pas d'animations qui s'accumulent d'une bascule à l'autre
        live.forEach((el) => (el.style.viewTransitionName = ''));
        restUntil = performance.now() + THEME_REST;
        if (pending) {
          pending = false;
          apply();
        }
      });
      vt.ready
        .then(() =>
          (maskAnim = document.documentElement.animate(
            {
              maskSize: ['0px 0px', `${size}px ${size}px`],
              maskPosition: [`${x}px ${y}px`, `${x - size / 2}px ${y - size / 2}px`],
            },
            // fill 'forwards' : sans lui, à la dernière image le masque revenait à sa taille de
            // départ (0) avant la fin de la transition, et l'ancien thème réapparaissait un instant
            {
              duration: 1100,
              easing: 'cubic-bezier(.5,0,.2,1)',
              fill: 'forwards',
              pseudoElement: '::view-transition-new(root)',
            },
          )),
        )
        .catch(() => {});
    }
  }
  sync();
}

// Forme de la tache du changement de thème, calculée une seule fois en image : un contour
// irrégulier, flouté puis seuillé avec un tramage aléatoire, d'où un bord granuleux comme
// celui des titres. Une image se redimensionne sans effort à chaque image de l'animation,
// contrairement à un SVG filtré qu'il faudrait recalculer en permanence.
const THEME_MASK_MIN_R = 0.33; // rayon minimal de la tache, en fraction de l'image
function themeMask() {
  const N = 768;
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const waves = Array.from({ length: 5 }, (_, k) => ({
    f: k + 2,
    a: 0.022 / (1 + k * 0.6),
    p: Math.random() * Math.PI * 2,
  }));
  ctx.filter = 'blur(5px)';
  ctx.beginPath();
  for (let i = 0; i <= 360; i++) {
    const t = (i / 360) * Math.PI * 2;
    const r = (0.4 + waves.reduce((s, w) => s + w.a * Math.sin(w.f * t + w.p), 0)) * N;
    const x = N / 2 + Math.cos(t) * r;
    const y = N / 2 + Math.sin(t) * r;
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  }
  ctx.fillStyle = '#000';
  ctx.fill();
  const img = ctx.getImageData(0, 0, N, N);
  const d = img.data;
  for (let i = 3; i < d.length; i += 4) d[i] = d[i] > Math.random() * 255 ? 255 : 0;
  ctx.putImageData(img, 0, 0);

  const url = c.toDataURL('image/png');
  const style = document.createElement('style');
  style.textContent = `::view-transition-new(root){-webkit-mask-image:url(${url});mask-image:url(${url});}`;
  document.head.appendChild(style);
  // Image décodée d'avance : la première image de l'animation a déjà son masque
  const pre = new Image();
  pre.src = url;
  return pre.decode().catch(() => {});
}

/* Menu plein écran (mobile) */
function initMenu() {
  const btn = $('.menu-toggle');
  const menu = $('#menu');
  $('.menu__mail', menu).textContent = ['hello', 'velar-studio.com'].join('@');
  $('.menu__mail', menu).href = 'mailto:' + ['hello', 'velar-studio.com'].join('@');

  // Les grands liens ont le même effet que les titres de la home : ils se forment par taches
  // (filtre de seuil) à l'ouverture du menu, l'un après l'autre, et fondent à la fermeture
  const fx = $$('.menu__links .display', menu).map((t) => createThreshold().apply(t));
  let formTimers = [];

  const set = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'close' : 'menu';
    document.body.classList.toggle('menu-open', open);
    formTimers.forEach(clearTimeout);
    if (open) {
      menu.hidden = false;
      menu.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], {
        duration: 600,
        easing: 'cubic-bezier(.7,0,.2,1)',
      });
      formTimers = fx.map((th, k) => {
        th.hide();
        return setTimeout(() => th.form(60, 0.93), 200 + k * 90);
      });
    } else if (!menu.hidden) {
      fx.forEach((th) => th.melt());
      menu
        .animate([{ clipPath: 'inset(0 0 0% 0)' }, { clipPath: 'inset(0 0 100% 0)' }], {
          duration: 450,
          easing: 'cubic-bezier(.7,0,.2,1)',
        })
        .finished.then(() => {
          if (!document.body.classList.contains('menu-open')) menu.hidden = true;
        });
    }
  };
  btn.addEventListener('click', () => set(!document.body.classList.contains('menu-open')));
  // Un lien du menu (ou n'importe quelle navigation) le referme
  window.addEventListener('hashchange', () => set(false));
  $$('a', menu).forEach((a) => a.addEventListener('click', () => set(false)));
}

/* ──────────────────────────────────────────────────────────────
   Barre de lecture (temps, seek), posée dans la vidéo active
   ────────────────────────────────────────────────────────────── */

function createPlayer(getVideo) {
  const el = document.createElement('div');
  el.className = 'player mono';
  el.innerHTML = `
    <span class="player__time"><span class="player__cur">00:00</span><span class="player__dur"> / 00:00</span></span>
    <div class="player__scrub" role="slider" aria-label="Seek" tabindex="0" aria-valuemin="0" aria-valuemax="100"><span></span></div>`;
  const cur = $('.player__cur', el);
  const dur = $('.player__dur', el);
  const scrub = $('.player__scrub', el);
  const bar = $('span', scrub);

  // Un clic dans la barre ne met pas la vidéo en pause
  el.addEventListener('click', (e) => e.stopPropagation());

  const seekAt = (x) => {
    const v = getVideo();
    const r = scrub.getBoundingClientRect();
    if (v && isFinite(v.duration)) v.currentTime = Math.max(0, Math.min(1, (x - r.left) / r.width)) * v.duration;
  };
  const nudge = (s) => {
    const v = getVideo();
    if (v && isFinite(v.duration)) v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + s));
  };
  scrub.addEventListener('pointerdown', (e) => {
    scrub.setPointerCapture(e.pointerId);
    seekAt(e.clientX);
    const move = (ev) => seekAt(ev.clientX);
    scrub.addEventListener('pointermove', move);
    scrub.addEventListener('pointerup', () => scrub.removeEventListener('pointermove', move), { once: true });
  });
  scrub.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      nudge(e.key === 'ArrowRight' ? 5 : -5);
    }
  });

  // Temps et progression, image par image pour un seek fluide. Seulement quand la barre est
  // visible, et seulement ce qui a changé : réécrire le texte à chaque image forçait le
  // navigateur à recalculer la page en permanence.
  let raf;
  const last = { cur: '', dur: '', pct: -1 };
  const tick = () => {
    raf = requestAnimationFrame(tick);
    if (!el.closest('.is-awake, .is-paused')) return;
    const v = getVideo();
    const d = v?.duration;
    const c = fmtTime(v?.currentTime || 0);
    const t = ' / ' + fmtTime(d);
    const pct = d ? Math.round((v.currentTime / d) * 1000) / 10 : 0;
    if (c !== last.cur) cur.textContent = last.cur = c;
    if (t !== last.dur) dur.textContent = last.dur = t;
    if (pct !== last.pct) {
      last.pct = pct;
      bar.style.width = pct + '%';
      scrub.setAttribute('aria-valuenow', Math.round(pct));
    }
  };
  raf = requestAnimationFrame(tick);

  return { el, nudge, destroy: () => cancelAnimationFrame(raf) };
}

/* ──────────────────────────────────────────────────────────────
   WORK — slider infini à gauche ; titre, description et stills à droite.
   La vidéo active joue ; clic = lecture / pause, barre de lecture au survol.
   ────────────────────────────────────────────────────────────── */

function Work(root) {
  const N = projects.length;
  const BEFORE = N >= 5 ? 2 : 1; // cartes gardées au-dessus de la carte active
  // Sur mobile (diapositives verticales), version portrait de la vidéo quand elle existe
  const portrait = isMobile();
  const teaserOf = (p) => (portrait && p.teaserMobile) || p.teaser;
  const posterOf = (p) => (portrait && p.posterMobile) || p.poster;

  root.innerHTML = `
    <section class="work" aria-label="Work">
      <div class="work__list">
        <div class="work__track">
          ${projects
            .map(
              (p, i) => `
            <div class="card" data-index="${i}" aria-label="${esc(p.title)}">
              <div class="card__media">
                <img src="${posterOf(p)}" alt="" loading="${i < 4 ? 'eager' : 'lazy'}" draggable="false">
                <video muted loop playsinline preload="none" data-src="${teaserOf(p)}" poster="${posterOf(p)}"></video>
              </div>
            </div>`,
            )
            .join('')}
        </div>
      </div>

      <article class="work__info" aria-live="polite">
        <h1 class="work__title display"></h1>
        <div class="work__desc"></div>
        <div class="work__stills"></div>
      </article>

      <div class="work__footer">${footerLinks()}</div>
    </section>`;

  const track = $('.work__track', root);
  const cards = $$('.card', root);
  const titleEl = $('.work__title', root);
  const descEl = $('.work__desc', root);
  const stillsEl = $('.work__stills', root);
  const titleFx = createThreshold().apply(titleEl).hide();
  const offsets = new Array(N).fill(null);

  let index = -1;
  let token = 0;
  let playTimer;
  const mobile = isMobile();
  const video = () => (index < 0 ? null : $('video', cards[index]));
  const player = createPlayer(video);

  /* Survol d'un still (souris), ou tap (tablette : mise en page ordinateur sans survol ; les
     stills sont masqués sur téléphone) : il s'affiche à la place de la vidéo du projet ; la
     vidéo continue de jouer dessous. Souris : le temps du survol. Tactile : jusqu'à un nouveau
     tap sur ce still, sur la vidéo, ou le changement de projet ; un tap sur l'autre still le
     montre à son tour. */
  const preview = document.createElement('img');
  preview.className = 'card__still';
  preview.alt = '';
  preview.draggable = false;
  let previewOf = null; // still affiché
  const showStill = (s) => {
    previewOf = s;
    preview.src = $('img', s).src;
    preview.classList.add('is-on');
    $$('.still', stillsEl).forEach((x) => x.classList.toggle('is-shown', x === s));
  };
  const hideStill = () => {
    previewOf = null;
    preview.classList.remove('is-on');
    $$('.still', stillsEl).forEach((x) => x.classList.remove('is-shown'));
  };

  const step = () => cards[0].offsetHeight + parseFloat(getComputedStyle(root).getPropertyValue('--card-gap') || 20);

  // Chaque carte est placée selon sa distance (modulo) à la carte active : la boucle est sans fin.
  // Une carte qui passe d'un bout à l'autre le fait hors champ, sans transition.
  function layout() {
    if (mobile || index < 0) return;
    const s = step();
    cards.forEach((card, i) => {
      const off = mod(i - index + BEFORE, N) - BEFORE;
      const prev = offsets[i];
      const jump = prev === null || Math.abs(off - prev) > N / 2;
      offsets[i] = off;
      const t = `translateY(${off * s}px) scale(${off === 0 ? 1 : 0.94})`;
      if (jump) {
        card.style.transition = 'none';
        card.style.transform = t;
        card.offsetHeight;
        card.style.transition = '';
      } else card.style.transform = t;
    });
    fitTitle(titleEl);
  }

  function playCard(i) {
    clearTimeout(playTimer);
    cards.forEach((card, j) => {
      const v = $('video', card);
      if (j !== i) {
        v.pause();
        v.classList.remove('is-playing');
      }
    });
    playTimer = setTimeout(() => {
      const card = cards[i];
      const v = $('video', card);
      if (!v.src) v.src = v.dataset.src;
      v.play()
        .then(() => v.classList.add('is-playing'))
        .catch(() => {});
    }, 260);
  }

  /* Barre de lecture : visible au survol de la vidéo active (après un toucher sur mobile),
     masquée après 2,5 s sans mouvement ; toujours visible quand la vidéo est en pause */
  let idleTimer;
  const wake = () => {
    const card = cards[index];
    if (!card) return;
    card.classList.add('is-awake');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => card.classList.remove('is-awake'), 2500);
  };
  const sleep = () => {
    clearTimeout(idleTimer);
    cards.forEach((c) => c.classList.remove('is-awake'));
  };

  function toggle() {
    const v = video();
    if (!v) return;
    clearTimeout(playTimer);
    if (v.paused) {
      if (!v.src) v.src = v.dataset.src;
      v.play()
        .then(() => v.classList.add('is-playing'))
        .catch(() => {});
      cards[index].classList.remove('is-paused');
    } else {
      v.pause();
      cards[index].classList.add('is-paused');
    }
    wake();
  }

  // Changement de projet : le titre fond en taches puis le nouveau se forme, la description
  // s'écrit et les stills se forment l'un après l'autre (même effet que la vidéo)
  async function setInfo(p, first) {
    const my = ++token;
    [descEl, ...$$('*', descEl)].forEach(stopTyping);

    if (!first) {
      descEl.innerHTML = '';
      $$('.still', stillsEl).forEach((s) =>
        s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 280, easing: EASE_IO, fill: 'forwards' }),
      );
      await titleFx.melt();
      if (my !== token) return;
    }

    titleEl.innerHTML = titleMarkup(titleText(p));
    fitTitle(titleEl);
    titleFx.form(first ? 60 : 36, first ? 0.93 : 0.9);

    // Paragraphes séparés par une ligne vide dans data.js
    descEl.innerHTML = (p.description || '')
      .split(/\n\s*\n/)
      .filter((para) => para.trim())
      .map((para) => `<span class="para">${lines(para.trim(), 40, { typed: false })}</span>`)
      .join('');
    $$('.line', descEl).forEach((l, k) => {
      blankText(l);
      typeText(l, null, { delay: 120 + k * 110, max: 420 });
    });

    $$('.still', stillsEl).forEach((s) => s._morph?.cancel());
    stillsEl.innerHTML = (p.stills || [])
      .map((src) => `<figure class="still"><img src="${src}" alt="" draggable="false"></figure>`)
      .join('');
    $$('.still', stillsEl).forEach((s, k) => {
      morph(s, { to: fill(s), duration: MEDIA_MORPH * 0.9, delay: 120 + k * 90, soft: MEDIA_SOFT });
      s.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && showStill(s));
      s.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && hideStill());
      // Tactile : un tap montre le still, un second tap le retire
      s.addEventListener('pointerup', (e) => {
        if (e.pointerType === 'mouse') return;
        if (previewOf === s) hideStill();
        else showStill(s);
      });
    });
  }

  function setActive(i) {
    i = mod(i, N);
    if (i === index) return;
    const first = index < 0;
    index = i;
    state.workIndex = i;
    sleep();
    cards.forEach((c, j) => {
      c.classList.toggle('is-active', j === i);
      c.classList.remove('is-paused');
    });
    hideStill();
    $('.card__media', cards[i]).append(preview, player.el);
    layout();
    playCard(i);
    // La nouvelle vidéo se forme dans sa carte pendant qu'elle glisse au centre ; l'ancienne
    // s'en va simplement avec la liste. Pas sur le diaporama mobile (le défilement suffit).
    if (first || !mobile) {
      const m = $('.card__media', cards[i]);
      morph(m, { to: fill(m), duration: MEDIA_MORPH, delay: first ? 150 + state.enterDelay : 40, soft: MEDIA_SOFT });
    }
    if (first && state.enterDelay) {
      const my = token;
      setTimeout(() => my === token && setInfo(projects[i], first), state.enterDelay);
    } else setInfo(projects[i], first);
  }

  /* La molette fait défiler la liste projet par projet, en boucle */
  const onWheel = (e) => wheelStep(e, (d) => setActive(index + d), 1100);

  function onKey(e) {
    if (['ArrowDown', 'j', 'PageDown'].includes(e.key)) {
      e.preventDefault();
      setActive(index + 1);
    } else if (['ArrowUp', 'k', 'PageUp'].includes(e.key)) {
      e.preventDefault();
      setActive(index - 1);
    } else if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('a,button,[role=slider]')) {
      e.preventDefault();
      toggle();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      player.nudge(e.key === 'ArrowRight' ? 5 : -5);
      wake();
    }
  }

  let touchY = null;
  const onTouchStart = (e) => (touchY = e.touches[0].clientY);
  const onTouchEnd = (e) => {
    if (touchY == null) return;
    const dy = touchY - e.changedTouches[0].clientY;
    if (Math.abs(dy) > 40) setActive(index + Math.sign(dy));
    touchY = null;
  };

  cards.forEach((card, i) => {
    card.addEventListener('click', () => {
      // Un still est affiché (tap) : le tap sur la vidéo le retire, sans mettre en pause
      if (i === index && previewOf) return hideStill();
      if (i === index) toggle();
      else if (!mobile) setActive(index + offsets[i]);
    });
    card.addEventListener('pointermove', (e) => {
      if (i === index && e.pointerType === 'mouse') wake();
    });
    card.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(idleTimer);
      card.classList.remove('is-awake');
    });
  });

  // Les stills des autres projets sont chargés d'avance : ils se forment sans attendre
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1200));
  idle(() => projects.forEach((p) => (p.stills || []).forEach((src) => (new Image().src = src))));

  let observer;
  const cleanups = [];
  if (mobile) {
    // Mobile : un projet par écran, défilement aimanté. Les infos restent fixes en bas
    // (en négatif) ; quand une autre diapositive se pose, le titre fond puis se reforme,
    // comme sur desktop.
    root.classList.add('view--snap');
    // Header en blanc (sans mode différence) sur les vidéos plein écran
    document.documentElement.classList.add('is-slides');
    cleanups.push(() => {
      root.classList.remove('view--snap');
      document.documentElement.classList.remove('is-slides');
    });
    observer = new IntersectionObserver(
      (entries) => {
        const best = entries.find((en) => en.isIntersecting && en.intersectionRatio > 0.6);
        if (best) setActive(+best.target.dataset.index);
      },
      { threshold: [0, 0.6, 1] },
    );
    cards.forEach((c) => observer.observe(c));

    // Défilement infini par recyclage : la diapositive affichée est toujours gardée au
    // milieu de la liste. Quand le défilement s'arrête, les diapositives hors écran passent
    // d'un bout à l'autre et la position est compensée d'autant : rien ne bouge à l'écran,
    // et la diapositive affichée (avec sa vidéo) n'est jamais déplacée.
    const mid = Math.floor(N / 2);
    const slideH = () => cards[0].offsetHeight;
    const rotate = (delta) => {
      for (let k = 0; k < delta; k++) track.appendChild(track.firstElementChild);
      for (let k = 0; k < -delta; k++) track.prepend(track.lastElementChild);
    };
    const recenter = () => {
      const h = slideH();
      const k = Math.round(root.scrollTop / h);
      if (Math.abs(root.scrollTop - k * h) > 2) return; // pas encore posé sur une diapositive
      const delta = k - mid;
      if (!delta) return;
      rotate(delta);
      // Position absolue, pas relative : après le déplacement des diapositives, le navigateur
      // se recale parfois déjà de lui-même sur la diapositive affichée (scroll snap) ; une
      // correction relative s'y ajoutait et la page sautait sans fin entre deux projets
      root.scrollTop = mid * h;
    };
    let settleTimer;
    const onScroll = () => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(recenter, 140);
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    root.addEventListener('scrollend', recenter);

    // Molette, trackpad, clavier (écran étroit sur ordinateur) : un projet par geste, comme sur
    // desktop. Sans ça, le défilement aimanté se recale sur la diapositive la plus proche : un
    // petit geste revenait en arrière, et l'inertie d'un trackpad pouvait sauter plusieurs projets.
    // Le doigt garde le défilement natif.
    const stepSlide = (d) => {
      const h = slideH();
      root.scrollTo({ top: (Math.round(root.scrollTop / h) + d) * h, behavior: reducedMotion() ? 'auto' : 'smooth' });
    };
    const onWheelSlides = (e) => {
      if (e.ctrlKey) return; // zoom du trackpad
      e.preventDefault();
      wheelStep(e, stepSlide, 750);
    };
    const onKeySlides = (e) => {
      if (['ArrowDown', 'PageDown'].includes(e.key)) stepSlide(1);
      else if (['ArrowUp', 'PageUp'].includes(e.key)) stepSlide(-1);
      else return;
      e.preventDefault();
    };
    root.addEventListener('wheel', onWheelSlides, { passive: false });
    window.addEventListener('keydown', onKeySlides);
    cleanups.push(() => {
      clearTimeout(settleTimer);
      root.removeEventListener('scroll', onScroll);
      root.removeEventListener('scrollend', recenter);
      root.removeEventListener('wheel', onWheelSlides);
      window.removeEventListener('keydown', onKeySlides);
    });

    // Départ : le projet courant au milieu de la liste
    rotate([...track.children].indexOf(cards[state.workIndex]) - mid);
    root.scrollTop = mid * slideH();
    setActive(state.workIndex);
  } else {
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKey);
    root.addEventListener('touchstart', onTouchStart, { passive: true });
    root.addEventListener('touchend', onTouchEnd);
    window.addEventListener('resize', layout);
    cleanups.push(() => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', layout);
    });
    setActive(state.workIndex);
    document.fonts?.ready.then(layout);
  }

  return () => {
    token++;
    titleFx.destroy();
    player.destroy();
    clearTimeout(playTimer);
    clearTimeout(idleTimer);
    observer?.disconnect();
    cleanups.forEach((fn) => fn());
    [descEl, ...$$('*', descEl)].forEach(stopTyping);
    $$('video', root).forEach((v) => v.pause());
  };
}

/* ──────────────────────────────────────────────────────────────
   PLAYGROUND — mur infini de médias épars.
   Chaque média garde son format d'origine (jamais recadré) et une taille proportionnelle à
   celle de son fichier d'origine, avec de l'air autour. Les médias forment un motif (voir
   pgLayout), plus grand que l'écran, répété à l'infini dans les deux sens. On s'y promène en
   glissant (souris, doigt), à la molette ou aux flèches, avec de l'inertie.
   Pour rester fluide : les tuiles hors écran ne sont pas dessinées (opacité 0), et une balise
   <video> n'est créée que pour une tuile visible, mur arrêté, dans la limite de
   PG_MAX_VIDEOS à la fois ; sinon la tuile montre l'affiche de la vidéo.
   ────────────────────────────────────────────────────────────── */

// Motif : les médias répartis régulièrement sur une surface qui se répète (voir pgLayout).
// Sa taille découle de PG_COVERAGE : la part de la surface couverte par les médias.
const PG_COVERAGE = 0.34; // plus haut = plus serré
const PG_MIN_GAP = 320; // écart minimal entre deux médias, en pixels d'origine
// Échelle : le média le plus large à l'origine (2048 px) prend cette part de la largeur de la
// fenêtre ; les autres suivent (voir PG_SIZE_CURVE)
const PG_WIDEST = { desktop: 0.3, mobile: 0.62 };
const PG_SCALE_MAX = 0.3; // plafond (grands écrans) : 2048 px d'origine → 614 px à l'écran
// Écarts de taille resserrés : 1 = tailles proportionnelles à l'origine ; plus bas, les petits
// médias sont agrandis (0,5 : un média 3 fois plus petit à l'origine ne l'est plus que 1,7 fois).
// Le format de chaque média ne change pas.
const PG_SIZE_CURVE = 0.5;

/* Place les médias dans le motif, en pixels d'origine. Nouvelle disposition à chaque arrivée
   sur la page (ordre et positions tirés au hasard), pour ne pas tomber toujours sur les mêmes
   médias. Calcul d'environ 30 ms.
   1. Départ : une grille de 6 × 5 places (une reste vide), les médias mélangés, puis échangés
      tant que ça évite d'avoir côte à côte deux médias de la même slide (souvent proches) ou
      deux vidéos (recuit simulé, motif répété compris).
   2. Répartition régulière sur tout le motif, sans grand vide ni paquet serré (détail plus bas).
   (Avant : une case par média, de la taille du plus grand ; les petits médias y laissaient de
   grands vides, et la case vide un trou de la taille d'une case.) */
const PG_COLS = 6;
const PG_ROWS = 5;
function pgLayout(seed = (Math.random() * 2 ** 32) | 0) {
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const n = PG_COLS * PG_ROWS;
  const cells = Array.from({ length: n }, (_, i) => playground[i] || null);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [cells[i], cells[j]] = [cells[j], cells[i]];
  }
  const slide = (m) => m.src.match(/\/s(\d+)-/)?.[1];
  const clash = (a, b) => (!a || !b ? 0 : (slide(a) === slide(b) ? 4 : 0) + (a.type === 'video' && b.type === 'video' ? 1 : 0));
  // Voisins de chaque place sur le motif répété (côtés : poids 1, coins : 0,5)
  const near = Array.from({ length: n }, (_, i) => {
    const c = i % PG_COLS;
    const r = Math.floor(i / PG_COLS);
    const out = [];
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++)
        if (dr || dc) out.push([mod(r + dr, PG_ROWS) * PG_COLS + mod(c + dc, PG_COLS), dr && dc ? 0.5 : 1]);
    return out;
  });
  const cost = (i) => near[i].reduce((sum, [j, w]) => sum + w * clash(cells[i], cells[j]), 0);
  const STEPS = 30000;
  for (let k = 0; k < STEPS; k++) {
    const i = Math.floor(rand() * n);
    const j = Math.floor(rand() * n);
    if (i === j) continue;
    const before = cost(i) + cost(j);
    [cells[i], cells[j]] = [cells[j], cells[i]];
    const after = cost(i) + cost(j);
    const temp = 1.5 * (1 - k / STEPS) + 1e-3;
    if (after > before && rand() > Math.exp((before - after) / temp)) [cells[i], cells[j]] = [cells[j], cells[i]];
  }

  // Tailles resserrées : les petits médias sont agrandis, les grands restent tels quels
  const sizeOf = (m) => Math.sqrt(m.w * m.h);
  const biggest = Math.max(...playground.map(sizeOf));
  const dims = new Map(
    playground.map((m) => {
      const k = (sizeOf(m) / biggest) ** (PG_SIZE_CURVE - 1);
      return [m, { w: m.w * k, h: m.h * k }];
    }),
  );

  // Surface du motif (un peu plus large que haute, comme un écran)
  const area = [...dims.values()].reduce((s, d) => s + d.w * d.h, 0) / PG_COVERAGE;
  const W = Math.sqrt(area * 1.35);
  const H = area / W;
  const cw = W / PG_COLS;
  const ch = H / PG_ROWS;

  // Départ : chaque média au centre de sa place, un peu décalé au hasard (centres des médias)
  const pts = [];
  cells.forEach((m, i) => {
    if (!m) return;
    const { w, h } = dims.get(m);
    pts.push({
      m,
      w,
      h,
      x: ((i % PG_COLS) + 0.5 + (rand() - 0.5) * 0.4) * cw,
      y: (Math.floor(i / PG_COLS) + 0.5 + (rand() - 0.5) * 0.4) * ch,
    });
  });

  /* Répartition, en trois temps (motif répété compris partout : un média près du bord droit
     compte comme voisin de ceux du bord gauche) :
     1. Répulsion : deux médias trop proches (écart bord à bord sous 0,8 fois le côté moyen de
        la surface par média) s'écartent l'un de l'autre, d'autant plus qu'ils sont proches.
        Défait les paquets.
     2. Comblement des vides : chaque média va vers le centre de la zone qui lui est la plus
        proche (méthode de Lloyd). Un média bordé d'un grand vide a une grande zone dont le
        centre est dans ce vide : il s'y avance, et les vides s'égalisent.
     3. Quelques passes ne corrigent plus que les écarts sous PG_MIN_GAP.
     Mesuré sur 12 tirages (fenêtre de 1024 px) : le plus grand vide fait en moyenne un cercle
     de 132 px de rayon (avant, avec une case par média : 203 à 275 px). Calcul : ~30 ms. */
  const wrap = (d, P) => d - P * Math.round(d / P);
  const relax = (iters, reach, strength, radial) => {
    for (let it = 0; it < iters; it++) {
      const k = strength * (1 - it / iters) + 0.02;
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const a = pts[i];
          const b = pts[j];
          const dx = wrap(b.x - a.x, W);
          const dy = wrap(b.y - a.y, H);
          const gx = Math.abs(dx) - (a.w + b.w) / 2;
          const gy = Math.abs(dy) - (a.h + b.h) / 2;
          const gap = Math.max(gx, gy);
          if (gap >= reach) continue;
          const push = ((reach - gap) * k) / 2;
          if (radial) {
            // dans la direction qui les sépare
            const len = Math.hypot(dx, dy) || 1;
            a.x -= (dx / len) * push;
            a.y -= (dy / len) * push;
            b.x += (dx / len) * push;
            b.y += (dy / len) * push;
          } else if (gx >= gy) {
            // sur l'axe où ils sont le plus séparés (le plus court pour retrouver l'écart)
            const s = Math.sign(dx) || 1;
            a.x -= s * push;
            b.x += s * push;
          } else {
            const s = Math.sign(dy) || 1;
            a.y -= s * push;
            b.y += s * push;
          }
        }
      }
    }
  };
  relax(260, Math.sqrt(area / pts.length) * 0.8, 0.12, true);

  // Comblement des vides : la surface est échantillonnée en points ; chaque point appartient au
  // média le plus proche (distance à son bord) ; chaque média avance vers le centre de ses points
  const GX = 60;
  const GY = Math.round((GX * H) / W);
  for (let it = 0; it < 30; it++) {
    const sx = new Float64Array(pts.length);
    const sy = new Float64Array(pts.length);
    const cnt = new Float64Array(pts.length);
    for (let r = 0; r < GY; r++) {
      for (let q = 0; q < GX; q++) {
        const x = ((q + 0.5) * W) / GX;
        const y = ((r + 0.5) * H) / GY;
        let best = Infinity;
        let bi = 0;
        let bdx = 0;
        let bdy = 0;
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          const dx = wrap(x - p.x, W);
          const dy = wrap(y - p.y, H);
          const ex = Math.max(0, Math.abs(dx) - p.w / 2);
          const ey = Math.max(0, Math.abs(dy) - p.h / 2);
          const d = ex * ex + ey * ey;
          if (d < best) [best, bi, bdx, bdy] = [d, i, dx, dy];
        }
        sx[bi] += bdx;
        sy[bi] += bdy;
        cnt[bi]++;
      }
    }
    pts.forEach((p, i) => {
      if (!cnt[i]) return;
      p.x += (sx[i] / cnt[i]) * 1.5;
      p.y += (sy[i] / cnt[i]) * 1.5;
    });
  }
  relax(80, PG_MIN_GAP, 0.5, false);

  // Coin haut gauche de chaque média, ramené dans le motif (un média peut déborder à droite ou
  // en bas : il se prolonge dans la copie voisine, voir build)
  const items = pts.map(({ m, w, h, x, y }) => ({ m, w, h, x: mod(x - w / 2, W), y: mod(y - h / 2, H) }));
  return { W, H, widest: Math.max(...items.map((it) => it.w)), items };
}
// Vidéos jouées en même temps au plus (les autres tuiles vidéo montrent leur affiche)
const PG_MAX_VIDEOS = { desktop: 8, mobile: 4 };

function Playground(root) {
  root.innerHTML = `
    <section class="pg" aria-label="Playground">
      <div class="pg__world"></div>
      <p class="pg__hint mono" data-type>Drag to explore</p>
      <div class="pg__footer">${footerLinks()}</div>
    </section>`;
  const section = $('.pg', root);
  const world = $('.pg__world', root);
  const still = reducedMotion();
  // Mobile : header en blanc sur un léger dégradé, comme sur la home (sinon le mode
  // différence le colore sur les images)
  const slides = isMobile();
  if (slides) document.documentElement.classList.add('is-slides');

  let scale = 0; // pixels d'écran par pixel d'origine
  let BW = 0;
  let BH = 0;
  let io;
  let tileIO;
  let grid = []; // tuiles par bloc [ligne][colonne][case]
  let prev = null; // décalage du mur à l'image précédente (pour repérer un recalage)

  // Tuiles affichées (is-in), tenues à jour au fil des entrées et sorties, sans parcourir la page
  const shownKeys = new Map(); // data-k → nombre de copies affichées
  const show = (tile, instant) => {
    tile.classList.add('is-in');
    if (instant) tile.classList.add('is-instant');
    shownKeys.set(tile.dataset.k, (shownKeys.get(tile.dataset.k) || 0) + 1);
  };
  const hide = (tile) => {
    if (!tile.classList.contains('is-in')) return;
    tile.classList.remove('is-in', 'is-instant');
    const n = (shownKeys.get(tile.dataset.k) || 1) - 1;
    if (n) shownKeys.set(tile.dataset.k, n);
    else shownKeys.delete(tile.dataset.k);
  };

  const layout = pgLayout();

  // Images décodées d'avance (29 petites images) : une tuile qui entre à l'écran a déjà son
  // image prête, au lieu de rester vide le temps de la décoder (petit blink)
  const preload = [...new Set(playground.map((m) => (m.type === 'video' ? m.poster : m.src)))].map((src) => {
    const im = new Image();
    im.src = src;
    im.decode().catch(() => {});
    return im;
  });

  // Une tuile : cadre (place, taille au format du média, apparition) + image (ou affiche de la
  // vidéo, qui viendra par-dessus) (data-k : le même média dans toutes les copies du motif)
  const tileHTML = ({ m, x, y, w, h }, k) => {
    const img = m.type === 'video' ? m.poster : m.src;
    const video = m.type === 'video' ? ` data-video="${m.src}"` : '';
    const px = (v) => Math.round(v * scale);
    return `<div class="pg__tile" data-k="${k}" style="left:${px(x)}px;top:${px(y)}px;width:${px(w)}px;height:${px(h)}px">
      <div class="pg__media"${video}><img src="${img}" alt="" draggable="false"></div>
    </div>`;
  };

  /* Vidéos : créées à l'arrivée d'une tuile à l'écran (après un court instant, pour ne pas
     en créer des dizaines pendant un glissé rapide), détruites à sa sortie pour libérer le
     décodeur ; au plus PG_MAX_VIDEOS à la fois, les suivantes attendent une place */
  const maxVideos = () => (isMobile() ? PG_MAX_VIDEOS.mobile : PG_MAX_VIDEOS.desktop);
  const playing = new Set();
  const waiting = new Set();
  const timers = new Map();
  const attach = (box) => {
    if (box._video || playing.size >= maxVideos()) {
      if (!box._video) waiting.add(box);
      return;
    }
    waiting.delete(box);
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto' });
    v.className = 'pg__video';
    v.setAttribute('muted', '');
    v.src = box.dataset.video;
    v.addEventListener('playing', () => v.classList.add('is-on'), { once: true });
    box.appendChild(v);
    box._video = v;
    playing.add(box);
    v.play().catch(() => {});
  };
  const detach = (box) => {
    waiting.delete(box);
    const v = box._video;
    if (!v) return;
    v.pause();
    v.removeAttribute('src');
    v.load(); // libère le décodeur
    v.remove();
    box._video = null;
    playing.delete(box);
    const next = waiting.values().next().value;
    if (next) attach(next);
  };
  const detachAll = () => {
    timers.forEach(clearTimeout);
    timers.clear();
    waiting.clear();
    [...playing].forEach(detach);
  };

  // Autant de copies du motif que nécessaire pour couvrir l'écran pendant qu'il défile
  function build() {
    io?.disconnect();
    tileIO?.disconnect();
    detachAll();
    const share = isMobile() ? PG_WIDEST.mobile : PG_WIDEST.desktop;
    scale = Math.min((innerWidth * share) / layout.widest, PG_SCALE_MAX);
    BW = Math.round(layout.W * scale);
    BH = Math.round(layout.H * scale);
    // Le motif est plus grand que l'écran : assez de copies pour le couvrir pendant qu'il défile,
    // plus une à gauche et une en haut (un média au bord droit ou bas d'une copie déborde sur la
    // suivante : celui de la copie d'avant doit exister pour remplir le début de l'écran)
    const nx = Math.ceil(innerWidth / BW) + 2;
    const ny = Math.ceil(innerHeight / BH) + 2;
    const base = state.enterDelay;
    let html = '';
    for (let by = -1; by < ny - 1; by++) {
      for (let bx = -1; bx < nx - 1; bx++) {
        html += `<div class="pg__block" style="left:${bx * BW}px;top:${by * BH}px;width:${BW}px;height:${BH}px">`;
        html += layout.items.map((it, i) => tileHTML(it, i)).join('');
        html += '</div>';
      }
    }
    world.innerHTML = html;
    // Tuiles rangées par bloc (ligne, colonne) puis par média, pour retrouver une jumelle
    const blockEls = $$('.pg__block', world);
    grid = Array.from({ length: ny }, (_, by) =>
      Array.from({ length: nx }, (_, bx) => $$('.pg__tile', blockEls[by * nx + bx])),
    );
    prev = null;

    /* Apparition des tuiles : chaque tuile qui entre à l'écran apparaît (même animation qu'à
       l'arrivée sur la page) et se cache quand elle en sort, pour réapparaître la fois suivante.
       À l'arrivée, cascade depuis le centre de l'écran ; ensuite, pendant un glissé, chaque
       tuile qui entre apparaît avec un léger décalage au hasard.
       Quand le mur se recale d'une période (glissé long), d'autres tuiles, identiques, prennent
       la place à l'écran : une tuile dont la jumelle (même data-k) était affichée apparaît donc
       directement, sinon tout l'écran réapparaissait d'un coup. Le motif est plus grand que
       l'écran : deux jumelles ne sont jamais visibles en même temps. */
    // (tuiles affichées, tenues à jour au fil des entrées et sorties, sans parcourir la page)
    let first = true;
    shownKeys.clear();
    tileIO = new IntersectionObserver((entries) => {
      const initial = first;
      first = false;
      // Jumelles affichées avant ce lot (les sorties du même lot comptent encore)
      const shown = new Set(shownKeys.keys());
      entries.forEach((en) => {
        const tile = en.target;
        if (!en.isIntersecting) return hide(tile);
        if (tile.classList.contains('is-in')) return;
        if (!initial && shown.has(tile.dataset.k)) return show(tile, true);
        const r = en.boundingClientRect;
        const delay = initial
          ? base + Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2) * 0.5
          : Math.random() * 120;
        tile.style.setProperty('--in', Math.round(delay) + 'ms');
        show(tile, false);
      });
    });
    $$('.pg__tile', world).forEach((tile) => tileIO.observe(tile));

    // Vidéos : lancées seulement une fois le mur arrêté (pas pendant un glissé ni son élan),
    // pour ne pas créer et détruire des décodeurs vidéo en continu pendant le mouvement
    const tryAttach = (box) => {
      timers.set(
        box,
        setTimeout(() => {
          if (moving()) return tryAttach(box);
          timers.delete(box);
          attach(box);
        }, 220),
      );
    };
    io = new IntersectionObserver((entries) =>
      entries.forEach((en) => {
        const box = en.target;
        clearTimeout(timers.get(box));
        timers.delete(box);
        if (en.isIntersecting) tryAttach(box);
        else detach(box);
      }),
    );
    $$('[data-video]', world).forEach((box) => io.observe(box));
  }

  /* Déplacement : position visée (glisser, molette, flèches) et position affichée qui la
     rejoint en douceur ; l'élan d'un glissé se prolonge et s'amortit */
  const cam = { x: 0, y: 0 };
  const aim = { x: 0, y: 0 };
  const vel = { x: 0, y: 0 };
  let drag = null;
  let moved = 0;
  let pressed = null; // média sur lequel le geste a commencé
  // Le mur bouge encore (glissé, élan, ou position affichée qui rejoint la position visée)
  const moving = () => !!drag || Math.abs(aim.x - cam.x) + Math.abs(aim.y - cam.y) > 4 || Math.abs(vel.x) + Math.abs(vel.y) > 0.5;

  const place = () => {
    const ox = mod(cam.x, BW);
    const oy = mod(cam.y, BH);
    // Recalage d'une période : les tuiles identiques qui prennent la place à l'écran sont
    // affichées tout de suite, dans la même image. Attendre l'observateur (qui répond après
    // l'image) laissait l'écran vide une image : un blink à chaque recalage.
    if (prev) {
      const sx = ox - prev.ox < -BW / 2 ? -1 : ox - prev.ox > BW / 2 ? 1 : 0;
      const sy = oy - prev.oy < -BH / 2 ? -1 : oy - prev.oy > BH / 2 ? 1 : 0;
      if (sx || sy) {
        grid.forEach((row, by) =>
          row.forEach((tiles, bx) =>
            tiles.forEach((tile, i) => {
              if (!tile.classList.contains('is-in')) return;
              const twin = grid[by + sy]?.[bx + sx]?.[i];
              if (twin && !twin.classList.contains('is-in')) show(twin, true);
            }),
          ),
        );
      }
    }
    prev = { ox, oy };
    world.style.transform = `translate3d(${-ox}px, ${-oy}px, 0)`;
  };

  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!drag) {
      aim.x += vel.x;
      aim.y += vel.y;
      vel.x *= 0.92;
      vel.y *= 0.92;
      if (Math.abs(vel.x) < 0.05) vel.x = 0;
      if (Math.abs(vel.y) < 0.05) vel.y = 0;
    }
    const k = still ? 1 : 0.14;
    const dx = aim.x - cam.x;
    const dy = aim.y - cam.y;
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return;
    cam.x += dx * k;
    cam.y += dy * k;
    place();
  };

  const onDown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (e.target.closest('a, button')) return;
    drag = { x: e.clientX, y: e.clientY, t: performance.now() };
    moved = 0;
    // Média sous le doigt ou la souris : avec la capture du pointeur (ci-dessous), le clic qui
    // suit arrive sur la section et non sur le média, il faut donc le retenir ici
    pressed = e.target.closest('.pg__tile');
    vel.x = vel.y = 0;
    try {
      section.setPointerCapture(e.pointerId);
    } catch {
      // pointeur déjà relâché (doigt levé très vite) : le glissé marche quand même
    }
    section.classList.add('is-dragging');
  };
  const onMove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    const now = performance.now();
    const dt = Math.max(1, now - drag.t);
    aim.x -= dx;
    aim.y -= dy;
    // Vitesse du geste (px par image à 60 i/s), pour l'élan au relâchement
    vel.x = (-dx / dt) * 16;
    vel.y = (-dy / dt) * 16;
    moved += Math.abs(dx) + Math.abs(dy);
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: now });
  };
  const onUp = () => {
    if (!drag) return;
    if (performance.now() - drag.t > 80) vel.x = vel.y = 0; // relâché à l'arrêt : pas d'élan
    drag = null;
    section.classList.remove('is-dragging');
  };
  // Un glissé n'est pas un clic ; un vrai clic sur un média l'ouvre en plein écran
  const onClick = (e) => {
    const tile = pressed || e.target.closest?.('.pg__tile');
    pressed = null;
    if (moved > 6) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (tile) openZoom(tile);
  };
  const onWheel = (e) => {
    if (e.ctrlKey) return;
    e.preventDefault();
    aim.x += e.deltaX + (e.shiftKey ? e.deltaY : 0);
    aim.y += e.shiftKey ? 0 : e.deltaY;
  };
  /* Plein écran : un clic (pas un glissé) sur un média l'agrandit depuis sa place jusqu'au plus
     grand possible dans la fenêtre, entier, sur le fond du site, en version grand format (voir
     data.js : -hd), qui se pose en fondu sur la petite dès qu'elle est prête.
     Flèches (boutons, ← → au clavier, ou glissé horizontal sur le plein écran) : média précédent
     ou suivant, dans l'ordre du motif ; le mur se recentre en douceur derrière sur la place du
     nouveau média, pour qu'il y retourne à la fermeture.
     Un clic n'importe où ou Échap le referme : il retourne à sa place. Le mur est arrêté à
     l'ouverture (son élan coupé) et ne bouge pas tant que le média est ouvert (sauf ce recentrage).
     Toutes les copies du média sur le mur sont cachées pendant ce temps (le motif se répète ; une
     seule est à l'écran, mais un recalage du mur peut la remplacer par sa jumelle). */
  let zoom = null;
  const ZOOM_MS = 650;
  const zoomRect = (it) => {
    // Place pour les flèches sur les côtés (desktop) ou en bas, et « Close » en haut (mobile)
    const padX = isMobile() ? 16 : Math.max(110, Math.round(innerWidth * 0.08));
    const padY = isMobile() ? 76 : Math.round(Math.min(innerWidth, innerHeight) * 0.06);
    const k = Math.min((innerWidth - 2 * padX) / it.w, (innerHeight - 2 * padY) / it.h);
    const w = it.w * k;
    const h = it.h * k;
    return { left: (innerWidth - w) / 2, top: (innerHeight - h) / 2, width: w, height: h };
  };
  // Transformation qui ramène le cadre plein écran (to) sur la place de la tuile (from)
  const flip = (from, to) =>
    `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
  // Copies d'un média sur le mur, et celle qui est la plus proche du centre de l'écran
  const copies = (k) => $$(`.pg__tile[data-k="${k}"]`, world);
  const nearest = (k) => {
    let best = null;
    let bestD = Infinity;
    copies(k).forEach((t) => {
      const r = t.getBoundingClientRect();
      const d = Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2);
      if (d < bestD) [best, bestD] = [t, d];
    });
    return best;
  };
  const hideCopies = (k, hidden) => copies(k).forEach((t) => (t.style.visibility = hidden ? 'hidden' : ''));

  // Cadre plein écran d'un média : petite version tout de suite, grand format en fondu par-dessus
  // (une vidéo reprend où en était la petite)
  const makeBox = (it, tile, to) => {
    const { m } = it;
    const box = document.createElement('div');
    box.className = 'pg-zoom__media';
    Object.assign(box.style, { left: `${to.left}px`, top: `${to.top}px`, width: `${to.width}px`, height: `${to.height}px` });
    box.innerHTML = `<img src="${m.type === 'video' ? m.poster : m.src}" alt="" draggable="false">`;
    if (m.type === 'video') {
      const v = document.createElement('video');
      Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto' });
      v.setAttribute('muted', '');
      v.className = 'pg-zoom__hd';
      const small = tile && $('video', tile);
      if (small?.currentTime) v.addEventListener('loadedmetadata', () => (v.currentTime = small.currentTime), { once: true });
      v.addEventListener('playing', () => v.classList.add('is-on'), { once: true });
      v.src = m.hd;
      box.appendChild(v);
      v.play().catch(() => {});
    } else {
      const im = new Image();
      im.className = 'pg-zoom__hd';
      im.alt = '';
      im.draggable = false;
      im.src = m.hd;
      im.decode().then(() => im.classList.add('is-on'), () => {});
      box.appendChild(im);
    }
    return box;
  };

  const arrow = (d) =>
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const openZoom = (tile) => {
    if (zoom) return;
    closing?.(); // une fermeture encore en cours se termine d'un coup
    // Mur arrêté là où il est (sinon son élan le ferait glisser sous le plein écran)
    vel.x = vel.y = 0;
    aim.x = cam.x;
    aim.y = cam.y;
    const k = Number(tile.dataset.k);
    const it = layout.items[k];
    const from = tile.getBoundingClientRect();
    const to = zoomRect(it);
    const el = document.createElement('div');
    el.className = 'pg-zoom';
    el.innerHTML = `
      <button class="pg-zoom__close mono" type="button">Close</button>
      <button class="pg-zoom__nav pg-zoom__nav--prev" type="button" aria-label="Previous">${arrow('M15 5l-7 7 7 7')}</button>
      <button class="pg-zoom__nav pg-zoom__nav--next" type="button" aria-label="Next">${arrow('M9 5l7 7-7 7')}</button>`;
    const box = makeBox(it, tile, to);
    box.style.transform = flip(from, to);
    el.prepend(box);
    document.body.appendChild(el);
    hideCopies(k, true);
    el.getBoundingClientRect(); // départ posé avant l'animation
    el.classList.add('is-open');
    box.style.transform = '';

    // Flèches ; un glissé horizontal sur le plein écran fait pareil (et ne le ferme pas)
    $('.pg-zoom__nav--prev', el).addEventListener('click', (e) => (e.stopPropagation(), stepZoom(-1)));
    $('.pg-zoom__nav--next', el).addEventListener('click', (e) => (e.stopPropagation(), stepZoom(1)));
    let swipe = null;
    let swiped = false;
    el.addEventListener('pointerdown', (e) => {
      swipe = { x: e.clientX, y: e.clientY };
      swiped = false;
    });
    el.addEventListener('pointerup', (e) => {
      if (!swipe) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        swiped = true;
        stepZoom(dx < 0 ? 1 : -1);
      }
    });
    el.addEventListener('click', () => {
      if (swiped) swiped = false;
      else closeZoom();
    });
    zoom = { el, box, k, to };
  };

  // Média précédent (-1) ou suivant (1) : l'ancien glisse et s'efface, le nouveau arrive de
  // l'autre côté ; le mur se recentre derrière sur la place du nouveau
  const stepZoom = (dir) => {
    if (!zoom) return;
    const { el, box: old, k: oldK } = zoom;
    const n = layout.items.length;
    const k = mod(oldK + dir, n);
    const it = layout.items[k];
    const tile = nearest(k);
    if (tile) {
      const r = tile.getBoundingClientRect();
      aim.x += r.left + r.width / 2 - innerWidth / 2;
      aim.y += r.top + r.height / 2 - innerHeight / 2;
    }
    hideCopies(oldK, false);
    hideCopies(k, true);

    old.style.transform = `translateX(${-dir * 60}px)`;
    old.classList.add('is-leaving');
    setTimeout(() => {
      $('video', old)?.pause();
      old.remove();
    }, 450);

    const to = zoomRect(it);
    const box = makeBox(it, tile, to);
    box.classList.add('is-entering');
    box.style.transform = `translateX(${dir * 60}px)`;
    el.prepend(box);
    box.getBoundingClientRect();
    box.classList.remove('is-entering');
    box.style.transform = '';
    zoom = { ...zoom, box, k, to };
  };

  /* Fermeture : le média rejoint sa place sur le mur en la suivant image par image. On peut
     glisser le mur dès le clic de fermeture : le média va là où sa place se trouve maintenant,
     au lieu de viser l'ancienne puis de sauter à la nouvelle à la fin. */
  let closing = null; // fermeture en cours (pour la finir d'un coup si besoin)
  function closeZoom(instant) {
    if (instant === true) closing?.();
    if (!zoom) return;
    const { el, box, k, to } = zoom;
    zoom = null;
    let raf = 0;
    let timer = 0;
    const done = () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      closing = null;
      hideCopies(k, false);
      $$('video', el).forEach((v) => v.pause());
      el.remove();
    };
    if (instant === true || still) return done();
    closing = done;
    el.classList.remove('is-open');
    $$('.pg-zoom__media.is-leaving', el).forEach((b) => b.remove());
    box.style.transition = 'none';
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / ZOOM_MS);
      const e = 1 - (1 - p) ** 4; // départ vif, arrivée douce
      const tile = nearest(k);
      if (!tile) return done();
      const r = tile.getBoundingClientRect();
      const at = (a, b) => a + (b - a) * e;
      box.style.transform = flip(
        { left: at(to.left, r.left), top: at(to.top, r.top), width: at(to.width, r.width), height: at(to.height, r.height) },
        to,
      );
      if (p < 1) raf = requestAnimationFrame(step);
      else done();
    };
    raf = requestAnimationFrame(step);
    timer = setTimeout(done, ZOOM_MS + 400); // filet si les images s'arrêtent (onglet caché)
  }

  const onKey = (e) => {
    if (zoom) {
      if (e.key === 'Escape') closeZoom();
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepZoom(e.key === 'ArrowLeft' ? -1 : 1);
      }
      return;
    }
    const step = Math.round(innerWidth * 0.2);
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    aim.x += d[0];
    aim.y += d[1];
  };

  let resizeTimer;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      closeZoom(true); // les tuiles sont refaites : le plein écran n'aurait plus où revenir
      // Même endroit du mur, exprimé à la nouvelle échelle
      const old = scale;
      build();
      const f = scale / old;
      cam.x *= f;
      cam.y *= f;
      aim.x = cam.x;
      aim.y = cam.y;
      place();
    }, 150);
  };

  build();
  // Départ : le milieu d'un motif au centre de l'écran
  cam.x = aim.x = BW / 2 - innerWidth / 2;
  cam.y = aim.y = BH / 2 - innerHeight / 2;
  place();
  raf = requestAnimationFrame(loop);

  section.addEventListener('pointerdown', onDown);
  section.addEventListener('pointermove', onMove);
  section.addEventListener('pointerup', onUp);
  section.addEventListener('pointercancel', onUp);
  section.addEventListener('click', onClick, true);
  section.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('keydown', onKey);
  window.addEventListener('resize', onResize);

  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(resizeTimer);
    io?.disconnect();
    tileIO?.disconnect();
    detachAll();
    closeZoom(true);
    if (slides) document.documentElement.classList.remove('is-slides');
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('resize', onResize);
    $$('video', root).forEach((v) => v.pause());
  };
}

/* ──────────────────────────────────────────────────────────────
   ABOUT — textes du site actuel
   ────────────────────────────────────────────────────────────── */

function About(root) {
  root.innerHTML = `
    <article class="about">
      <div class="about__intro">
        <h1 class="about__statement display" data-fx>${lines(about.statement, 26, { typed: false, display: true })}</h1>
        <div class="about__text">${lines(about.text.join(' '), 46)}</div>
      </div>

      <figure class="about__media">
        <video src="medias/arcane.mp4" poster="medias/ARCANE_FIRST.webp" muted loop playsinline autoplay></video>
      </figure>

      <section class="about__block about__clients">
        <h2 class="mono" data-type>Clients</h2>
        <ul>${clients
          .map((c) => `<li><span class="display" data-fx>${esc(c)}</span></li>`)
          .join('')}</ul>
      </section>

      <section class="about__block about__services">
        <h2 class="mono" data-type>Services</h2>
        <ul>${services
          .map(
            (s) => `<li><span class="display" data-fx>${esc(s)}</span></li>`,
          )
          .join('')}</ul>
      </section>

      <address class="about__address">
        ${about.address.map((l) => `<span class="line line--block" data-type>${esc(l)}</span>`).join('')}
      </address>

      <div class="about__footer">${footerLinks()}</div>
    </article>`;
  return () => $$('video', root).forEach((v) => v.pause());
}

/* ──────────────────────────────────────────────────────────────
   CONTACT
   ────────────────────────────────────────────────────────────── */

function Contact(root) {
  const email = ['hello', 'velar-studio.com'].join('@');
  root.innerHTML = `
    <article class="contact">
      <div class="contact__main">
        <p class="contact__lead">${['Tell us about your next film,', 'campaign or experience.', 'We read everything.']
          .map((l) => `<span class="line" data-type>${esc(l)}</span>`)
          .join(' ')}</p>
        <a class="contact__email display" href="mailto:${email}" data-fx>${email.replace(/@(.*)/, '@<wbr><span class="nowrap">$1</span>')}</a>
        <button class="contact__copy mono" type="button" data-type>Copy address</button>
      </div>

      <address class="contact__address">
        ${about.address.map((l) => `<span class="line line--block" data-type>${esc(l)}</span>`).join('')}
      </address>

      <div class="contact__social">
        <span class="mono muted" data-type>Instagram</span>
        <a href="${about.instagram.url}" target="_blank" rel="noopener noreferrer" data-type>${esc(about.instagram.label)}</a>
      </div>

      <div class="contact__footer">${footerLinks()}</div>
    </article>`;

  const copy = $('.contact__copy', root);
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(email);
      copy.textContent = 'Copied';
    } catch {
      copy.textContent = email;
    }
    setTimeout(() => (copy.textContent = 'Copy address'), 1800);
  });
}

/* ──────────────────────────────────────────────────────────────
   LEGAL + PRIVACY
   ────────────────────────────────────────────────────────────── */

function Legal(root, anchor) {
  root.innerHTML = legalHTML;
  if (anchor) requestAnimationFrame(() => $('#' + anchor, root)?.scrollIntoView());
}

/* ──────────────────────────────────────────────────────────────
   Routeur (hash)
   ────────────────────────────────────────────────────────────── */

const view = $('#view');
let cleanup = null;
let currentRoute = { name: null };
let first = true;

function parse() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  // Ancien lien de page projet (#/work/<slug>) : la home s'ouvre sur ce projet
  if (parts[0] === 'work' && parts[1]) {
    const k = projects.findIndex((x) => x.slug === parts[1]);
    if (k >= 0) state.workIndex = k;
    history.replaceState(null, '', '#/');
    return { name: 'work', key: 'work' };
  }
  if (parts[0] === 'playground') return { name: 'playground', key: 'playground' };
  if (parts[0] === 'about') return { name: 'about', key: 'about' };
  if (parts[0] === 'contact') return { name: 'contact', key: 'contact' };
  if (parts[0] === 'legal') return { name: 'legal', anchor: null, key: 'legal' };
  if (parts[0] === 'privacy') return { name: 'legal', anchor: 'privacy-policy', key: 'legal' };
  return { name: 'work', key: 'work' };
}

/* ──────────────────────────────────────────────────────────────
   Défilement doux (Lenis) des pages qui défilent : About, Contact, Legal.
   Pas sur la home, qui gère elle-même la molette (un geste = un projet).
   Molette et trackpad seulement : au doigt, le défilement reste natif.
   ────────────────────────────────────────────────────────────── */

let smooth = null;
function smoothScroll() {
  if (reducedMotion() || !view.firstElementChild) return null;
  smooth = new Lenis({ wrapper: view, content: view.firstElementChild, lerp: 0.09, wheelMultiplier: 0.9 });
  let raf = requestAnimationFrame(function loop(t) {
    smooth?.raf(t);
    raf = requestAnimationFrame(loop);
  });
  const lenis = smooth;
  return () => {
    cancelAnimationFrame(raf);
    lenis.destroy();
    if (smooth === lenis) smooth = null;
  };
}

/* ──────────────────────────────────────────────────────────────
   Transitions entre pages (Work, About, Contact, Legal) : rideau à taches
   (« réduire les animations » : simple fondu)
   ────────────────────────────────────────────────────────────── */

let transitioning = false;
let pendingRender = false;
const EASE_IO = 'cubic-bezier(.7,0,.2,1)';
const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';

async function render(route, { force = false } = {}) {
  // Legal ↔ Privacy : même page, on fait juste défiler
  if (!force && route.key === currentRoute.key) {
    if (route.name === 'legal') {
      const target = route.anchor ? $('#' + route.anchor) : 0;
      if (smooth) smooth.scrollTo(target ?? 0, { duration: 1.2 });
      else if (target) target.scrollIntoView({ behavior: 'smooth' });
      else view.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return;
  }
  // Une navigation pendant une transition est rejouée à la fin
  if (transitioning) {
    pendingRender = true;
    return;
  }
  currentRoute = route;
  transitioning = !first;

  $$('[data-nav]').forEach((a) => a.classList.toggle('is-active', a.dataset.nav === route.name));

  const kind = first ? 'first' : 'fade';
  // Sous le rideau, la nouvelle page attend qu'il s'ouvre pour former ses titres et écrire ses textes.
  // Pendant l'intro, elle commence un peu avant l'ouverture : la vidéo est déjà là derrière les
  // lettres du logo quand elles deviennent transparentes
  state.enterDelay =
    kind === 'fade' && fullMotion() ? CURTAIN_IN : kind === 'first' && introPlaying ? INTRO_OPEN - INTRO_PREFORM : 0;

  // L'ancienne page passe dans un calque fantôme pendant que la nouvelle arrive
  let ghost = null;
  if (!first) {
    const scrollTop = view.scrollTop;
    ghost = document.createElement('div');
    ghost.className = 'ghost';
    ghost.append(...view.childNodes);
    view.after(ghost);
    ghost.scrollTop = scrollTop;
  }
  first = false;

  cleanup?.();
  cleanup = null;
  view.scrollTop = 0;

  let pageCleanup;
  if (route.name === 'playground') {
    pageCleanup = Playground(view);
    document.title = 'Playground — VELAR';
  } else if (route.name === 'about') {
    pageCleanup = About(view);
    document.title = 'About — VELAR';
  } else if (route.name === 'contact') {
    pageCleanup = Contact(view);
    document.title = 'Contact — VELAR';
  } else if (route.name === 'legal') {
    pageCleanup = Legal(view, route.anchor);
    document.title = 'Legal — VELAR';
  } else {
    pageCleanup = Work(view);
    document.title = 'VELAR — Creative Studio Paris | CGI, Art Direction, Motion Design';
  }

  const revealCleanup = reveal(view, null, state.enterDelay);
  // (la home et le playground gèrent eux-mêmes la molette)
  const smoothCleanup = route.name === 'work' || route.name === 'playground' ? null : smoothScroll();
  cleanup = () => {
    smoothCleanup?.();
    revealCleanup();
    pageCleanup?.();
  };

  // Filet de sécurité : un onglet en arrière-plan gèle les animations, on ne reste jamais bloqué
  await Promise.race([playTransition(kind, ghost), wait(2600)]);
  state.enterDelay = 0;
  view.style.opacity = '';
  $$('.curtain').forEach((el) => el.remove());
  ghost?.remove();
  transitioning = false;
  if (pendingRender) {
    pendingRender = false;
    render(parse());
  }
}

// Fait fondre les titres de l'ancienne page (via leur propre filtre de seuil) pendant qu'elle s'efface
function meltTitles(root, duration = 420) {
  const blurs = $$('.fx', root)
    .map((el) => el.style.getPropertyValue('--th').match(/#([\w-]+)/)?.[1])
    .map((id) => id && document.getElementById(id)?.querySelector('feGaussianBlur'))
    .filter(Boolean);
  if (!blurs.length) return Promise.resolve();
  const start = performance.now();
  return new Promise((resolve) => {
    const tick = (now) => {
      const k = Math.min(1, (now - start) / duration);
      const v = 1 + 35 * k * k;
      blurs.forEach((b) => b.setAttribute('stdDeviation', v.toFixed(2)));
      if (k < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
}

async function playTransition(kind, ghost) {
  // Une transition interrompue ne laisse pas d'animation en suspens sur la page
  view.getAnimations().forEach((a) => a.cancel());
  const done = (a) => a.finished.catch(() => {});

  if (kind === 'first') {
    await done(view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, easing: EASE_OUT }));
  } else if (!fullMotion()) {
    // « Réduire les animations » : simple fondu
    await Promise.all([
      done(ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' })),
      done(view.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 })),
    ]);
  } else {
    // Rideau : les titres de l'ancienne page fondent, des taches couleur de fond la recouvrent,
    // puis s'ouvrent sur la nouvelle (dont les titres se forment à ce moment-là)
    await Promise.all([meltTitles(ghost, 480), curtain(ghost)]);
  }
}

// Rideau de transition entre pages (Work, About, Contact, Legal) : même effet de taches que
// les titres et les vidéos, en couleur de fond. Le header reste au-dessus.
const CURTAIN_IN = 260;
const CURTAIN_OUT = 420;
const CURTAIN_SOFT = 0.07; // flou du bord des taches du rideau
// Dessin « couleur de fond » pour morph() : le rideau et l'intro sont faits de cette matière
const solidBg = (ctx, rect, s) => {
  ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#000';
  ctx.fillRect(0, 0, rect.width * s, rect.height * s);
};

async function curtain(ghost) {
  const el = document.createElement('div');
  el.className = 'curtain';
  document.body.appendChild(el);
  const solid = solidBg;
  // La nouvelle page reste invisible tant que l'ancienne n'est pas couverte
  view.style.opacity = '0';
  await morph(el, { to: solid, duration: CURTAIN_IN, lumMix: 0, soft: CURTAIN_SOFT });
  el.style.background = 'var(--bg)';
  if (ghost) ghost.style.visibility = 'hidden';
  view.style.opacity = '';
  const open = morph(el, { from: solid, duration: CURTAIN_OUT, lumMix: 0, soft: CURTAIN_SOFT });
  el.style.background = '';
  await open;
  el.remove();
}

/* ──────────────────────────────────────────────────────────────
   Intro — une seule fois par visite, quand on arrive directement sur la home.
   Le grand logo se forme par taches au centre (comme les titres). Puis tout l'écran d'intro,
   fond et logo compris, se défait en taches aux bords flous (même effet que le rideau entre
   les pages et la formation des vidéos) et laisse apparaître la home, dont le titre et la
   vidéo se forment à ce moment-là. Le logo ne se déplace pas ; celui du header est déjà là.
   La décision est prise dans index.html (classe is-intro posée avant le premier rendu,
   pour qu'on ne voie jamais la page avant l'intro).
   ────────────────────────────────────────────────────────────── */
const INTRO_OPEN = 1550; // ouverture (ms après l'arrivée)
const INTRO_OPEN_DURATION = 650; // durée de l'ouverture en taches
const INTRO_PREFORM = 650; // la home commence à se former ce temps avant l'ouverture
const introPlaying = document.documentElement.classList.contains('is-intro');

function playIntro() {
  const light = document.documentElement.dataset.theme === 'light';
  const el = document.createElement('div');
  el.className = 'intro';
  el.innerHTML = `<img class="intro__logo" src="/logo-${light ? 'black' : 'white'}.png" alt="" draggable="false">`;
  document.body.appendChild(el);
  // Le voile posé par index.html peut partir : l'intro couvre maintenant la page
  document.documentElement.classList.remove('is-intro-cover');

  const logo = $('.intro__logo', el);
  const th = createThreshold().apply(logo).hide();
  const begin = () => th.form(60, 0.93);
  if (logo.complete) begin();
  else logo.addEventListener('load', begin, { once: true });

  const end = () => {
    document.documentElement.classList.remove('is-intro');
    el.remove();
    th.destroy();
  };

  setTimeout(async () => {
    // Image de départ du morphing : le fond et le logo, exactement comme à l'écran
    const r = logo.getBoundingClientRect();
    const from = (ctx, rect, sc) => {
      solidBg(ctx, rect, sc);
      if (logo.naturalWidth && r.width) {
        ctx.drawImage(logo, (r.left - rect.left) * sc, (r.top - rect.top) * sc, r.width * sc, r.height * sc);
      }
    };
    // Le rideau passe sous le header (dont le logo apparaît), comme entre les pages
    el.style.zIndex = '40';
    document.documentElement.classList.remove('is-intro');
    // Le premier état du morphing est dessiné tout de suite : on peut retirer le fond et le
    // logo dans la même image, sans blink
    const open = morph(el, { from, duration: INTRO_OPEN_DURATION, lumMix: 0, soft: CURTAIN_SOFT });
    el.style.background = 'transparent';
    logo.style.visibility = 'hidden';
    await Promise.race([open, wait(INTRO_OPEN_DURATION + 1500)]);
    end();
  }, INTRO_OPEN);
}

initTheme();
initMenu();
initNoiseBackground();
initCursor();
window.addEventListener('hashchange', () => render(parse()));

// Passer le seuil mobile/desktop reconstruit la page courante
window.matchMedia('(max-width: 899px)').addEventListener('change', () => render(currentRoute, { force: true }));

// La navigation s'écrit au premier chargement
$$('.site-nav a').forEach((a, k) => {
  blankText(a);
  typeText(a, null, { delay: 300 + k * 110 + (introPlaying ? INTRO_OPEN : 0) });
});

if (introPlaying) playIntro();
render(parse());
