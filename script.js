import * as hairline from './assets/vendor/hairline/index.js';
import { buildFrames, createHero } from './hero3d.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

/* sideways scrolling: page scrolls down, track slides left */
const scroller = $('#scroller'), track = $('#track'), panels = $$('.panel');
let sideways = false, current = 0, maxX = 0;
function layout() {
  sideways = innerWidth >= 900 && innerHeight >= 560 && !still;
  root.classList.toggle('sideways', sideways);
  if (sideways) {
    maxX = Math.max(0, track.scrollWidth - root.clientWidth);
    scroller.style.height = maxX + innerHeight + 'px';
    current = scrollY;
  } else {
    scroller.style.height = '';
    track.style.transform = '';
  }
}
const positionOf = (el) => sideways ? Math.min(el.offsetLeft, maxX) : el.getBoundingClientRect().top + scrollY;
const go = (id) => scrollTo({ top: positionOf(document.getElementById(id)), behavior: still ? 'auto' : 'smooth' });
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.hash.slice(1);
  if (!document.getElementById(id)) return;
  e.preventDefault();
  history.replaceState(null, '', a.hash);
  go(id);
}));
addEventListener('wheel', (e) => {
  if (sideways && Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); scrollBy(0, e.deltaX); }
}, { passive: false });
track.addEventListener('focusin', (e) => {
  if (!sideways || !e.target.matches(':focus-visible')) return;
  const r = e.target.getBoundingClientRect();
  if (r.left < 0 || r.right > innerWidth) scrollTo({ top: Math.min(maxX, current + r.left - innerWidth * 0.3) });
});

const links = $$('.pills a'), pill = $('.pill');
const sectionFor = { marks: 'work' };
let active = '';
function setActive(panel) {
  if (panel.id === active) return;
  active = panel.id;
  revealPanel(panel);
  const link = links.find((l) => l.dataset.go === (sectionFor[active] || active));
  links.forEach((l) => l.toggleAttribute('aria-current', l === link));
  pill.style.setProperty('--pw', link.offsetWidth + 'px');
  pill.style.setProperty('--pl', link.offsetLeft + 'px');
  const bar = link.parentElement;
  bar.scrollTo({ left: link.offsetLeft - bar.clientWidth / 2 + link.offsetWidth / 2, behavior: 'smooth' });
  $('#buddy').classList.toggle('show', active !== 'home');
  rest();
}
let lastT = 0;
function tick(now = 0) {
  requestAnimationFrame(tick);
  const dt = Math.min(50, now - lastT || 16.7);
  lastT = now;
  if (sideways) {
    current += (scrollY - current) * (1 - Math.pow(0.94, dt / 16.67)); // catches up with the scroll over about a second
    if (Math.abs(scrollY - current) < 0.3) current = scrollY;
    track.style.transform = `translate3d(${-current}px,0,0)`;
    document.body.style.setProperty('--gx', -current * 0.3 + 'px');
  }
  const total = root.scrollHeight - innerHeight;
  root.style.setProperty('--p', total > 0 ? scrollY / total : 0);
  $('.explore').classList.toggle('gone', scrollY > total - 40);
  const mid = sideways ? current + innerWidth / 2 : scrollY + innerHeight / 2;
  let found = panels[0];
  for (const p of panels) if ((sideways ? p.offsetLeft : p.offsetTop) <= mid) found = p;
  if (total > 0 && scrollY > total - 8) found = panels.at(-1);
  setActive(found);
}

/* character */
const greeting = fine ? 'Move your mouse around.' : 'Tap me, or tap a brief.';
if (!fine) $('.hint').textContent = 'tap the briefs, or poke my face';
const stage = $('#stage'), bubble = $('#bubble'), buddy = $('#buddy');
let hero = null, frames = null, mood = 'happy', hold = 0;
function emote(name, say) {
  mood = name;
  hero?.emote(name);
  if (frames) {
    const g = buddy.getContext('2d');
    g.clearRect(0, 0, 260, 260);
    g.drawImage(frames[name], 331, 0, 440, 440, 0, 8, 260, 260);
  }
  if (say && bubble.textContent !== say) {
    bubble.textContent = say;
    bubble.classList.remove('pop');
    void bubble.offsetWidth;
    bubble.classList.add('pop');
  }
}
function rest() {
  if (performance.now() < hold) return;
  const panel = document.getElementById(active) || panels[0];
  emote(panel.dataset.mood, active === 'home' ? greeting : null);
}
$$('[data-emo]').forEach((el) => {
  const on = () => { hold = 0; emote(el.dataset.emo, el.dataset.say); };
  el.addEventListener('pointerenter', on);
  el.addEventListener('focus', on);
  el.addEventListener('pointerleave', rest);
  el.addEventListener('blur', rest);
});
$$('.zone').forEach((z) => z.addEventListener('click', () => emote(z.dataset.emo, z.dataset.say)));

// areas on the character: hair, face, jacket
let area = '';
$('#me').addEventListener('pointermove', (e) => {
  if (performance.now() < hold) return;
  const r = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  const next = Math.abs(x - .5) < .17 && y < .14 ? 'hair' : Math.abs(x - .5) < .16 && y < .46 ? 'face' : y > .5 ? 'body' : '';
  if (next === area) return;
  area = next;
  if (next === 'hair') emote('surprise', 'Careful, I styled that.');
  else if (next === 'face') emote('laugh', 'Hey, that tickles!');
  else if (next === 'body') emote('happy', 'Like the jacket?');
  else rest();
});
$('#me').addEventListener('pointerleave', () => { area = ''; rest(); });
$('#me').addEventListener('click', () => {
  hold = performance.now() + 1400;
  emote('angry', 'Did you just poke me?');
  setTimeout(rest, 1450);
});
root.addEventListener('pointerleave', () => { emote('sad', 'Leaving already?'); hero?.look(0, 0.5); });
root.addEventListener('pointerenter', rest);
root.addEventListener('mouseout', (e) => { if (!e.relatedTarget) ring.classList.remove('on'); });

/* mouse effects */
const ring = $('#ring'), trail = $('#trail'), pen = trail.getContext('2d');
let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, points = [], lastD = 0;
function sizeTrail() { trail.width = innerWidth; trail.height = innerHeight; }
addEventListener('pointermove', (e) => {
  mx = e.clientX; my = e.clientY;
  const r = stage.getBoundingClientRect();
  hero?.look((mx - (r.left + r.width / 2)) / (innerWidth * .45), (my - (r.top + r.height * .25)) / (innerHeight * .55));
  root.style.setProperty('--mx', mx + 'px');
  root.style.setProperty('--my', my + 'px');
  stage.style.setProperty('--hx', (mx / innerWidth - .5) * -40 + 'px');
  stage.style.setProperty('--hy', (my / innerHeight - .5) * -30 + 'px');
  buddy.style.setProperty('--br', (mx / innerWidth - .5) * 24 + 'deg');
  if (fine && !still) {
    ring.classList.add('on');
    root.classList.add('has-cursor');
    ring.classList.toggle('hot', !!e.target.closest?.('a,button,input,.sticker,.tilt,#me,.fig'));
    points.push({ x: mx, y: my, t: performance.now() });
  }
});
function draw(now) {
  requestAnimationFrame(draw);
  const dtd = Math.min(50, now - lastD || 16.7);
  lastD = now;
  const kd = 1 - Math.pow(0.7, dtd / 16.67); // covers 30% of the distance per frame at 60 fps
  rx += (mx - rx) * kd; ry += (my - ry) * kd;
  ring.style.translate = `${rx}px ${ry}px`; // the translate property, so the hover scale does not move the ring
  pen.clearRect(0, 0, trail.width, trail.height);
  points = points.filter((p) => now - p.t < 420);
  pen.lineCap = 'round';
  pen.strokeStyle = getComputedStyle(root).getPropertyValue('--accent');
  for (let i = 1; i < points.length; i++) {
    const life = Math.max(0, 1 - (now - points[i].t) / 420);
    pen.globalAlpha = life * .45;
    pen.lineWidth = Math.max(.5, life * 3);
    pen.beginPath();
    pen.moveTo(points[i - 1].x, points[i - 1].y);
    pen.lineTo(points[i].x, points[i].y);
    pen.stroke();
  }
}
if (fine && !still) {
  $$('.magnetic').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.setProperty('--tx', (e.clientX - r.left - r.width / 2) * .22 + 'px');
      b.style.setProperty('--ty', (e.clientY - r.top - r.height / 2) * .35 + 'px');
    });
    b.addEventListener('pointerleave', () => { b.style.removeProperty('--tx'); b.style.removeProperty('--ty'); });
  });
  $$('.tilt').forEach((c) => {
    c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      c.style.setProperty('--ry', (x - .5) * 16 + 'deg');
      c.style.setProperty('--rx', (.5 - y) * 14 + 'deg');
      c.style.setProperty('--px', x * 100 + '%');
      c.style.setProperty('--py', y * 100 + '%');
      c.style.setProperty('--glare', 1);
    });
    c.addEventListener('pointerleave', () => ['--rx', '--ry', '--glare'].forEach((p) => c.style.removeProperty(p)));
  });
}

/* stickers: drag and throw */
const board = $('#board');
let layer = 1;
$$('.sticker').forEach((el) => {
  let x = 0, y = 0, vx = 0, vy = 0, start = null, raf = 0, bounds;
  const place = () => { el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px'); };
  const clamp = () => {
    const nx = Math.min(bounds.maxX, Math.max(bounds.minX, x)), ny = Math.min(bounds.maxY, Math.max(bounds.minY, y));
    if (nx !== x) vx *= -.6;
    if (ny !== y) vy *= -.6;
    x = nx; y = ny;
  };
  el.addEventListener('dragstart', (e) => e.preventDefault());
  el.addEventListener('pointerdown', (e) => {
    cancelAnimationFrame(raf);
    const b = board.getBoundingClientRect(), r = el.getBoundingClientRect();
    bounds = { minX: x + b.left - r.left, maxX: x + b.right - r.right, minY: y + b.top - r.top, maxY: y + b.bottom - r.bottom };
    start = { px: e.clientX, py: e.clientY, x, y };
    vx = vy = 0;
    el.style.zIndex = ++layer;
    el.setPointerCapture(e.pointerId);
    emote('surprise');
  });
  el.addEventListener('pointermove', (e) => {
    if (!start) return;
    const ox = x, oy = y;
    x = start.x + e.clientX - start.px;
    y = start.y + e.clientY - start.py;
    vx = x - ox; vy = y - oy;
    clamp(); place();
  });
  const end = () => {
    if (!start) return;
    start = null;
    emote('laugh');
    const glide = () => {
      x += vx; y += vy; vx *= .93; vy *= .93;
      clamp(); place();
      if (Math.abs(vx) + Math.abs(vy) > .3) raf = requestAnimationFrame(glide);
    };
    if (!still) glide();
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
});

/* sketch slider, theme, copy */
const slider = $('#slider');
const setPos = () => $('#sk').style.setProperty('--pos', slider.value + '%');
slider.addEventListener('input', setPos);
$('#theme').addEventListener('click', (e) => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  root.classList.toggle('dark', dark);
  e.currentTarget.textContent = dark ? 'dark mode' : 'light mode';
  e.currentTarget.setAttribute('aria-pressed', dark);
});
$('#copy').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  try { await navigator.clipboard.writeText('leo.ash281@gmail.com'); button.textContent = 'copied'; }
  catch { button.textContent = 'select the email above'; }
});

/* Hairline figures */
$$('[data-fig]').forEach((el) => { hairline[el.dataset.fig](el, { intensity: .85, play: !still }); });

/* start */
addEventListener('resize', () => { layout(); sizeTrail(); active = ''; });
setPos(); sizeTrail(); layout(); requestAnimationFrame(tick);
if (!still) requestAnimationFrame(draw);
document.fonts?.ready.then(() => { layout(); active = ''; });
addEventListener('load', () => {
  layout();
  const target = document.getElementById(location.hash.slice(1));
  // wait a moment so the browser's own jump to the anchor does not undo ours
  if (target) setTimeout(() => { current = positionOf(target); scrollTo({ top: current, behavior: 'instant' }); }, 120);
});
/* letters and reveals: everything rises out of a blur, headlines letter by letter */
const EASE = 'cubic-bezier(.25,.46,.45,.94)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function rise(el, { delay = 0, dur = 450, y = 20, pct = null, blur = 8, prop = 'transform' } = {}) {
  if (!el) return;
  const off = pct != null ? pct + '%' : y + 'px';
  const from = prop === 'translate' ? `0 ${off}` : `translateY(${off})`;
  const to = prop === 'translate' ? '0 0' : 'translateY(0)';
  el.animate([{ opacity: 0, [prop]: from, filter: `blur(${blur}px)` }, { opacity: 1, [prop]: to, filter: 'blur(0px)' }], { duration: dur, delay, easing: EASE, fill: 'backwards' });
}
function split(line) {
  const text = line.textContent;
  line.dataset.t = line.dataset.t || text;
  line.textContent = '';
  line._chars = [...text].map((c) => { const s = document.createElement('span'); s.className = 'ch'; s.setAttribute('aria-hidden', 'true'); s.textContent = c; line.append(s); return s; });
  line.classList.add('pend');
}
function revealLine(line, delay = 0) {
  line.classList.remove('pend');
  line._chars.forEach((c, i) => rise(c, { delay: delay + i * 20, dur: 400, pct: 35, blur: 12 }));
}
const itemSel = '.glow, .title p, .title .btn, .about-copy > p, .stats > div, .what article > p, .what article > .fig, .card, .marks li, .sticker, .path li, .contact > div > p, .contact .actions, .plug, .sketcher';
if (!still) {
  $$('h1, h2').forEach((h) => {
    const lines = h.classList.contains('glow') ? [h] : [...h.querySelectorAll('.glow')];
    h.setAttribute('aria-label', lines.map((l) => l.textContent).join(' '));
    lines.forEach((l) => { if (l !== h) l.setAttribute('aria-hidden', 'true'); split(l); });
  });
  panels.forEach((p) => {
    if (p.id === 'home') return;
    p._items = [...p.querySelectorAll(itemSel)];
    p._items.forEach((el) => { if (!el.classList.contains('glow')) el.classList.add('rv', 'pend'); });
  });
}
const revealed = new Set();
function revealPanel(panel) {
  if (still || panel.id === 'home' || revealed.has(panel) || !panel._items) return;
  revealed.add(panel);
  let lines = 0, n = 0;
  panel._items.forEach((el) => {
    if (el.classList.contains('glow')) revealLine(el, 100 + lines++ * 140);
    else { el.classList.remove('pend'); rise(el, { delay: 250 + Math.min(n++, 10) * 80, dur: 500, y: 24 }); }
  });
}
const panelObserver = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) revealPanel(e.target); }), { rootMargin: '0px -30% 0px -30%' });
panels.forEach((p) => { if (p.id !== 'home') panelObserver.observe(p); });
async function intro(ready) {
  if (still) return;
  const fonts = Promise.all(['400', '500'].map((w) => document.fonts.load(`${w} 1em "Instrument Sans"`))).catch(() => {});
  await Promise.race([Promise.all([fonts, ready]), sleep(6000)]);
  clearTimeout(window.__pf);
  root.classList.remove('pending');
  rise($('#me'), { dur: 600, y: 0, blur: 40 });
  rise($('.halo'), { dur: 800, y: 0, blur: 0 });
  rise($('.brand'), { delay: 100, y: 24 });
  rise($('.roles'), { delay: 100, y: 24 });
  rise($('.hero-copy > p'), { delay: 350, y: 30, dur: 500 });
  const [l1, l2] = $$('#home h1 .glow');
  revealLine(l1, 350);
  revealLine(l2, 470);
  rise($('#home .actions'), { delay: 550, y: 20, dur: 500 });
  rise($('.hint'), { delay: 600, y: 20, dur: 500 });
  rise($('.dock'), { delay: 700, y: 20, dur: 500 });
  $$('.zone').forEach((z, i) => rise(z, { delay: 950 + i * 60, dur: 400, y: 16, blur: 10, prop: 'translate' }));
  rise($('#bubble'), { delay: 950, dur: 400, y: 16, blur: 10 });
}

// Real 3D models in assets/me take over from the picture-based character:
//   assets/me/models.json lists the files: one model (moods are acted out with movement)
//   or one model per expression (happy, laugh, surprise, angry, sad).
async function makeHero() {
  try {
    // models.json lists what exists: { "main": "..." } or any of happy, laugh, surprise, angry, sad
    const list = await (await fetch('assets/me/models.json')).json();
    if (Object.keys(list).length) {
      const { createModelHero } = await import('./model3d.js');
      return await createModelHero($('#me'), list, { still });
    }
  } catch (err) { console.error(err); }
  return createHero($('#me'), frames, { still });
}
const heroReady = buildFrames()
  .then(async (f) => { frames = f; hero = await makeHero(); window.__hero = { hero, emote, frames }; hero.emote(mood); rest(); })
  .catch((err) => { console.error(err); bubble.textContent = 'My 3D self failed to load.'; });
intro(heroReady);
