import { createScene, SITES, SPOT } from './scene.js';
import { sound } from './sound.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = x => x * x * (3 - 2 * x), mix = (a, b, k) => a + (b - a) * k;
const WORD = JSON.parse($('#words').textContent), HERE = new URL('.', import.meta.url).href;
let S = null;
try { S = createScene($('#world'), { still }); } catch (e) { root.classList.add('no3d'); document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: HERE + 'no3d.css' })); console.warn('3D is not available:', e.message); }

// ---- The page's own light, dark and off
let active = '', mine = false, since = 0, done = 0, film = null;
let mode = 'off', painted, outside = false, timer, touched = false, needs = 90; // needs: frames still to draw when the visitor asked for less motion
const NEXT = { light: 'dark', dark: 'off', off: 'light' };
const keepShade = m => { try { m === 'dark' ? sessionStorage.setItem('shade', m) : sessionStorage.removeItem('shade'); } catch {} };
function paint(m) { painted = m; root.dataset.mode = m; $$('#switch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.set === m)); }
function set(m, quiet) {
  if (m === mode) return; mode = m; outside = false; needs = 60; if (touched && !film) keepShade(m); S?.setMode(m); if (!quiet) sound.world(m); else sound.pad(m);
  if (active === 'button' && S) { mine = true; dev(m); } clearTimeout(timer); timer = setTimeout(() => paint(m), still || !S ? 0 : 640);
}
const user = f => (...a) => { touched = true; return f(...a); };
$$('#switch button').forEach(b => b.onclick = user(() => { set(b.dataset.set, true); callout(b.dataset.set, true); }));
const cycle = user(() => { set(NEXT[mode]); callout(mode); });

// ---- Seven sites. First where their switch is, later which of them are dark.
const list = $('#list'), hunt = $('#hunt-list');
list.innerHTML = SITES.map((s, i) => `<li><button data-i="${i}">${s.host}<span></span></button></li>`).join('');
hunt.innerHTML = SITES.map((s, i) => `<li><button data-i="${i}"><b>${s.host}</b><span>${WORD.where[i]}</span><em>${WORD.clicks[i]}</em></button></li>`).join('');
const state = SITES.map(() => false);
function flip(i, dark = !state[i], quiet) {
  state[i] = dark; needs = 60; S?.flip(i, dark); if (!quiet) sound.slab(i, (i % 4 - 1.5) / 2, dark); drawList();
}
// Screen readers hear what the visitor did, not the steps the page takes by itself
const announce = el => el.setAttribute('aria-live', mine ? 'polite' : 'off');
function drawList() {
  $$('#list button').forEach((b, i) => { b.setAttribute('aria-pressed', state[i]); b.lastElementChild.innerHTML = `${state[i] ? WORD.dark : WORD.light}<img src="${HERE}img/${state[i] ? 'dark' : 'light'}.png" alt="">`; });
  const n = state.filter(Boolean).length; const c = $('#count'); announce(c); c.textContent = WORD.count.replace('{n}', n).replace('{m}', SITES.length);
}
list.onclick = e => { const b = e.target.closest('button'); if (b) { mine = true; pick(+b.dataset.i); } };
list.onpointerover = e => { const b = e.target.closest('button'); S?.setHover(b ? { type: 'slab', i: +b.dataset.i } : null); };
list.onpointerleave = () => S?.setHover(null);
const where = $('#where'); let shown = -1; // the sentence under the open site
function find(i) { if (state[shown]) flip(shown, false, true); shown = i; if (i >= 0) { announce(where); where.textContent = WORD.tell[i]; } S?.focus(i, true); needs = 200; $$('#hunt-list button').forEach((b, k) => k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); }
// A click on a site brings it to the front. Another click on it flips it, if it has a switch.
function pick(i) {
  if (active === 'hunt') return i !== shown ? find(i) : SPOT[i] && flip(i);
  if (active === 'sites') S.focus(i, false); flip(i);
}
hunt.onclick = e => { const b = e.target.closest('button'); if (b) { mine = true; find(+b.dataset.i); } };
[1, 3].forEach(i => flip(i, true, true)); drawList();

// ---- What happens in a scene. It starts when the scene arrives, and stops as soon as the visitor takes over.
const LEAD = 1.0, LOOK = 3.2; // seconds until the first site comes forward, and how long it stays
function enter(k) {
  const was = active; active = k; mine = false; since = 0; done = 0; if (!S || film) return;
  if (k !== 'hero') $('.say.invite')?.remove();
  if (k === 'hunt') state.forEach((d, i) => d && flip(i, false, true));
  if (was === 'hunt' || k !== 'sites') find(-1);
  if (k === 'button') dev(mode);
}
function act(dt) {
  if (film) return; since += dt; const t = since;
  if (S) S.view.own = active === 'photos' ? clamp((t - .9) / 1.3) : active === 'privacy' || active === 'button' ? 1 : 0;
  if (S) S.view.ex = active === 'photos' ? (still ? 1 : clamp((t - 1.4) / 4.6)) : active === 'privacy' || active === 'button' ? 1 : 0;
  if (still && t < 3) needs = 60; // with less motion, frames are drawn until the scene has reached its end
  if (mine || !S) return;
  if (active === 'hunt') { const n = Math.floor((t - LEAD) / LOOK); if (t > LEAD && (still ? done < 1 : n >= done)) { done = still ? 1 : n + 1; find(n % SITES.length); } }
  // All sites are dark because the computer is. Then one of them turns light.
  if (active === 'sites') { while (done < SITES.length && t > .35 + done * .11) flip(done++, true, true); if (done === SITES.length && t > 1.5) { S.focus(0, false); done++; } if (done === SITES.length + 1 && t > 2.3) { done++; flip(0, false, true); } }
  if (active === 'button') { const n = Math.floor(t / 2.4); if (n > done && !still) { done = n; dev(NEXT[S.dev.mode]); } }
}
function dev(m) { S.setDev(m); $$('#modes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.set === m)); }
$$('#modes button').forEach(b => b.onclick = user(() => { mine = true; set(b.dataset.set); if (S) dev(b.dataset.set); }));

// ---- Camera positions for each section. [wide screen, tall screen]
const cams = {
  hero:    [{ p: [0, 3, 128], t: [0, 47, -260], f: 38, x: .36, y: -.1 }, { p: [0, 3, 150], t: [0, 30, -260], f: 50, x: 0, y: .3 }],
  hunt:    [{ p: [0, 8.6, 54], t: [0, 8.4, -20], f: 34, x: -.36, y: 0 }, { p: [0, 9, 122], t: [0, 8, -20], f: 38, x: 0, y: .56 }],
  keys:    [{ p: [-78, 15, 46], t: [-78, 15, -16], f: 34, x: -.36, y: 0 }, { p: [-78, 15, 78], t: [-78, 15, -16], f: 46, x: 0, y: .42 }],
  sites:   [{ p: [0, 8.6, 54], t: [0, 8.4, -20], f: 34, x: -.36, y: 0 }, { p: [0, 9, 122], t: [0, 8, -20], f: 38, x: 0, y: .56 }],
  photos:  [{ p: [71, 9.9, 26], t: [75, 9.5, -8], f: 34, x: .34, y: -.01 }, { p: [72, 10, 62], t: [75, 9.4, -8], f: 38, x: 0, y: .44 }],
  button:  [{ p: [146, 9.6, 20], t: [150.5, 9, -20], f: 34, x: .32, y: 0 }, { p: [148, 10, 44], t: [150, 9.4, -20], f: 38, x: 0, y: .42 }],
  privacy: [{ p: [10, 10, -46], t: [0, 13, -104], f: 38, x: .40, y: -.05 }, { p: [8, 10, -28], t: [0, 13, -104], f: 58, x: 0, y: .3 }],
  end:     [{ p: [0, 2.4, -30], t: [0, 56, -260], f: 44, x: 0, y: 0 }, { p: [0, 2.4, -30], t: [0, 60, -260], f: 62, x: 0, y: 0 }]
};
const shots = $$('[data-shot]').map(el => ({ el, k: el.dataset.shot, copy: el.querySelector('.copy'), show: 0, more: 0 })), stage = shots.slice(0, -1), tags = $$('#tags li');
const copyCam = (o, c) => { o.p.set(...c.p); o.t.set(...c.t); o.f = c.f; o.x = c.x; o.y = c.y; };
const A = S && { p: S.view.p.clone(), t: S.view.t.clone(), f: 38, x: 0, y: 0 }, B = S && { p: A.p.clone(), t: A.t.clone(), f: 38, x: 0, y: 0 };
let sy = scrollY, vel = 0;
// On a short window, or with large text, a card can be taller than the space between the header and the bar.
// Then it starts under the header, and its section gets longer by what is missing, so the page scrolls through the text first.
function fit() {
  if (!S) return; const under = q => $(q).getBoundingClientRect().bottom + 12, low = $('#switch').getBoundingClientRect().top - 12;
  stage.forEach(s => {
    const c = s.copy, was = c.style.transform, top = s.k === 'hero' ? Math.max(under('.dl'), under('.view')) : under('.dl'); // small phones hide the second row of the header after the opening
    c.style.transform = 'none'; c.style.justifyContent = ''; c.style.removeProperty('padding-top');
    const r = [...c.children].map(e => e.getBoundingClientRect()).filter(e => e.height), a = Math.min(...r.map(e => e.top)), b = Math.max(...r.map(e => e.bottom)), out = a < top - 1 || b > low + 1;
    s.more = out ? Math.max(0, Math.ceil(b - a - low + top)) : 0; s.el.style.minHeight = s.more ? `calc(100svh + ${s.more}px)` : '';
    if (out) { c.style.justifyContent = 'flex-start'; c.style.setProperty('padding-top', top + 'px', 'important'); } c.style.transform = was;
  });
}
fit(); document.fonts.ready.then(fit);
function scrollCam(dt) {
  const v = S.view, d = scrollY - sy; sy += still ? d : d * (1 - Math.exp(-dt * 9)); vel = mix(vel, Math.abs(d) / innerHeight, .1);
  const vh = innerHeight, o = S.portrait ? 1 : 0, off = scrollY - sy, tops = shots.map(s => s.el.getBoundingClientRect().top + off), last = stage.length - 1;
  // One screen of scrolling is one scene. It stands still for the first and last 30%, and the camera moves in between.
  // The screen is measured on the sections, because innerHeight grows when a phone hides its address bar. Text longer than the screen is scrolled through first.
  const n = Math.max(0, tops.findLastIndex((t, q) => q <= last && t <= 0)), screen = stage[n].el.offsetHeight - stage[n].more, past = Math.max(0, -tops[n]);
  const at = Math.min(last, n + clamp((past - stage[n].more) / screen)), i = Math.min(last - 1, Math.floor(at)), k = smooth(clamp((at - i - .3) / .4));
  const end = n === last && past - stage[n].more > screen * .98, now = end ? 'end' : stage[Math.round(at)].k; // the last scene is set up behind the text that covers it
  if (end) { copyCam(A, cams.end[o]); copyFrom(v, A); } else { copyCam(A, cams[stage[i].k][o]); copyCam(B, cams[stage[i + 1].k][o]); blend(A, B, k, 1); copyFrom(v, A); }
  if (now !== active) enter(now);
  v.noFiles = now !== 'privacy'; if (!o) v.f *= Math.max(1, 1.7 / (innerWidth / vh)) ** .85;
  // The cards stay in place and change from one to the next. The last one leaves with the page.
  stage.forEach((s, n) => {
    const want = n === Math.round(at) && Math.abs(at - n) < .46 ? 1 : 0; s.show = still ? want : mix(s.show, want, 1 - Math.exp(-dt * 11)); if (Math.abs(s.show - want) < .01) s.show = want;
    s.copy.style.opacity = s.show; s.copy.classList.toggle('now', want === 1); s.copy.style.transform = `translateY(${n === last ? Math.min(0, tops[n]) : (1 - s.show) * (n < at ? -14 : 14) - clamp(-tops[n], 0, s.more)}px)`;
  });
}
// ---- When the scrolling stops between two scenes, the page goes on to the next one, in the direction it was going
let from = scrollY, home = scrollY, way = 0, idle, glide = 0, finger = false; // home: where the page last stood still
const rest = () => { const base = stage[0].el.getBoundingClientRect().top + scrollY; return stage.map(s => s.el.getBoundingClientRect().top + scrollY - base); };
function settle() {
  if (still || film || finger || glide || !S) return; const y = scrollY, stops = rest(), max = stops.at(-1), began = home; home = y;
  if (stage.some((s, n) => s.more && y >= stops[n] && y <= stops[n] + s.more)) return; // inside a long text the page stays where the visitor stops
  const cut = stops.map((t, n) => t + stage[n].more).find((e, n) => stage[n].more && began >= stops[n] - 2 && began < e - 2 && y > e); // the end of a long text is shown before the next scene
  if (cut === undefined && y > max - 2) return;
  const near = stops.reduce((a, b) => Math.abs(b - y) < Math.abs(a - y) ? b : a); let to = cut ?? near;
  if (cut === undefined && Math.abs(near - y) > innerHeight * .02) to = way < 0 ? stops.filter(s => s <= y).at(-1) : stops.find(s => s >= y);
  if (to === undefined || Math.abs(to - y) < 1.5) return;
  const t0 = performance.now(), time = 260 + 420 * Math.min(1, Math.abs(to - y) / innerHeight), run = glide = {};
  const step = t => { if (glide !== run) return; const q = clamp((t - t0) / time); scrollTo(0, y + (to - y) * (1 - (1 - q) ** 3)); if (q < 1) requestAnimationFrame(step); else { glide = 0; home = to; } };
  requestAnimationFrame(step);
}
const free = () => { glide = 0; };
for (const n of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(n, free, { passive: true });
addEventListener('touchstart', () => finger = true, { passive: true }); for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { finger = e.touches.length > 0; later(); }, { passive: true });
addEventListener('mousedown', () => finger = true); addEventListener('mouseup', () => { finger = false; later(); });
function later() { clearTimeout(idle); idle = setTimeout(settle, 130); }
addEventListener('scroll', () => { const d = scrollY - from; from = scrollY; if (glide) return; if (d) way = Math.sign(d); later(); }, { passive: true });
// The cards are fixed, so a link reached with the keyboard brings its scene into view
if (S) stage.forEach(s => s.copy.addEventListener('focusin', e => { const y = s.el.getBoundingClientRect().top, half = innerHeight / 2; if ((y > half || y < -s.more - half) && e.target.matches(':focus-visible')) { glide = 0; scrollTo(0, s.el.getBoundingClientRect().top + scrollY); } }));
function blend(a, b, k, arc) {
  const dist = Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z); a.p.lerp(b.p, k); a.t.lerp(b.t, k); if (arc) a.p.y += Math.sin(k * Math.PI) * Math.min(5, dist * .04);
  a.f = mix(a.f, b.f, k); a.x = mix(a.x, b.x, k); a.y = mix(a.y, b.y, k);
}
const copyFrom = (v, a) => { v.p.copy(a.p); v.t.copy(a.t); v.f = a.f; v.x = a.x; v.y = a.y; };

// A sentence stands under the open site, and two labels above the windows in the theme scene
function labels() {
  const open = active === 'hunt' && !film && S.front >= 0; where.classList.toggle('on', open && S.slabs[S.front].f > .8);
  if (open) { const p = A.p.set(S.portrait ? 0 : -.6, S.portrait ? 7 : 7.7, S.portrait ? 82 : 28.5); p.y -= 2.95; p.project(S.cam); where.style.transform = `translate(${(p.x + 1) / 2 * innerWidth}px, ${(1 - p.y) / 2 * innerHeight + 8}px) translateX(-50%)`; }
  const on = active === 'photos' && !film; tags.forEach((el, i) => {
    el.classList.toggle('on', on && since > .5 + i * .3); if (!on) return; const g = i ? S.ex : S.own, p = A.p.set(g.position.x - 5.1, g.position.y + 3.45, g.position.z).project(S.cam);
    el.style.transform = `translate(${(p.x + 1) / 2 * innerWidth}px, ${(1 - p.y) / 2 * innerHeight - el.offsetHeight - 4}px)`;
  });
}

// ---- The marker on the right edge: a line for a scene, and the last one for the text and the download below
const marks = $('#marks'), stops = [...stage.map(s => s.el), $('.band')];
marks.innerHTML = stops.map(() => '<button><span></span></button>').join('');
marks.querySelectorAll('span').forEach((t, i) => { t.textContent = i ? stops[i].querySelector('h2').textContent : WORD.start; });
const markAt = i => [...marks.children].forEach((b, n) => { b.classList.toggle('seen', n < i); n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); });
marks.onclick = e => { const i = [...marks.children].indexOf(e.target.closest('button')); if (i >= 0) { glide = 0; scrollTo({ top: stops[i].getBoundingClientRect().top + scrollY, behavior: still ? 'instant' : 'smooth' }); } };
let marked = -1;
function mark() { const y = innerHeight / 2; let n = 0; stops.forEach((el, i) => { if (el.getBoundingClientRect().top <= y) n = i; }); if (n !== marked) markAt(marked = n); }
addEventListener('scroll', mark, { passive: true }); mark();

// ---- Glass behind the text, except the opening, which sits on open sky
const TINT = { blue: { light: [[.90, .96, 1], .56], dark: [[.02, .055, .15], .62], off: [[.93, .95, .97], .82] }, warm: { light: [[1, .95, .87], .56], dark: [[.03, .05, .11], .62], off: [[.90, .92, .94], .6] } };
const panels = shots.filter(s => s.k !== 'hero');
let tone = 'blue';
function glass() {
  const rects = []; if (!film) for (const { copy: c, show, k } of panels) {
    const o = k === 'end' ? 1 : show; if (o < .02) continue; let a = 1e9, b = 1e9, x = -1e9, y = -1e9; const pad = Math.max(16, Math.min(32, innerWidth * .02));
    for (const e of c.children) { const r = e.getBoundingClientRect(); if (!r.height) continue; a = Math.min(a, r.left); b = Math.min(b, r.top); x = Math.max(x, r.right); y = Math.max(y, r.bottom); }
    if (y > 0 && b < innerHeight && rects.length < 4) rects.push([a - pad, b - pad, x + pad, y + pad, o]);
  }
  S.glass(rects, ...TINT[tone][root.dataset.mode]);
}
function setTone(t) { tone = t; root.dataset.tone = t; if (S) S.blue = t === 'blue' ? 1 : 0; $$('#tone button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tone === t)); }
setTone('blue');

// ---- Pointer
let downAt = null;
if (S) {
  const onCanvas = e => e.target.closest && !e.target.closest('a,button,.band,footer,#cinema') ;
  addEventListener('pointermove', e => {
    if (film) return; S.mouse.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
    if (e.pointerType === 'touch' || !onCanvas(e)) return;
    const h = S.pick(e.clientX, e.clientY), was = S.hover; const hot = h && h.type !== 'sea' && h.type !== 'disc';
    document.body.style.cursor = hot ? 'pointer' : ''; if (hot && (!was || was.type !== h.type || was.i !== h.i)) sound.tick(); S.setHover(h);
    for (const q of ['#list li', '#hunt-list li']) $$(q).forEach((l, i) => l.classList.toggle('over', !!h && h.type === 'slab' && h.i === i));
    if (h && h.type === 'sea' && Math.random() < .10 && !still) S.ripple(h.p.x, h.p.z, .22);
  });
  addEventListener('pointerdown', e => { downAt = onCanvas(e) ? [e.clientX, e.clientY] : null; if (!downAt || film) return; const h = S.pick(e.clientX, e.clientY); if (h && h.type === 'key') { needs = 60; S.press(h.i, 1); sound.key(h.i); setTimeout(() => { S.press(h.i, 0); sound.keyUp(h.i); }, 130); } });
  addEventListener('click', e => {
    if (!downAt || film || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 8) return; const h = S.pick(e.clientX, e.clientY); if (!h) return;
    if (h.type === 'slab') { mine = true; pick(h.i); } else if (h.type === 'dev') { mine = true; cycle(); dev(mode); } else if (h.type === 'key') { if (h.i === 2) cycle(); } else if (h.type === 'sea') { S.ripple(h.p.x, h.p.z, 1); sound.pluck(74 + Math.floor(Math.random() * 3) * 5, .05); }
  });
}
const keyOf = e => e.key === 'Alt' ? 0 : e.key === 'Shift' ? 1 : e.code === 'KeyD' ? 2 : -1;
addEventListener('keydown', e => {
  if (e.key === 'Escape' && film) return stop();
  if (e.key === ' ' && film && !e.target.closest('button')) { e.preventDefault(); return hold(); }
  if (film && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target !== vol) { e.preventDefault(); return seek(film.t + (e.key === 'ArrowLeft' ? -5 : 5)); }
  const k = keyOf(e); if (k < 0 || e.repeat || film || e.metaKey || e.ctrlKey) return;
  if (k === 2 && !(e.altKey && e.shiftKey)) return; needs = 60; S?.press(k, 1); sound.key(k); if (k === 2) { e.preventDefault(); cycle(); } // in Firefox this keeps an installed extension from flipping the page a second time
});
addEventListener('keyup', e => { const k = keyOf(e); if (k >= 0) { needs = 60; S?.press(k, 0); sound.keyUp(k); } });
addEventListener('blur', () => [0, 1, 2].forEach(k => S?.press(k, 0)));

// ---- Sound
async function setSound(want) { const on = await sound.toggle(want); $('#sound').classList.toggle('on', on); $('#sound span').textContent = $('#sound').title = on ? WORD.mute : WORD.unmute; sound.pad(mode); }
const keepSound = on => { muted = !on; try { on ? localStorage.removeItem('sound') : localStorage.setItem('sound', 'off'); } catch {} };
const vol = $('#volume'), audio = $('#audio'); let shut;
try { const v = parseFloat(localStorage.getItem('volume')); if (v >= 0) sound.volume = v; } catch {}
const showVol = () => { vol.value = Math.round(sound.volume * 100); vol.style.setProperty('--v', vol.value + '%'); }; showVol();
// On phones the slider opens over the button for a few seconds
const openVol = () => { audio.classList.add('open'); clearTimeout(shut); shut = setTimeout(() => audio.classList.remove('open'), 4000); };
$('#sound').onclick = async () => { if (sound.on && matchMedia('(max-width: 759px)').matches && !audio.classList.contains('open')) return openVol(); if (!sound.on && !sound.volume) { sound.volume = .4; showVol(); } await setSound(); keepSound(sound.on); if (sound.on) openVol(); };
vol.oninput = () => { sound.volume = vol.value / 100; showVol(); openVol(); if (!sound.on) setSound(true); keepSound(true); try { localStorage.setItem('volume', sound.volume); } catch {} };
// Sound is on unless the visitor muted it before. It tries when the page opens. Most browsers only let it start with the first click, tap or key.
let muted = false; try { muted = localStorage.getItem('sound') === 'off'; } catch {}
const FIRST = ['pointerdown', 'pointerup', 'click', 'keydown'];
function wake() { if (!muted) setSound(true); if (muted || sound.running) FIRST.forEach(n => removeEventListener(n, wake, true)); }
function tryNow() { // a silent test tells if this browser lets the page start sound by itself. A tab in the background waits until it is opened.
  if (document.hidden) return document.addEventListener('visibilitychange', tryNow, { once: true });
  try { const c = new (window.AudioContext || window.webkitAudioContext)(); setTimeout(() => { const runs = c.state === 'running'; c.close(); if (runs && document.hidden) tryNow(); else if (runs && !sound.on) wake(); }, 500); } catch {}
}
if (!muted) { sound.on || $('#sound').classList.add('on'); $('#sound span').textContent = $('#sound').title = WORD.mute; FIRST.forEach(n => addEventListener(n, wake, true)); tryNow(); }
document.addEventListener('visibilitychange', () => { sound.pause(document.hidden || held); last = 0; });

// ---- The film: 36 seconds, 90 beats a minute, cuts on the beat
const BEAT = 60 / 90;
const reel = [ // beats, from camera, to camera, [caption], events by beat
  { n: 6, a: { p: [-34, 1.3, 150], t: [-6, 20, -260], f: 26 }, b: { p: [-10, 1.6, 104], t: [0, 34, -260], f: 26 }, cap: 0, on: { 0: () => set('off', true), 3: () => set('light', true) } },
  { n: 6, a: { p: [-6, 9, 56], t: [-.6, 8.3, -20], f: 33 }, b: { p: [-1.5, 9, 54], t: [-.6, 8.3, -20], f: 32 }, cap: 1, on: { 0: () => S.focus(0, true), 3: () => S.focus(3, true) } },
  { n: 6, a: { p: [5, 9, 56], t: [-.6, 8.3, -20], f: 33 }, b: { p: [.5, 9, 54], t: [-.6, 8.3, -20], f: 32 }, cap: 2, on: { 0: () => { set('dark', true); S.focus(1, true); }, 3: () => S.focus(2, true) } },
  { n: 8, a: { p: [-6, 8.4, 60], t: [-.6, 8, -20], f: 33 }, b: { p: [-.6, 9, 54], t: [-.6, 8.3, -20], f: 32 }, cap: 3, on: { 0: () => { S.focus(-1, false); state.forEach((_, i) => flip(i, true, true)); }, 2: () => S.focus(0, false), 4: () => flip(0, false, true) } },
  { n: 8, a: { p: [138, 7, 10], t: [150, 8.5, -20], f: 32 }, b: { p: [145, 11, 17], t: [150.6, 8.6, -20], f: 40 }, cap: 4, on: { 0: () => { set('light', true); S.focus(-1, false); S.setDev('light'); }, 3: () => S.setDev('dark'), 5.5: () => S.setDev('off') } },
  { n: 6, a: { p: [-76, 15, 34], t: [-78, 15, -12], f: 40 }, b: { p: [-87, 16.5, 8], t: [-85, 9.4, -7.1], f: 40 }, cap: 5, on: { 1: () => hit(0), 2: () => hit(1), 3: () => { hit(2); set('dark', true); } } },
  { n: 6, a: { p: [83, 9, 28], t: [75, 8.7, -8], f: 42 }, b: { p: [71, 9, 25], t: [75, 8.7, -8], f: 41 }, ex: [.1, 1], cap: 6 },
  { n: 8, a: { p: [0, 1.4, 40], t: [0, 44, -260], f: 32 }, b: { p: [0, 3, -70], t: [0, 60, -260], f: 46 }, cap: 7, capAt: 1.4, bridge: 5 }
];
let before = null, held = false; const cap = $('#caption'), big = $('#big');
let skipping = false;
function hit(i) { if (skipping) return; S.press(i, 1); setTimeout(() => S.press(i, 0), 260); }
async function play() {
  if (!S) return; touched = true; before = { mode, state: [...state] };
  root.classList.add('filming'); $('#cinema').hidden = false; state.forEach((_, i) => flip(i, false, true)); S.mouse.set(0, 0); S.setHover(null); find(-1); $('#hold').focus({ preventScroll: true });
  film = { t: 0, i: -1, done: new Set() }; sound.score(true);
}
// Captions: two or three words at a time, and the word being said is lit. The words can follow a recording later: one start time per word instead of the even steps.
function speak(r) {
  const [a, b] = WORD.caps[r.cap].split('|'), words = (b || a).split(/[ \u200b]+/), most = root.lang === 'ja' ? 2 : 3, n = Math.ceil(words.length / most), at = r.capAt || .3, groups = [];
  for (let k = 0, w = 0; k < n; k++) { const len = Math.ceil((words.length - w) / (n - k)); groups.push(words.slice(w, w += len)); }
  $('#line').textContent = b ? a + '. ' + b : a; cap.innerHTML = b ? `<span class="name"><span class="word">${a}</span></span>` : '';
  return { groups, at, step: Math.min(.8, (r.n - at - .8) / words.length), w: -1, g: -1 };
}
function caption(l, lb) {
  const last = l.groups.flat().length - 1, w = Math.min(last, Math.floor((lb - l.at) / l.step)); if (w === l.w) return; l.w = w;
  let g = 0, k = w; while (k >= l.groups[g].length) k -= l.groups[g++].length;
  if (g !== l.g) { l.g = g; cap.querySelector('.say-line')?.remove(); const p = document.createElement('span'); p.className = 'say-line'; l.groups[g].forEach(t => p.append(Object.assign(document.createElement('b'), { textContent: t }))); cap.append(p); }
  [...cap.lastChild.children].forEach((b, i) => b.classList.toggle('now', i === k));
}
// Pause holds the picture, the caption and the sound where they are
function hold(h = !held) {
  if (!film || h === held) return; held = h; if (!h && !still) big.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, -50%) scale(1.35)' }], 450);
  root.classList.toggle('held', h); $('#hold span').textContent = h ? WORD.play : WORD.pause; sound.pause(h); last = 0;
}
$('#hold').onclick = () => hold(); $('#cinema').onclick = e => { if (!e.target.closest('button,#track')) hold(); };
function stop(end) {
  hold(false); dragging = false; sound.score(false, end === true ? 1.2 : .25); S.view.bridge = undefined; S.view.kb = 1;
  film = null; S.view.film = false; active = ''; cap.replaceChildren(); $('#line').textContent = ''; S.view.fade = 1; $('#cinema').hidden = true; root.classList.remove('filming'); find(-1);
  before.state.forEach((d, i) => flip(i, d, true)); set(before.mode, true); paint(before.mode); $('#film').focus({ preventScroll: true });
}
const FULL = reel.reduce((n, r) => n + r.n, 0), LONG = FULL * BEAT;
// Go to a point in the film. The mode and the sites are set as they would be there. While the track is dragged, the sound waits.
const track = $('#seek'), clock = $('#clock'), stamp = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`; let dragging = false;
function showTime(t) { if (!dragging) track.value = t; track.style.setProperty('--p', t / LONG * 100 + '%'); const s = stamp(t); if (clock.textContent.startsWith(s + ' ')) return; clock.textContent = `${s} / ${stamp(LONG)}`; track.setAttribute('aria-valuetext', s); }
function seek(t, drag) {
  if (!film) return; t = clamp(t, 0, LONG - .4); film.t = t; film.i = -1; film.jump = 45; dragging = !!drag; skipping = true; S.focus(-1, false); state.forEach((_, i) => flip(i, false, true));
  let s = 0; for (const r of reel) { if (s > t / BEAT) break; for (const at of Object.keys(r.on || {}).sort((a, b) => a - b)) if (s + +at <= t / BEAT) r.on[at](); s += r.n; }
  skipping = false; S.setMode(mode, true); sound.score(!drag, .03, t, held); showTime(t);
}
track.max = LONG; track.oninput = () => seek(+track.value, true); track.onchange = () => seek(+track.value);
$('#back').onclick = () => film && seek(film.t - 5); $('#ahead').onclick = () => film && seek(film.t + 5);
function filmCam(dt) {
  const jumped = film.jump > 0; if (jumped) film.jump--; if (held && !jumped) return; if (!held && !dragging) film.t += dt; const heard = sound.scoreTime(); if (heard !== null) { const off = heard - film.t; film.t += Math.abs(off) > .12 ? off : off * .06; } const b = film.t / BEAT; showTime(film.t); let i = 0, s = 0; while (i < reel.length && b >= s + reel[i].n) s += reel[i++].n;
  if (i === reel.length) return stop(true);
  const r = reel[i], lb = b - s, k = lb / r.n, v = S.view;
  if (i !== film.i) { film.i = i; film.done = new Set(jumped ? Object.keys(r.on || {}).filter(at => lb >= +at) : []); film.line = null; cap.replaceChildren(); }
  if (!film.line && lb >= (r.capAt || .3)) film.line = speak(r); if (film.line) caption(film.line, lb);
  for (const at in r.on || {}) if (lb >= +at && !film.done.has(at)) { film.done.add(at); r.on[at](); }
  const wide = clamp(innerWidth / innerHeight / 1.6, .45, 1), e = k * (1.25 - .25 * k);
  copyCam(A, { x: 0, y: 0, ...r.a }); copyCam(B, { x: 0, y: 0, ...r.b }); blend(A, B, e); copyFrom(v, A); v.f = Math.min(78, v.f / wide ** .7);
  v.bridge = r.bridge ? clamp(lb / r.bridge) * .6 : 0; v.noFiles = true; v.kb = 2; v.film = true; v.ex = r.ex ? mix(...r.ex, clamp(k * 1.2)) : 0; v.own = r.ex ? clamp(k * 3.5 - .5) : 0;
  v.fade = i === 0 ? clamp(lb / 2.4) : i === reel.length - 1 ? clamp((r.n - lb) / 1.4) : 1;
}
// ---- The play button: 3D in the arch, a small one in the corner once you scroll
const fb = $('#film'), bar = $('#switch'), words3 = document.createRange(); words3.selectNodeContents(fb.querySelector('span'));
let pill = { x: 0, y: 0, w: 0, h: 0, ic: 38, pad: 11 };
function playButton() {
  // Its place at the bottom: beside Light, Dark and Off, in the same size
  const p = S.pb, r = bar.getBoundingClientRect(), one = bar.querySelector('img').getBoundingClientRect(), pad = one.left - r.left, w = pad + one.width + 8 + words3.getBoundingClientRect().width + pad + 8, narrow = innerWidth < 760;
  pill = { x: narrow ? r.right + 8 : r.left - 12 - w, y: r.top, w, h: r.height, ic: one.width, pad }; p.shown = !film;
  p.dockX = pill.x + pad + one.width / 2; p.dockY = r.top + r.height / 2; p.dockR = one.width / 2;
  p.dock = film ? 0 : clamp((sy / innerHeight - .1) / .55);
}
// ---- The magnifying glass over the three keys, which the scene draws together with its lines
const keyTitle = $('#keys h2'), copyTop = () => keyTitle.getBoundingClientRect().top - Math.max(16, Math.min(32, innerWidth * .02));
function magnifier() {
  const l = S.lens, vh = innerHeight, vw = innerWidth, tall = S.portrait;
  l.want = !film && active === 'keys' ? 1 : 0; l.x = vw * (tall ? .74 : .49); const top = copyTop(); l.r = tall ? Math.min(vw * .19, vh * .105, Math.max(48, (top - 84) / 2.24)) : vh * .165; if (!tall) l.x = Math.min(l.x, keyTitle.getBoundingClientRect().left - Math.min(32, vw * .02) - l.r * 1.11 - 14); l.y = tall ? Math.min(vh * .5, top - l.r * 1.12 - 14) : vh * .71;
}
function placeButton() {
  const p = S.pb, docked = p.dock >= .995; fb.classList.toggle('docked', docked); fb.classList.toggle('flying', p.dock > .08 && !docked);
  if (docked) { fb.style.transform = `translate(${pill.x}px, ${pill.y}px)`; fb.style.width = pill.w + 'px'; fb.style.height = pill.h + 'px'; fb.style.padding = `0 0 0 ${pill.pad}px`; fb.style.setProperty('--ic', pill.ic + 'px'); fb.style.setProperty('--pad', pill.pad + 'px'); return; }
  const r = p.r * 1.4; fb.style.transform = `translate(${p.x - r}px, ${p.y - r}px)`; fb.style.width = fb.style.height = 2 * r + 'px'; fb.style.padding = 0;
}
fb.onpointerenter = () => { sound.ready(); S.pb.h = 1; sound.shimmer(); }; fb.onpointerleave = () => { S.pb.h = 0; S.pb.down = 0; }; fb.onfocus = () => S.pb.h = 1; fb.onblur = () => S.pb.h = 0;
fb.onpointerdown = () => { S.pb.down = 1; S.pb.burst = 1; }; addEventListener('pointerup', () => { if (S) S.pb.down = 0; });
let starting = false;
$('#film').onclick = async () => { if (starting || film) return; starting = true; S.pb.burst = 1.4; const wait = ms => new Promise(f => setTimeout(f, ms)); await Promise.all([Promise.race([sound.ready(), wait(4000)]), wait(still ? 0 : 1100)]); starting = false; play(); }; $('#stop').onclick = stop; if (!S) $('#film').remove();

// ---- Start: light blue on a fresh visit or reload. The script in the page's head keeps Dark between pages, never Off.
mode = root.dataset.mode === 'dark' ? 'dark' : 'light'; S?.setMode(mode, true); paint(mode);
// The installed extension sets data-mode too. The page then follows it.
new MutationObserver(() => {
  let m = root.dataset.mode; if (film || m === painted) return; if (!NEXT[m]) return paint(mode);
  // When the extension goes from dark to off, it puts back the light it found
  if (outside && painted === 'dark' && m === 'light') m = 'off'; outside = true;
  clearTimeout(timer); paint(m); if (m !== mode) { mode = m; needs = 60; S?.setMode(m); sound.pad(m); }
}).observe(root, { attributeFilter: ['data-mode'] });

let last = 0, rescale = false;
addEventListener('resize', () => { S?.resize(); fit(); needs = 60; }); const onScroll = () => { needs = 60; root.classList.toggle('scrolled', scrollY > 80); }; addEventListener('scroll', onScroll, { passive: true }); onScroll();
const bands = $$('.band'); // these sit together and cover the scene, so nothing is drawn behind them
function loop(now) {
  requestAnimationFrame(loop); if (!last) { last = now; return; }
  const raw = (now - last) / 1000, dt = Math.min(raw, .05); last = now;
  if (still && !film && needs-- < 0 && !S.hover) { if (needs > -40) return; needs = 1; }
  film ? filmCam(raw > .5 ? dt : raw) : scrollCam(dt); act(dt);
  if (rescale) { S.resize(); rescale = false; }
  glass(); playButton(); magnifier(); S.step(held && !film?.jump ? 0 : dt); placeButton(); const seen = film || !(bands[0].getBoundingClientRect().top <= 0 && bands.at(-1).getBoundingClientRect().bottom >= innerHeight); if (seen) S.draw(); labels(); if (!film) sound.wind(vel * 3);
  if (seen && raw < .4) pace(raw * 1000, now);
}
// Slow machines first lose effects, then a little sharpness, and get both back once things run well. The scene never goes below the sharpness set in resize().
const LEVELS = [[1, 0], [1, 1], [.88, 1], [.76, 1]], touch = matchMedia('(pointer: coarse)').matches;
let level = touch ? 1 : 0, times = [], good = 0, wait = 3, was = 0, capped = false; const best = level;
function setLevel(n) { level = n; [S.scale, S.lite] = LEVELS[n]; rescale = true; times = []; good = 0; }
if (S && level) { [S.scale, S.lite] = LEVELS[level]; S.resize(); }
function pace(ms, now) {
  if (now < 3000 || capped) return; times.push(ms); if (times.length < 60) return;
  const mid = times.sort((a, b) => a - b)[30]; times = [];
  // A step down that brought nothing means the browser holds the frame rate, as in Low Power Mode. Then full quality costs nothing.
  if (was) { if (mid > was * .92 && mid < 36) { capped = true; was = 0; return setLevel(best); } was = 0; }
  if (mid > 24 && level < LEVELS.length - 1) { was = mid; wait = Math.min(24, wait * 2); setLevel(level + 1); }
  else if (mid < 18.5 && level > best) { if (++good >= wait) setLevel(level - 1); } else good = 0;
}
if (S) requestAnimationFrame(loop);

// ---- Modern or classic. Coming back here puts the other pages back in the new look too.
$$('.view a[href$="text.html"]').forEach(a => a.onclick = () => { try { localStorage.setItem('look', 'text'); } catch {} keepShade('light'); });
const plain = () => { try { localStorage.removeItem('look'); } catch {} }; plain(); addEventListener('pageshow', e => { if (e.persisted) plain(); });

// ---- Language menu, and the setting shared with the other pages
const lang = $('.lang');
addEventListener('click', e => { if (!lang.contains(e.target)) lang.open = false; });
addEventListener('keydown', e => { if (e.key === 'Escape' && lang.open) { lang.open = false; lang.querySelector('summary').focus(); } });
