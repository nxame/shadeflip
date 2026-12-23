// The page's sounds are made in the browser with Web Audio. The film has its own finished track.
let level = .55, ac, out, wet, place, placeWet, track, song, songAt, sea, seaTone, pads = {}, on = false, dead = false;
const hz = n => 440 * 2 ** ((n - 69) / 12);
const CHORD = { light: [38, 57, 62, 66, 69, 76], dark: [26, 38, 50, 53, 57, 64], off: [31, 43, 50, 55] };
const SCALE = [62, 64, 66, 69, 71, 74, 76, 78];

function noise(sec, pink) {
  const b = ac.createBuffer(2, ac.sampleRate * sec, ac.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c); let l = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; l = pink ? (l + .02 * w) / 1.02 : w; d[i] = pink ? l * 3.5 : w; }
  }
  return b;
}
function env(g, t, a, peak, d) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
}
function tone(f, t, { type = 'sine', a = .005, d = 1, v = .2, to, send = .5, pan = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(), s = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d * .8);
  p.pan.value = pan; s.gain.value = send; env(g, t, a, v, d);
  o.connect(g).connect(p); p.connect(out); p.connect(s).connect(wet);
  o.start(t); o.stop(t + a + d + .1);
}
let hiss;
// A short burst of noise with the top taken off
function thud(t, cut, d, v, pan) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = hiss; f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 1.1; p.pan.value = pan;
  env(g, t, .001, v, d); s.connect(f).connect(g).connect(p).connect(out); s.start(t, Math.random()); s.stop(t + d + .05);
}
function build() {
  ac = new (window.AudioContext || window.webkitAudioContext)();
  out = ac.createGain(); out.gain.value = 0;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5;
  out.connect(comp).connect(ac.destination);
  place = ac.createGain(); place.connect(out); // sea and chords, silent during the film
  hiss = noise(2);
  // A long hall: decaying noise as the impulse.
  const ir = noise(4.5);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= (1 - i / d.length) ** 3.2 * .5; }
  const hall = ac.createConvolver(); hall.buffer = ir;
  wet = ac.createGain(); wet.gain.value = .55; wet.connect(hall).connect(out);
  placeWet = ac.createGain(); placeWet.gain.value = .55; placeWet.connect(hall);
  // Sea: slow swell of filtered noise.
  const s = ac.createBufferSource(); s.buffer = noise(7, true); s.loop = true;
  seaTone = ac.createBiquadFilter(); seaTone.type = 'lowpass'; seaTone.frequency.value = 520;
  sea = ac.createGain(); sea.gain.value = .07;
  const lfo = ac.createOscillator(), depth = ac.createGain(); lfo.frequency.value = .09; depth.gain.value = .03;
  lfo.connect(depth).connect(sea.gain); lfo.start();
  s.connect(seaTone).connect(sea).connect(place); s.start();
  // One slow chord per state; only the current one is audible.
  for (const m in CHORD) {
    const g = ac.createGain(), f = ac.createBiquadFilter();
    g.gain.value = .0001; f.type = 'lowpass'; f.frequency.value = m === 'light' ? 1100 : m === 'dark' ? 420 : 300;
    f.connect(g); g.connect(place); g.connect(placeWet);
    CHORD[m].forEach((n, i) => [-5, 6].forEach(c => {
      const o = ac.createOscillator(), v = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
      o.type = i ? 'sawtooth' : 'triangle'; o.frequency.value = hz(n); o.detune.value = c;
      v.gain.value = i ? .022 : .09; l.frequency.value = .05 + .03 * i; lg.gain.value = i ? .014 : .02;
      l.connect(lg).connect(v.gain); o.connect(v).connect(f); o.start(); l.start();
    }));
    pads[m] = g;
  }
}
// Without Web Audio the page and the film go on in silence
function start() { if (!ac && !dead) try { build(); } catch (e) { ac = null; dead = true; console.warn('Sound is not available:', e.message); } return !!ac; }
export const sound = {
  get on() { return on; },
  get running() { return dead || ac?.state === 'running'; },
  // Fetches the film's track ahead of time
  ready() {
    if (!start()) return;
    return track ||= fetch(new URL('film.mp3', import.meta.url)).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).catch(() => { track = null; });
  },
  // The film's track plays from a point in seconds, or fades out. A paused film stays paused.
  async score(play, fade = .25, from = 0, paused = false) {
    if (song) { const { s, g } = song; song = null; if (s) { g.gain.setTargetAtTime(0, ac.currentTime, fade); s.stop(ac.currentTime + fade * 6); } }
    if (!ac) return; [[place, 1], [placeWet, .55]].forEach(([g, v]) => g.gain.setTargetAtTime(play ? 0 : v, ac.currentTime, play ? .15 : .8));
    if (!play) return; if (ac.state !== 'running' && !paused) ac.resume(); const mine = song = {}, at = ac.currentTime + .05; songAt = at - from;
    const b = await track; if (song !== mine) return; if (!b) { song = null; return; }
    const s = ac.createBufferSource(), g = ac.createGain(), late = Math.max(0, ac.currentTime - at); s.buffer = b; g.gain.value = 1.25; s.connect(g).connect(out); s.start(Math.max(at, ac.currentTime), from + late); Object.assign(song, { s, g });
  },
  // The picture follows the sound's clock
  scoreTime() { return song?.s && ac.state === 'running' ? Math.max(0, ac.currentTime - songAt) : null; },
  async toggle(want = !on) {
    if (want && !start()) want = false;
    on = want;
    if (!ac) return on;
    if (on) ac.resume();
    out.gain.cancelScheduledValues(ac.currentTime);
    out.gain.setTargetAtTime(on ? 1.4 * level ** 1.6 : 0, ac.currentTime, .15);
    return on;
  },
  // 0 to 1. Only this site's sound changes, never the system volume.
  get volume() { return level; },
  set volume(v) { level = Math.min(1, Math.max(0, v)); if (ac && on) out.gain.setTargetAtTime(1.4 * level ** 1.6, ac.currentTime, .04); },
  pause(hidden) { if (ac) hidden ? ac.suspend() : ac.resume(); },
  pad(mode) { if (ac) for (const m in pads) pads[m].gain.setTargetAtTime(m === mode ? .42 : .0001, ac.currentTime, .9); },
  // The whole world changes.
  world(mode) {
    if (!on) return; const t = ac.currentTime + .02;
    this.pad(mode);
    if (mode === 'light') {
      [50, 57, 62, 66, 69, 74].forEach((n, i) => tone(hz(n), t + .5 + i * .06, { type: 'triangle', a: .3, d: 3, v: .07, send: .9, pan: (i - 2.5) / 4 }));
      tone(73, t + .7, { d: 2, v: .4 });
    } else if (mode === 'dark') {
      tone(118, t + .7, { d: 2.6, v: .85, to: 27, send: .3 });
      tone(59, t + .7, { type: 'triangle', d: 1.4, v: .4, to: 30 });
      [74, 81, 86].forEach((n, i) => tone(hz(n), t + 1.1 + i * .13, { a: .01, d: 3.2, v: .035, send: 1, pan: i - 1 }));
    } else {
      tone(196, t, { type: 'triangle', d: .9, v: .22, to: 49 });
      tone(98, t + .5, { d: 1.6, v: .35, to: 48 });
    }
  },
  // One site turns over.
  slab(i, pan = 0, dark = true) {
    if (!on) return; const t = ac.currentTime + .01, f = hz(SCALE[i % 8] - (dark ? 12 : 0));
    tone(f, t + .1, { d: 1.6, v: .22, pan, send: .8 }); tone(f * 4.01, t + .1, { d: .25, v: .06, pan });
    tone(900 + 200 * Math.random(), t + .42, { d: .09, v: .05, to: 1700, pan });
  },
  // A lubed mechanical key: a soft pad at the bottom of the stroke, the hollow knock of the case, almost no click.
  key(i = 0, v = 1) {
    if (!on) return; const t = ac.currentTime + .004, j = 1 + (Math.random() - .5) * .05, w = [1, .86, 1.08][i] || 1, pan = [-.12, -.28, .06][i] || 0;
    tone(152 * w * j, t, { a: .0015, d: .105, v: .62 * v, to: 92 * w, send: .05, pan });
    tone(318 * w * j, t, { a: .001, d: .055, v: .24 * v, to: 236 * w, send: .06, pan });
    tone(74 * j, t + .002, { a: .003, d: .13, v: .36 * v, to: 54, send: .03, pan });
    thud(t, 780 * w, .085, .85 * v, pan); thud(t + .001, 2100, .014, .20 * v, pan);
  },
  keyUp(i = 0, v = 1) {
    if (!on) return; const t = ac.currentTime + .004, w = [1, .86, 1.08][i] || 1, pan = [-.12, -.28, .06][i] || 0;
    tone(285 * w, t, { a: .001, d: .045, v: .12 * v, to: 220 * w, send: .05, pan }); thud(t, 1500 * w, .035, .26 * v, pan);
  },
  // Hovering the play button: a breath of glass
  shimmer() { if (!on) return; const t = ac.currentTime + .01; [86, 90, 93, 98].forEach((n, i) => tone(hz(n), t + i * .05, { a: .04, d: 1.1, v: .018, send: 1, pan: (i - 1.5) / 2 })); },
  tick() { if (on) tone(2100, ac.currentTime + .005, { d: .04, v: .018, send: .3 }); },
  pluck(n, v = .1) { if (on) tone(hz(n), ac.currentTime + .005, { type: 'triangle', d: 1.2, v, send: .9, pan: Math.random() - .5 }); },
  // Scrolling fast brightens the sea and wind.
  wind(k) { if (ac) seaTone.frequency.setTargetAtTime(480 + 2600 * Math.min(k, 1), ac.currentTime, .2); }
};
