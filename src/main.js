import '@fontsource-variable/anybody/wdth.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './style.css';
import * as S from './shapes.js';
import { createWorld } from './world.js';
import { setupInteractions } from './interact.js';
import { loadGitHub } from './github.js';

// Fill in to show the LeetCode link in the contact section.
const LINKS = { leetcode: '' };

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const small = Math.min(innerWidth, innerHeight) < 700;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

if (LINKS.leetcode) {
  const li = $('[data-leetcode]');
  li.hidden = false;
  li.querySelector('a').href = LINKS.leetcode;
}

// ---------- boot log ----------
const log = $('.boot-log');
const bar = $('.boot-bar');
const pct = $('.boot-pct');
let shown = 0;
const setPct = (p) => {
  bar.style.setProperty('--p', `${p}%`);
  const from = shown;
  const t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / 300);
    shown = Math.round(from + (p - from) * k);
    pct.textContent = String(shown).padStart(3, '0');
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
const logLine = (text) => {
  const li = document.createElement('li');
  li.textContent = text;
  log.append(li);
  return () => li.classList.add('ok');
};
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));

// ---------- headings: decode effect ----------
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&/<>=+';
function scramble(el) {
  const text = el.dataset.text;
  if (reduced) { el.textContent = text; return; }
  const dur = 520 + text.length * 45;
  const t0 = performance.now();
  el.style.height = `${el.offsetHeight}px`;
  el.style.overflow = 'hidden';
  const tick = (now) => {
    const k = (now - t0) / dur;
    if (k >= 1) { el.textContent = text; el.style.height = ''; el.style.overflow = ''; return; }
    let out = '';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === ' ' || k >= 0.25 + (i / text.length) * 0.7) out += ch;
      else out += `<span class="sc">${GLYPHS[(Math.random() * GLYPHS.length) | 0]}</span>`;
    }
    el.innerHTML = out;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
$$('[data-scramble]').forEach((el) => {
  el.dataset.text = el.textContent;
  el.setAttribute('aria-label', el.textContent);
});
const h1 = $('.hero-title');
h1.setAttribute('aria-label', 'Ayan Baksi');
$$('.line', h1).forEach((l) => l.setAttribute('aria-hidden', 'true'));

// ---------- section tracking ----------
const sections = $$('[data-shape]');
const SHAPE_ORDER = sections.map((s) => s.dataset.shape);
const navLinks = $$('.bar nav a');
const hudIdx = $('.hud-idx');
const hudName = $('.hud-name');
const hudLine = $('.hud-line');
const hudShape = $('[data-shape-name]');
let world = null;
let ranges = [];
// A normal section owns one point (its middle). A pinned section owns a stretch of scroll
// from the moment its top reaches the middle of the screen until its bottom does.
// A section much taller than the screen is read from its top, not its middle.
const isTall = (s) => s.offsetHeight > innerHeight * 1.3;
const measure = () => {
  ranges = sections.map((s) => {
    const mid = s.offsetTop + s.offsetHeight / 2;
    if (!('pin' in s.dataset) && !isTall(s)) return [mid, mid];
    return [s.offsetTop + innerHeight / 2, s.offsetTop + s.offsetHeight - innerHeight / 2];
  });
};
const JI = SHAPE_ORDER.indexOf('journey');
const journeySec = sections[JI];
const stops = journeySec ? $$('.stop', journeySec) : [];
const stopFill = journeySec && $('.stop-fill', journeySec);
const STOPS = stops.length || 7;
let activeStop = -1;
const track = journeySec && $('.stop-track', journeySec);
const dots = track ? stops.map((_, k) => {
  const d = document.createElement('b');
  d.style.left = `${(k / (STOPS - 1)) * 100}%`;
  track.append(d);
  return d;
}) : [];
const stopCount = track ? Object.assign(document.createElement('span'), { className: 'stop-count' }) : null;
stopCount && track.append(stopCount);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
let current = -1;

function layoutFor(i) {
  const shape = SHAPE_ORDER[i];
  const portrait = innerWidth < 860;
  if (portrait) {
    if (shape === 'journey') return { x: 0, y: 1.55, s: 0.6 };
    if (shape === 'text') return { x: 0, y: 3.1, s: 0.5 };
    if (shape === 'core') return { x: 0, y: 2.3, s: 0.85 };
    return { x: 0, y: 0.4, s: 0.9 };
  }
  if (shape === 'journey') return { x: 2.7, y: 0, s: 0.92 };
  if (shape === 'text') return { x: 0, y: 2.05, s: 0.78 };
  if (shape === 'core') return { x: 2.9, y: 0.05, s: 1 };
  return { x: 2.55, y: 0, s: 1 };
}

function onScroll() {
  const c = scrollY + innerHeight / 2;
  const L = ranges.length;
  let p;
  if (c <= ranges[0][1]) p = 0;
  else if (c >= ranges[L - 1][0]) p = L - 1;
  else {
    let i = 0;
    while (i < L - 1 && c >= ranges[i + 1][0]) i++;
    if (c <= ranges[i][1]) p = i;
    else p = i + smooth(0.28, 0.72, (c - ranges[i][1]) / (ranges[i + 1][0] - ranges[i][1]));
  }
  const near = Math.round(p);
  world && world.setProgress(p);
  if (JI >= 0) {
    const [a, b] = ranges[JI];
    const ju = Math.min(1, Math.max(0, (c - a) / Math.max(1, b - a)));
    const f = ju * (STOPS - 1);
    const k = Math.min(STOPS - 2, Math.floor(f));
    // The traveller lingers at each stop and moves between them.
    const u = (k + smooth(0.3, 0.75, f - k)) / (STOPS - 1);
    const stop = Math.round(f);
    const on = Math.max(0, 1 - Math.abs(p - JI) * 1.6);
    world && world.setJourney(on, u, stop);
    if (stop !== activeStop) {
      activeStop = stop;
      stops.forEach((el, n) => el.classList.toggle('is-active', n === stop));
      dots.forEach((d, n) => { d.classList.toggle('is-on', n === stop); d.classList.toggle('is-past', n < stop); });
      if (stopCount) stopCount.textContent = `${String(stop + 1).padStart(2, '0')} / ${String(STOPS).padStart(2, '0')}`;
      journeySec.style.setProperty('--stop', stop);
    }
    stopFill && stopFill.style.setProperty('--p', u.toFixed(4));
  }
  if (near !== current) {
    current = near;
    const sec = sections[near];
    hudIdx.textContent = String(near).padStart(2, '0');
    hudName.textContent = sec.dataset.label;
    hudShape.textContent = sec.dataset.shape.toUpperCase();
    navLinks.forEach((a) => a.classList.toggle('is-on', a.getAttribute('href') === `#${sec.id}`));
    railLinks.forEach((a, k) => a.classList.toggle('is-on', k === near));
    world && world.setLayout(layoutFor(near));
  }
  const doc = document.documentElement.scrollHeight - innerHeight;
  hudLine.style.setProperty('--p', doc > 0 ? (scrollY / doc).toFixed(3) : 0);
}

// ---------- rail ----------
const rail = $('.rail');
const railLinks = sections.map((sec, i) => {
  const id = sec.id || 'top';
  const a = document.createElement('a');
  a.href = `#${id}`;
  a.innerHTML = `<span>${String(i).padStart(2, '0')} ${sec.dataset.label}</span><i></i>`;
  rail.append(a);
  return a;
});
function scrollToId(id) {
  const el = id === 'top' ? document.body : document.getElementById(id);
  if (!el) return;
  const sec = el.closest('[data-shape]') || el;
  const y = id === 'top' ? 0 : 'pin' in sec.dataset || isTall(sec) ? sec.offsetTop : sec.offsetTop + sec.offsetHeight / 2 - innerHeight / 2;
  scrollTo({ top: Math.max(0, y), behavior: reduced ? 'auto' : 'smooth' });
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href').slice(1);
  if (!id) return;
  e.preventDefault();
  scrollToId(id);
  history.replaceState(null, '', `#${id}`);
}));

// ---------- reveal ----------
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (!e.isIntersecting) return;
    e.target.classList.add('is-in');
    $$('h2[data-scramble]', e.target).forEach(scramble);
    io.unobserve(e.target);
  });
}, { threshold: 0, rootMargin: '0px 0px -22% 0px' });

// ---------- clock ----------
const clock = $('[data-clock]');
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit' });
const tickClock = () => { clock.textContent = fmt.format(new Date()); };
tickClock();
setInterval(tickClock, 1000);

// ---------- pointer HUD, cursor, magnetic buttons ----------
const cx = $('[data-x]'), cy = $('[data-y]');
const sign = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(3);
addEventListener('pointermove', (e) => {
  cx.textContent = sign((e.clientX / innerWidth) * 2 - 1);
  cy.textContent = sign(-((e.clientY / innerHeight) * 2 - 1));
}, { passive: true });

if (finePointer && !reduced) {
  root.classList.add('has-cursor');
  const cur = $('.cursor');
  const dot = $('.cursor-dot'), ring = $('.cursor-ring');
  let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  const loop = () => {
    rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18;
    dot.style.transform = `translate(${mx}px, ${my}px)`;
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
    requestAnimationFrame(loop);
  };
  loop();
  document.addEventListener('pointerover', (e) => cur.classList.toggle('is-hover', !!e.target.closest('a, button, .card')));
  $$('.magnetic').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${(e.clientX - r.left - r.width / 2) * 0.25}px`);
      el.style.setProperty('--my', `${(e.clientY - r.top - r.height / 2) * 0.35}px`);
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--mx', '0px'); el.style.setProperty('--my', '0px'); });
  });
}

// ---------- boot sequence ----------
async function boot() {
  let done = logLine('Loading type');
  setPct(8);
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('800 100px "Anybody Variable"'),
        document.fonts.load('400 16px "IBM Plex Mono"'),
        document.fonts.load('400 16px "IBM Plex Sans"'),
      ]),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch (e) { /* fall back to system fonts */ }
  done();
  setPct(30);
  await nextFrame();

  const canvas = $('#world');
  const N = small ? 15000 : 40000;
  done = logLine(`Generating ${N.toLocaleString('en-US')} particles`);
  await nextFrame();
  const gens = {
    core: () => S.core(N), planet: () => S.planet(N), helix: () => S.helix(N), terrain: () => S.terrain(N),
    journey: () => S.journey(N), network: () => S.network(N),
    lattice: () => S.lattice(N), waveform: () => S.waveform(N), text: () => S.text(N, 'HELLO', '"Anybody Variable", sans-serif'),
  };
  const shapes = [S.scatter(N)];
  for (const name of SHAPE_ORDER) {
    shapes.push(gens[name]());
    setPct(30 + Math.round((shapes.length / (SHAPE_ORDER.length + 1)) * 40));
    await nextFrame();
  }
  done();

  done = logLine('Compiling shaders');
  await nextFrame();
  try {
    world = createWorld(canvas, { shapes, reducedMotion: reduced });
  } catch (e) {
    world = null;
  }
  if (!world) root.classList.add('no-webgl');
  done();
  setPct(92);

  logLine('Signal locked')();
  setPct(100);
  measure();
  onScroll();
  await new Promise((r) => setTimeout(r, reduced ? 50 : 450));
  root.classList.add('is-ready');
  world && world.start();
  const ui = setupInteractions({ world, N, small, reduced, scrollToId });
  loadGitHub({ bind: ui && ui.bind, onLayout: () => { measure(); onScroll(); } });
  $$('.hero [data-scramble]').forEach((el, k) => setTimeout(() => scramble(el), 250 + k * 180));
  sections.forEach((s) => io.observe(s));
}

addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', () => { measure(); current = -1; onScroll(); });
addEventListener('load', () => { measure(); onScroll(); });
boot();
