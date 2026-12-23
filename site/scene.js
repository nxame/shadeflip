import * as THREE from './lib/three.module.min.js';
import * as S from './shaders.js';
import { SITES, SPOT, MENUS, W, H, page, openMenu, article, photoCanvas, pointer } from './pages.js';

const { Vector2: V2, Vector3: V3, Vector4: V4 } = THREE;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => x * x * x * (x * (x * 6 - 15) + 10);
const out3 = x => 1 - (1 - x) ** 3;
export const W3 = { light: new V3(1, 0, 0), dark: new V3(0, 1, 0), off: new V3(0, 0, 1) };
export const DISC = new V3(0, 62, -260), R = 95;

export function createScene(canvas, { still = false } = {}) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  gl.autoClear = true; gl.toneMapping = THREE.NoToneMapping; gl.outputColorSpace = THREE.LinearSRGBColorSpace;
  const world = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 1, 4000), mir = new THREE.PerspectiveCamera();
  const U = { uT: { value: 0 }, uP: { value: 1 }, uA: { value: W3.off.clone() }, uB: { value: W3.off.clone() }, uDisc: { value: DISC }, uR: { value: R }, uLamp: { value: 0 }, uFlash: { value: 0 }, uBlue: { value: 0 } };
  const mat = (fragmentShader, u = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: S.V, fragmentShader, uniforms: { ...U, ...u }, ...o });
  const add = (g, m, parent = world) => { const x = new THREE.Mesh(g, m); parent.add(x); return x; };
  const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

  // Sky and sea
  add(new THREE.SphereGeometry(2000, 32, 24), mat(S.SKY, {}, { side: THREE.BackSide, depthWrite: false })).renderOrder = -1;
  const rip = Array.from({ length: 12 }, () => new V4(0, 0, 9, 0)); let ripI = 0;
  const refl = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  const VP = new THREE.Matrix4();
  const sea = add(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), mat(S.SEA, { uRefl: { value: refl.texture }, uVP: { value: VP }, uRip: { value: rip } }));
  const ripple = (x, z, k = 1) => { rip[ripI++ % 12].set(x, z, .001, k); };

  // The disc: a machined ring around a lamp
  const disc = new THREE.Group(); disc.position.copy(DISC); world.add(disc);
  const pr = [[.965, -6], [.965, 1], [.975, 2.2], [1.0, 3.2], [1.035, 5], [1.055, 5], [1.07, 3.5], [1.075, 1], [1.075, -6]].map(([r, z]) => new V2(r * R, z));
  add(new THREE.LatheGeometry(pr, 200).rotateX(Math.PI / 2), mat(S.METAL, { uC: { value: new THREE.Color(.42, .46, .54) }, uM: { value: 1 }, uE: { value: 0 } }, { side: THREE.DoubleSide }), disc);
  const lampU = { uX: { value: 0 }, uBar: { value: 1 }, uCream: { value: 0 } };
  const lamp = add(new THREE.CircleGeometry(R * .97, 128), mat(S.LAMP, lampU), disc); lamp.name = 'disc';

  // Shapes with rounded corners
  const rr = (w, h, r) => { const s = new THREE.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return s; };
  const block = (w, h, d, r, b) => new THREE.ExtrudeGeometry(rr(w - 2 * b, h - 2 * b, r), { depth: d - 2 * b, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 10 }).translate(0, 0, -d / 2 + b);
  const metal = (c, m, e = 0) => mat(S.METAL, { uC: { value: new THREE.Color(...c) }, uM: { value: m }, uE: { value: e } });
  const pageMat = (map, G, o = {}, cut = 1, asp = 10 / 16) => mat(S.PAGE, { uMap: { value: map }, uG: { value: G }, uHover: { value: 0 }, uAsp: { value: asp }, uCut: { value: cut }, uFade: { value: 1 }, uInk: { value: 0 } }, o);

  // Seven websites. Light page on the front, dark page on the back.
  const SW = 8.8, SH = 5.5, frame = block(SW + .22, SH + .22, .34, .3, .07), face = new THREE.PlaneGeometry(SW, SH), steel = metal([.36, .4, .48], 1);
  const spots = [[-9.9, 1, .16], [0, 3, 0], [9.9, 1, -.16], [-15.6, -15, .14], [-5.2, -17, .05], [5.2, -17, -.05], [15.6, -15, -.14]];
  const order = [0, 1, 2, 3, 4, 5, 6];
  const slabs = order.map((i, k) => {
    const g = new THREE.Group(), [x, z, ry] = spots[k]; g.position.set(x, 3.9 + (k > 2 ? 6.9 : 0), z); world.add(g);
    add(frame, steel, g);
    const a = add(face, pageMat(tex(page(i, false)), 1.32), g), b = add(face, pageMat(tex(page(i, true)), 1.15), g);
    a.position.z = .2; b.position.z = -.2; b.rotation.y = Math.PI; // clear of the frame at .17: any closer and the two flicker through each other from far away
    g.traverse(o => { o.userData.slab = i; });
    let menu = null; if (MENUS.includes(i)) { menu = add(face, pageMat(tex(openMenu(i)), 1.32, { transparent: true, depthWrite: false }), a); menu.position.z = .035; menu.visible = false; menu.raycast = () => {}; }
    return { g, a, b, menu, ry, home: g.position.clone(), f: 0, dark: false, ang: 0, v: 0, to: 0, hover: 0, h: 0 };
  });
  // One site can come to the front. A pointer goes to its light and dark switch and a ring marks it.
  const FRONT = { wide: new V3(-.6, 7.7, 28.5), tall: new V3(0, 7, 82) }; let front = -1, search = false, sT = 0, aside = 0;
  // Meanwhile the others stand small in a row above it, so none is covered
  const ROW = { wide: { x: 4.2, y: 17.4, z: 1, s: .44, c: -1.1 }, tall: { x: 4.9, y: 16.4, z: 1, s: .52, c: 0 } };
  const flat = (o = {}) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });
  const ptr = new THREE.Group(), mark = add(new THREE.RingGeometry(.84, 1, 64), flat({ color: new THREE.Color(1.5, .22, .02) }), ptr), wave = add(new THREE.RingGeometry(.9, 1, 64), flat({ color: new THREE.Color(1.5, .22, .02) }), ptr), arrow = add(new THREE.PlaneGeometry(.72, .72).translate(.27, -.31, 0), flat({ map: tex(pointer()) }), ptr);
  mark.position.z = wave.position.z = .07; arrow.position.z = .1; ptr.visible = false; [mark, wave, arrow].forEach((m, i) => { m.renderOrder = 3 + i; m.raycast = () => {}; }); // clicks go through to the site
  function focus(i, find) { if (i === front && find === search) return; front = i; search = find; sT = 0; ptr.visible = false; if (find && SPOT[i]) slabs[i].a.add(ptr); }

  // One page taken apart
  const ex = new THREE.Group(); ex.position.set(75, 6.4, -8); world.add(ex);
  const paper = c => { const k = document.createElement('canvas'); k.width = k.height = 8; const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 8, 8); return tex(k); };
  const EW = 10.4, EH = 6.5, two = (geo, f, b, G1, G2, o, cut, asp) => { const g = new THREE.Group(); ex.add(g); add(geo, pageMat(f, G1, o, cut, asp), g).position.z = .03; const k = add(geo, pageMat(b, G2, o, cut, asp), g); k.position.z = -.03; k.rotation.y = Math.PI; return g; };
  const eg = new THREE.PlaneGeometry(EW, EH);
  const bgL = two(eg, paper('#ffffff'), paper('#000000'), 1.5, 1.2, {}, 1); add(block(EW + .2, EH + .2, .05, .34, .02), steel, bgL);
  const txL = two(eg, tex(article(false)), tex(article(true)), 1.5, 1.5, { transparent: true, depthWrite: false }, 0);
  const phL = two(new THREE.PlaneGeometry(4.75, 2.5), tex(photoCanvas(false)), tex(photoCanvas(true)), 1.25, 1.25, {}, 1, 320 / 608);
  bgL.renderOrder = 0; txL.children.forEach(c => c.renderOrder = 2);
  const PHX = 2.1, PHY = .5;
  // The window above it is a site with its own dark theme, which turns over in one piece
  const own = new THREE.Group(); own.position.set(75, 13.2, -8); world.add(own);
  { const s = 1.182; own.scale.setScalar(s); add(frame, steel, own); const a = add(face, pageMat(tex(page(3, false)), 1.32), own), b = add(face, pageMat(tex(page(3, true)), 1.15), own); a.position.z = .205; b.position.z = -.205; b.rotation.y = Math.PI; }

  // A whole keyboard, one for Mac and one for Windows or Linux. The three keys of the shortcut are separate and lit.
  const keys = new THREE.Group(); keys.position.set(-78, 10, -8); keys.rotation.x = .8; keys.scale.setScalar(.55); world.add(keys);
  const KU = 2.6, PX = 160, abc = t => [...t].map(c => [c, 1]);
  const LAY = {
    mac: [[...abc('`1234567890-='), ['delete', 2]], [['tab', 1.5], ...abc('QWERTYUIOP[]'), ['\\', 1.5]], [['caps lock', 1.75], ...abc('ASDFGHJKL;\''), ['return', 2.25]], [['shift', 2.25, '⇧'], ...abc('ZXCVBNM,./'), ['shift', 2.75, '⇧']], [['fn', 1], ['control', 1.1, '⌃'], ['option', 1.15, '⌥'], ['command', 1.35, '⌘'], ['', 5.05], ['command', 1.35, '⌘'], ['option', 1, '⌥'], ['◂', 1], ['▾', 1], ['▸', 1]]],
    win: [[...abc('`1234567890-='), ['Backspace', 2]], [['Tab', 1.5], ...abc('QWERTYUIOP[]'), ['\\', 1.5]], [['Caps', 1.75], ...abc('ASDFGHJKL;\''), ['Enter', 2.25]], [['Shift', 2.25, '⇧'], ...abc('ZXCVBNM,./'), ['Shift', 2.75, '⇧']], [['Ctrl', 1.25], ['', 1.25, 'win'], ['Alt', 1.25], ['', 6.25], ['Alt', 1.25], ['Fn', 1.25], ['Menu', 1.25], ['Ctrl', 1.25]]]
  };
  // Symbols are drawn, so they look the same with every system font.
  function glyph(g, n, x, y, s) {
    g.save(); g.translate(x, y); g.lineWidth = s * .11; g.lineJoin = g.lineCap = 'round'; g.beginPath();
    if (n === '⇧') { g.moveTo(0, -s / 2); g.lineTo(s / 2, 0); g.lineTo(s * .22, 0); g.lineTo(s * .22, s * .42); g.lineTo(-s * .22, s * .42); g.lineTo(-s * .22, 0); g.lineTo(-s / 2, 0); g.closePath(); }
    if (n === '⌥') { g.moveTo(-s * .5, -s * .34); g.lineTo(-s * .2, -s * .34); g.lineTo(s * .2, s * .34); g.lineTo(s * .5, s * .34); g.moveTo(s * .12, -s * .34); g.lineTo(s * .5, -s * .34); }
    if (n === '⌃') { g.moveTo(-s * .32, 0); g.lineTo(0, -s * .32); g.lineTo(s * .32, 0); }
    if (n === '⌘') { const a = s * .19, r = s * .15; g.rect(-a, -a, 2 * a, 2 * a); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { g.moveTo(u * (a + r) + r, v * (a + r)); g.arc(u * (a + r), v * (a + r), r, 0, 7); }); }
    if (n === 'win') { const q = s * .4; g.fillRect(-q - 2, -q - 2, q, q); g.fillRect(2, -q - 2, q, q); g.fillRect(-q - 2, 2, q, q); g.fillRect(2, 2, q, q); }
    g.stroke(); g.restore();
  }
  function legend(g, k, x, y, w, big) {
    const [t, , sym] = k, cx = x + w / 2, cy = y + PX / 2; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 ${t.length > 1 ? (big ? 42 : 29) : big ? 76 : 56}px Archivo, system-ui, sans-serif`;
    if (sym) { glyph(g, sym, cx, t ? cy - (big ? 26 : 20) : cy, 46); if (t) g.fillText(t, cx, cy + (big ? 40 : 34)); } else g.fillText(t, cx, cy);
  }
  const caps = {}, cap = w => caps[w] ||= block(w * KU - .24, KU - .24, 1.05, .36, .13).rotateX(-Math.PI / 2);
  const capM = metal([.040, .048, .070], .22), litM = metal([1, .84, .58], .12, .42), tray = metal([.74, .79, .88], .55, .10), boards = {};
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 14, 64, 64, 64); q.addColorStop(0, 'rgba(255,196,110,.8)'); q.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return tex(c); })();
  for (const os in LAY) {
    const b = new THREE.Group(), kd = []; keys.add(b); add(block(15 * KU + 1.5, 5 * KU + 1.5, .9, 1, .22).rotateX(-Math.PI / 2), tray, b).position.y = -.75;
    const c = document.createElement('canvas'); c.width = 15 * PX; c.height = 5 * PX; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#e9e4da';
    LAY[os].forEach((row, r) => { let u = 0; row.forEach((k, n) => {
      const w = k[1], x = (u + w / 2 - 7.5) * KU, z = (r - 2) * KU, hot = r === 4 && n === 2 ? 0 : r === 3 && n === 0 ? 1 : k[0] === 'D' ? 2 : -1;
      if (hot < 0) { add(cap(w), capM, b).position.set(x, .35, z); legend(g, k, u * PX, r * PX, w * PX); }
      else {
        const m = new THREE.Group(); m.position.set(x, 0, z); b.add(m); add(cap(w), litM, m);
        const lc = document.createElement('canvas'); lc.width = Math.round(w * PX * 2); lc.height = PX * 2; const lg = lc.getContext('2d'); lg.scale(2, 2); lg.fillStyle = lg.strokeStyle = '#10172b'; legend(lg, k, 0, 0, w * PX, 1);
        add(new THREE.PlaneGeometry(w * KU, KU).rotateX(-Math.PI / 2), pageMat(tex(lc), 1, { transparent: true, depthWrite: false }, 0, 1), m).position.y = .54;
        const h = add(new THREE.PlaneGeometry(w * KU + 1.5, KU + 1.5).rotateX(-Math.PI / 2), pageMat(halo, 1.5, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, 0, 1), b); h.position.set(x, -.2, z);
        m.traverse(o => { o.userData.key = hot; }); kd[hot] = { g: m, d: 0, v: 0, down: 0 };
      }
      u += w; }); });
    const lp = add(new THREE.PlaneGeometry(15 * KU, 5 * KU).rotateX(-Math.PI / 2), pageMat(tex(c), .62, { transparent: true, depthWrite: false }, 0, 1), b); lp.position.y = .895;
    boards[os] = { b, kd };
  }
  let kd = boards.mac.kd;
  function setOS(os) { for (const k in boards) boards[k].b.visible = k === os; kd = boards[os].kd; }
  setOS(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent) ? 'mac' : 'win');

  // The site in front of the keyboard. It turns over when the page's own setting changes.
  const mon = new THREE.Group(); mon.position.set(-78, 22.6, -16); world.add(mon);
  add(block(24.6, 15.6, .8, .7, .16), steel, mon); [false, true].forEach(d => { const m = add(new THREE.PlaneGeometry(24, 15), pageMat(tex(page(0, d)), d ? 1.15 : 1.32), mon); m.position.z = d ? -.42 : .42; m.rotation.y = d ? Math.PI : 0; });
  let monTo = 0, monV = 0;

  // The magnifying glass: a second camera looks straight at the three keys
  const lensT = new THREE.WebGLRenderTarget(640, 640, { type: THREE.HalfFloatType, samples: 4 }), lensCam = new THREE.PerspectiveCamera(30, 1, .3, 400), loupe = new THREE.Group(); world.add(loupe);
  const lens = { x: 0, y: 0, r: 100, on: 0, want: 0, hot: { x: 0, y: 0, r: 20 } };
  add(new THREE.CircleGeometry(1, 96), mat(S.LENS, { uL: { value: lensT.texture } }), loupe);
  add(new THREE.LatheGeometry([[.985, -.04], [.985, .05], [1.0, .09], [1.04, .12], [1.09, .10], [1.11, .03], [1.10, -.05], [1.05, -.08], [.985, -.04]].map(([r, z]) => new V2(r, z)), 128).rotateX(Math.PI / 2), metal([.70, .74, .82], 1), loupe).material.side = THREE.DoubleSide;
  // The circle on the keyboard and two lines to the glass, a little behind it so its rim covers their ends
  const wire = new THREE.Group(), wireM = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }); world.add(wire);
  const circle = add(new THREE.RingGeometry(.955, 1, 160), wireM, wire), wires = [0, 1].map(() => add(new THREE.PlaneGeometry(1, 1), wireM, wire));

  // A padlock for the privacy scene. It rises out of the water and snaps shut.
  const fg = new THREE.Group(); fg.position.set(0, 0, -104); world.add(fg);
  const lock = new THREE.Group(), shackle = new THREE.Group(), silver = metal([.72, .76, .84], 1), navy = metal([.045, .09, .24], .75); fg.add(lock); lock.add(shackle);
  add(block(17, 13.5, 6, 2.2, .6), navy, lock); add(block(14.2, 10.7, 6.5, 1.5, .25), metal([.06, .13, .34], .55), lock);
  const bow = new THREE.CurvePath(), arch = new THREE.CatmullRomCurve3([[-4.9, 0], [-4.9, 5], ...Array.from({ length: 13 }, (_, k) => { const a = Math.PI * (1 - k / 12); return [Math.cos(a) * 4.9, 7 + Math.sin(a) * 4.9]; }), [4.9, 5], [4.9, 0]].map(([x, y]) => new V3(x, y, 0)));
  add(new THREE.TubeGeometry(arch, 120, 1.15, 28), silver, shackle); shackle.position.y = 5.6;
  { const s = new THREE.Shape(); s.absarc(0, .9, 1.25, -.95, Math.PI + .95, false); s.lineTo(-1.05, -2.6); s.lineTo(1.05, -2.6); s.closePath(); add(new THREE.ShapeGeometry(s, 32), metal([.002, .003, .008], 0), lock).position.z = 3.3;
    const ring = add(new THREE.TorusGeometry(3.4, .28, 20, 96), silver, lock); ring.position.set(0, -.2, 3.3); }

  // The toolbar button, big, with a site behind it. Both step through light, dark and off.
  const dev = new THREE.Group(); dev.position.set(150, 8.5, -20); world.add(dev);
  const lathe = (pts, n = 160) => new THREE.LatheGeometry(pts.map(([r, z]) => new V2(r, z)), n).rotateX(Math.PI / 2);
  const chrome = metal([.56, .60, .68], 1), knob = new THREE.Group(), dl = { uX: { value: 2.2 }, uBar: { value: 0 }, uCream: { value: 1 } }; chrome.side = THREE.DoubleSide; dev.add(knob);
  add(lathe([[4.62, -.55], [4.62, .1], [4.72, .22], [4.8, .5], [5.05, .62], [5.28, .55], [5.4, .3], [5.42, -.1], [5.3, -.2], [5.3, -.32], [5.42, -.42], [5.42, -.6], [0, -.6]]), chrome, knob);
  add(new THREE.CircleGeometry(4.7, 128), mat(S.LAMP, dl), knob).position.z = .02;
  const win = new THREE.Group(); dev.add(win); { add(frame, steel, win); const a = add(face, pageMat(tex(page(0, false)), 1.32), win), b = add(face, pageMat(tex(page(0, true)), 1.15), win); a.position.z = .205; b.position.z = -.205; b.rotation.y = Math.PI; }
  dev.traverse(o => { o.userData.dev = true; }); let devMode = 'light', winV = 0; dev.mode = devMode;
  function setDev(m) { if (m === devMode) return; if (devMode === 'light') dl.uX.value = -2.2; dev.mode = devMode = m; }

  // The play button, hanging in the arch
  const P0 = new V3(0, 84, -232), play = new THREE.Group(), pin = new THREE.Group(); world.add(play); play.add(pin);
  const PU = { uE: { value: .7 }, uShow: { value: 1 }, uPush: { value: 0 }, uLoc: { value: new THREE.Matrix3() } };
  const glow = f => mat(f, PU, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
  const beam = add(new THREE.PlaneGeometry(R * 1.95, 440), glow(S.BEAM)); beam.position.set(0, 220, DISC.z + 7); beam.renderOrder = 1;
  const rg = new THREE.PlaneGeometry(1, 375, 1, 90).rotateX(-Math.PI / 2), rp = rg.attributes.position;
  for (let i = 0; i < rp.count; i++) rp.setX(i, rp.getX(i) * (9 + 33 * (187.5 - rp.getZ(i)) / 375)); // wider far away, so it still reads at the arch
  const road = add(rg, glow(S.ROAD)); road.position.set(0, .3, -67.5); road.renderOrder = 1;
  const pRing = metal([.62, .68, .78], 1), pDark = metal([.05, .07, .12], .8); pRing.side = pDark.side = THREE.DoubleSide;
  add(lathe([[1.0, -.1], [1.0, .10], [1.03, .17], [1.09, .22], [1.17, .23], [1.24, .19], [1.28, .10], [1.29, 0], [1.26, -.14], [1.0, -.2]], 128), pRing, pin);
  add(lathe([[1.31, .02], [1.35, .06], [1.40, .04], [1.41, -.04], [1.36, -.12], [1.26, -.16]], 128), pDark, pin);
  const dome = add(new THREE.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), mat(S.DOME, PU), pin); dome.scale.z = .42; dome.position.z = .02;
  const pb = { hover: 0, h: 0, push: 0, burst: 0, dock: 0, shown: true, dockX: 60, dockY: 60, x: 0, y: 0, r: 0 };

  // A few birds, small and far away. Two wings each, one flat color a little darker than the sky.
  { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .16, .5, 0, .10, 0, 0, -.16, .5, 0, .10, .55, 0, -.12, 0, 0, -.16, .5, 0, .10, 1, 0, -.22, .55, 0, -.12].flatMap((v, i, a) => i % 9 ? [] : [...a.slice(i, i + 9), ...a.slice(i, i + 9).map((q, k) => k % 3 ? q : -q)]), 3));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, 1, 7, -3.5, 5, .9, 12, 2.5, -4, .86, 21, -1, 8, .94, 118, 14, -20, .8]), 4)); g.instanceCount = 5;
    add(g, new THREE.ShaderMaterial({ vertexShader: S.BIRDV, fragmentShader: S.BIRD, uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: false })).frustumCulled = false; }

  // Post-processing
  const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))); quad.frustumCulled = false;
  const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
  const pass = f => new THREE.ShaderMaterial({ vertexShader: S.QV, fragmentShader: f, depthTest: false, depthWrite: false, uniforms: { tA: { value: null }, tB: { value: null }, tC: { value: null }, uPx: { value: new V2() }, uK: { value: new V4() }, uT: U.uT } });
  const pD = pass(S.DOWN), pU = pass(S.UP), pR = pass(S.RAYS), pF = pass(S.FINAL);
  Object.assign(pF.uniforms, { tG: { value: null }, uGl: { value: [0, 1, 2, 3].map(() => new V4()) }, uGo: { value: [1, 1, 1, 1] }, uTint: { value: new V3() }, uTA: { value: .6 }, uPr: { value: 1 }, uRes: { value: new V2() } });
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  const main = rt({ depthBuffer: true, samples: 4 }), dn = [0, 1, 2, 3, 4, 5].map(() => rt()), up = [0, 1, 2, 3, 4].map(() => rt()), ra = [rt(), rt()], gb = [4, 8, 16, 8, 8].map(s => ({ s, t: rt() }));
  const blit = (p, a, target, b, c) => { p.uniforms.tA.value = a.texture; p.uniforms.uPx.value.set(1 / a.width, 1 / a.height); if (b) p.uniforms.tB.value = b.texture; if (c) p.uniforms.tC.value = c.texture; quad.material = p; gl.setRenderTarget(target); gl.render(qs, qc); };

  let vw = 1, vh = 1, scale = 1, portrait = false, lite = 0, turn2 = 0;
  function resize(w = innerWidth, h = innerHeight) {
    vw = w; vh = h; portrait = w / h < 1.15; turn2 = 1; // the next frame draws the mirror again
    const dpr = devicePixelRatio || 1, full = Math.min(dpr, 2, Math.sqrt(3.4e6 / (w * h))), pr = Math.max(full * scale, Math.min(full, w * h < 6e5 ? 1.7 : .8)); // the floor keeps edges sharp on phones
    gl.setPixelRatio(pr); gl.setSize(w, h, false); const W = Math.round(w * pr), H = Math.round(h * pr);
    main.setSize(W, H); refl.setSize(lite ? W / 3 | 0 : W >> 1, lite ? H / 3 | 0 : H >> 1);
    dn.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); up.forEach((t, i) => t.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); ra.forEach(t => t.setSize(W >> 2, H >> 2)); gb.forEach(g => g.t.setSize(Math.max(2, Math.round(W / g.s)), Math.max(2, Math.round(H / g.s))));
    pF.uniforms.uPr.value = W / w; pF.uniforms.uRes.value.set(w, h);
  }

  // State
  let mode = 'off', prog = 1, xFrom = 0, xTo = 0, barFrom = 1, barTo = 1;
  const COVER = { light: 2.2, dark: -.155, off: 0 };
  function setMode(m, instant) {
    if (m === mode && !instant) return;
    if (prog < 1) U.uA.value.lerp(U.uB.value, clamp(prog * 1.4)); else U.uA.value.copy(U.uB.value);
    U.uB.value.copy(W3[m]);
    monTo = m === 'dark' ? Math.PI : 0; if (instant) mon.rotation.y = monTo;
    xFrom = lampU.uX.value; if (mode === 'light' && xFrom > 1.9) xFrom = -2.2;
    xTo = COVER[m]; barFrom = lampU.uBar.value; barTo = m === 'off' ? 1 : 0; mode = m; prog = instant ? 1 : 0;
    if (instant) { U.uA.value.copy(W3[m]); lampU.uX.value = xTo; lampU.uBar.value = barTo; }
  }
  function flip(i, dark = !slabs[i].dark) { const s = slabs[i]; if (dark === s.dark) return; s.dark = dark; s.to += Math.PI; ripple(s.g.position.x, s.g.position.z, 1.3); }
  function press(i, d) { kd[i].down = d; if (d) ripple(keys.position.x + kd[i].g.position.x, keys.position.z + 3, .7); }

  // Camera: p position, t target, f lens, x/y how far to push the picture aside for the text
  const view = { p: new V3(0, 3, 130), t: new V3(0, 40, -260), f: 38, x: 0, y: 0, ex: 0, own: 0, film: false, fade: 1, kb: 1 };
  const mouse = new V2(), ms = new V2(), P = new V3(), T = new V3(), tmp = new V3(), clip = new V4();
  let hover = null; const ray = new THREE.Raycaster();
  function pick(x, y) {
    if (loupe.visible && lens.want && Math.hypot(x - lens.x, y - lens.y) < lens.r) {
      ray.setFromCamera(tmp2.set((x - lens.x) / lens.r, (lens.y - y) / lens.r), lensCam); const k = ray.intersectObjects(kd.map(k => k.g), true)[0];
      return k ? { type: 'key', i: k.object.userData.key } : null;
    }
    ray.setFromCamera(tmp2.set(x / vw * 2 - 1, 1 - y / vh * 2), cam);
    const h = ray.intersectObjects([...slabs.filter(s => s.g.visible).map(s => s.g), ...(keys.visible ? kd.map(k => k.g) : []), ...(dev.visible ? [dev] : []), lamp, sea], true)[0];
    if (!h) return null; const u = h.object.userData;
    if (u.slab !== undefined) return { type: 'slab', i: u.slab }; if (u.key !== undefined) return { type: 'key', i: u.key }; if (u.dev) return { type: 'dev' };
    return { type: h.object === sea ? 'sea' : 'disc', p: h.point };
  }
  const tmp2 = new V2();
  function setHover(h) { hover = h; slabs.forEach((s, i) => { s.h = h && h.type === 'slab' && h.i === i ? 1 : 0; }); }

  let time = 0, rise = 0; const hideFiles = () => view.noFiles;
  function frameStep(dt) {
    time += still ? 0 : dt; U.uT.value = time + 40;
    prog = Math.min(1, prog + dt / (still ? .35 : 2)); U.uP.value = still ? prog : prog < 1 ? ease(clamp(prog * 1.08 - .06)) * .55 + prog * .45 : 1;
    const e = out3(clamp(prog * 1.7)); 
    lampU.uX.value = xFrom + (xTo - xFrom) * ease(clamp(prog * 1.5)); lampU.uBar.value = barFrom + (barTo - barFrom) * e;
    U.uLamp.value = mode === 'light' ? 1 : mode === 'dark' ? .25 : .05;
    U.uFlash.value = mode === 'off' || prog === 1 ? 0 : Math.exp(-(((prog - .5) * 9) ** 2)) * (still ? 0 : 1);
    aside += ((front >= 0 ? 1 : 0) - aside) * (still ? 1 : Math.min(1, dt * 5)); const row = ROW[portrait ? 'tall' : 'wide'], ak = ease(clamp(aside));
    slabs.forEach((s, i) => {
      s.v += ((s.to - s.ang) * 46 - s.v * 8.6) * dt; s.ang += s.v * dt; if (still) { s.ang = s.to; s.v = 0; }
      s.hover += (s.h - s.hover) * Math.min(1, dt * 9);
      s.f += ((i === front ? 1 : 0) - s.f) * (still ? 1 : Math.min(1, dt * 5)); const k = ease(clamp(s.f)), to = FRONT[portrait ? 'tall' : 'wide'];
      s.g.position.set((i - 3) * row.x + row.c, row.y, row.z).lerp(s.home, 1 - ak).lerp(to, k); s.g.scale.setScalar(1 + (row.s - 1) * ak * (1 - k)); if (s.menu) { const o = search ? clamp(s.f * 5 - 4) : 0; s.menu.visible = o > .01 && !s.dark; s.menu.material.uniforms.uFade.value = o; }
      s.g.rotation.y = s.ry * (1 - ak) + s.ang + (still ? 0 : Math.sin(time * .5 + i) * .025); s.g.position.y += (still ? 0 : Math.sin(time * .7 + i * 1.7) * .13 * (1 - ak * .6)) + Math.abs(s.v) * .045 + s.hover * .28;
      s.a.material.uniforms.uHover.value = s.b.material.uniforms.uHover.value = s.hover;
    });
    if (front >= 0 && search && SPOT[front]) { // the pointer arrives, clicks, and the ring stays
      sT += dt; const [u, v, q] = SPOT[front], px = SW / W, tx = (u - W / 2) * px, ty = (H / 2 - v) * px, k = still ? 1 : ease(clamp((sT - .55) / .7)), on = still ? 1 : clamp((sT - 1.25) / .2), w = ((sT - 1.25) % 1.3) / 1.3;
      ptr.visible = slabs[front].f > .6; arrow.position.x = tx * k + (1 - k) * -1.4; arrow.position.y = ty * k + (1 - k) * -1.6; mark.position.x = wave.position.x = tx; mark.position.y = wave.position.y = ty;
      mark.scale.setScalar(q * px * (1.5 - .5 * on)); mark.material.opacity = on; wave.scale.setScalar(q * px * (1 + w * .9)); wave.material.opacity = still || sT < 1.25 ? 0 : (1 - w) * .8;
    }
    kd.forEach(k => { k.v += ((k.down * .95 - k.d) * 900 - k.v * 38) * Math.min(dt, .02); k.d += k.v * Math.min(dt, .02); k.g.position.y = .5 - k.d * .62; });
    monV += ((monTo - mon.rotation.y) * 40 - monV * 8) * dt; mon.rotation.y += monV * dt; if (still) mon.rotation.y = monTo;
    rip.forEach(r => { if (r.z < 9) r.z += dt; });
    // The page comes apart, turns over, and closes again, driven by scroll
    const x = view.ex, open = Math.sin(clamp(x) * Math.PI) ** .7, turn = ease(clamp((x - .28) / .3)), again = ease(clamp((x - .5) / .28));
    bgL.position.z = -open * 2.6; bgL.rotation.y = turn * Math.PI; txL.position.z = open * .2 + .12 * (1 - turn) + .12 * turn; txL.rotation.y = turn * Math.PI;
    phL.position.set(PHX, PHY, open * 1.9 + .2); phL.rotation.y = (turn + again) * Math.PI; own.rotation.y = -.10 + (still ? 0 : Math.sin(time * .5) * .02) + ease(clamp(view.own)) * Math.PI; own.position.y = 13.8 + (still ? 0 : Math.sin(time * .6 + 1) * .12); ex.rotation.y = -.10; ex.position.y = 5.1 + (still ? 0 : Math.sin(time * .6) * .12);
    // The button changes its icon the way the disc in the arch does
    { const k = still ? 1 : Math.min(1, dt * 6), X = COVER[devMode]; dl.uX.value += (X - dl.uX.value) * k; dl.uBar.value += ((devMode === 'off' ? 1 : 0) - dl.uBar.value) * k; if (dl.uBar.value < .02) dl.uBar.value = 0;
      winV += (((devMode === 'dark' ? Math.PI : 0) - win.rotation.y) * 40 - winV * 9) * dt; win.rotation.y += winV * dt; if (still) win.rotation.y = devMode === 'dark' ? Math.PI : 0;
      knob.rotation.set(still ? 0 : ms.y * .12, -.12 + (still ? 0 : Math.sin(time * .5) * .06 + ms.x * .15), 0); if (portrait) { win.position.set(1.2, 5.2, -5); win.scale.setScalar(1.55); knob.position.set(-1.6, -2.3, 0); knob.scale.setScalar(.7); } else { win.position.set(4.6, 2.4, -6); win.scale.setScalar(1.85); knob.position.set(-3.6, -2.7, 0); knob.scale.setScalar(.72); }
      dev.position.y = 8.5 + (still ? 0 : Math.sin(time * .5) * .15); }
    // Camera
    ms.lerp(mouse, Math.min(1, dt * 2.4));
    P.copy(view.p); T.copy(view.t); const back = portrait ? 1.0 : 1;
    if (!still) { P.x += ms.x * 1.5 + Math.sin(time * .21) * .35; P.y += -ms.y * .8 + Math.sin(time * .33) * .14; }
    P.y = Math.max(.9, P.y * back); cam.fov = view.f; cam.aspect = vw / vh; cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[8] = -view.x; cam.projectionMatrix.elements[9] = -view.y; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    cam.position.copy(P); cam.up.set(0, 1, 0); cam.lookAt(T); cam.updateMatrixWorld();
    const near = (g, d) => Math.hypot(g.position.x - cam.position.x, g.position.z - cam.position.z) < d;
    keys.visible = near(keys, portrait ? 104 : 62); ex.visible = near(ex, portrait ? 104 : 70); own.visible = ex.visible; mon.visible = keys.visible; dev.visible = near(dev, portrait ? 104 : 72);
    // Place the play button on screen: in the arch, or flying to its corner
    { const D0 = tmp.copy(P0).distanceTo(cam.position), foc = vh / 2 / Math.tan(cam.fov * Math.PI / 360), k = pb.dock, s = new V3().copy(P0).project(cam);
      const x = (s.x * .5 + .5) * vw, y = (.5 - s.y * .5) * vh, r0 = Math.min(foc * 21 / D0, 86) * 1.0, kk = ease(k);
      pb.x = x + (pb.dockX - x) * kk; pb.y = y + (pb.dockY - y) * kk - Math.sin(kk * Math.PI) * vh * .06; pb.r = r0 + ((pb.dockR || 19) / 1.41 - r0) * kk;
      const D = Math.exp(Math.log(D0) + (Math.log(30) - Math.log(D0)) * kk), dir = new V3(pb.x / vw * 2 - 1, 1 - pb.y / vh * 2, .5).unproject(cam).sub(cam.position).normalize(), fwd = new V3(0, 0, -1).applyQuaternion(cam.quaternion);
      play.position.copy(cam.position).addScaledVector(dir, D / Math.max(.2, dir.dot(fwd))); play.scale.setScalar(pb.r * D / foc / 1.0); play.quaternion.copy(cam.quaternion);
      play.visible = pb.shown && k < .995; PU.uShow.value = view.bridge ?? (pb.shown ? clamp(1 - k * 2.6) : 0); beam.visible = road.visible = PU.uShow.value > .01;
      pb.hover += (pb.h - pb.hover) * Math.min(1, dt * 7); pb.push += ((pb.down ? 1 : 0) - pb.push) * Math.min(1, dt * 18); pb.burst *= Math.exp(-dt * 2.2);
      PU.uE.value = .72 + pb.hover * .75 + pb.burst * 2.2; PU.uPush.value = pb.push; pin.scale.setScalar(1 + pb.hover * .06 - pb.push * .07);
      pin.rotation.set(still ? 0 : ms.y * .34 + Math.sin(time * .8) * .05, still ? 0 : ms.x * .42 + Math.sin(time * .6) * .06 + kk * Math.PI * 2, 0); dome.position.z = .02 - pb.push * .1;
      play.updateMatrixWorld(true); PU.uLoc.value.setFromMatrix4(new THREE.Matrix4().extractRotation(dome.matrixWorld).invert()); }
    // The magnifying glass keeps its place on screen. The keyboard is half the size on the page (kb 1) and full size in the film (kb 2).
    const ks = .275 * view.kb; keys.scale.setScalar(ks); keys.position.set(view.kb > 1 ? -78 : portrait ? -83 : -80.5, view.kb > 1 ? 10 : 11.6, -8);
    lens.on += (lens.want - lens.on) * Math.min(1, dt * (still ? 99 : 5)); loupe.visible = keys.visible && lens.on > .02;
    if (!keys.visible) wire.visible = false; else {
      keys.updateMatrixWorld(true); const foc = vh / 2 / Math.tan(cam.fov * Math.PI / 360), at = (x, y, z) => { const q = new V3(x, y, z).applyMatrix4(keys.matrixWorld), d = q.distanceTo(cam.position); q.project(cam); return [(q.x * .5 + .5) * vw, (.5 - q.y * .5) * vh, d]; };
      const [hx, hy, hd] = at(-12.7, .6, 2.7); lens.hot = { x: hx, y: hy, r: 6.9 * ks * foc / hd };
      lensCam.position.set(-12.9, 27, 11).applyMatrix4(keys.matrixWorld); lensCam.lookAt(new V3(-12.9, .6, 2.6).applyMatrix4(keys.matrixWorld)); lensCam.updateMatrixWorld();
      const D = 22, k = lens.on, x = hx + (lens.x - hx) * k, y = hy + (lens.y - hy) * k, dir = new V3(x / vw * 2 - 1, 1 - y / vh * 2, .5).unproject(cam).sub(cam.position).normalize(), fwd = new V3(0, 0, -1).applyQuaternion(cam.quaternion);
      loupe.position.copy(cam.position).addScaledVector(dir, D / Math.max(.2, dir.dot(fwd))); loupe.quaternion.copy(cam.quaternion); loupe.scale.setScalar(Math.max(.001, lens.r * k * D / foc)); if (!still) loupe.rotateY(ms.x * .12), loupe.rotateX(ms.y * .1);
      // Lines touch both circles on the outside
      wire.visible = k > .05; if (wire.visible) {
        const D2 = D * 1.06, px = D2 / foc, h = lens.hot, r = lens.r * k, d = Math.hypot(x - h.x, y - h.y), th = Math.atan2(y - h.y, x - h.x), t = Math.acos(clamp((h.r - r) / Math.max(d, 1), -1, 1));
        const put = (m, sx, sy) => { dir.set(sx / vw * 2 - 1, 1 - sy / vh * 2, .5).unproject(cam).sub(cam.position).normalize(); m.position.copy(cam.position).addScaledVector(dir, D2 / Math.max(.2, dir.dot(fwd))); m.quaternion.copy(cam.quaternion); };
        wireM.opacity = clamp(k * 1.6 - .6); wireM.color.set(mode === 'dark' ? '#cfe0ff' : '#0a1838'); put(circle, h.x, h.y); circle.scale.setScalar(h.r * px);
        wires.forEach((m, n) => { const a = th + (n ? -t : t), ax = h.x + h.r * Math.cos(a), ay = h.y + h.r * Math.sin(a), bx = x + r * Math.cos(a), by = y + r * Math.sin(a), len = Math.hypot(bx - ax, by - ay); m.visible = d > r + h.r; put(m, (ax + bx) / 2, (ay + by) / 2); m.rotateZ(-Math.atan2(by - ay, bx - ax)); m.scale.set(len * px, 2.4 * px, 1); });
      }
    }
    rise += ((near(fg, 108) && !hideFiles() ? 1 : 0) - rise) * Math.min(1, dt * (still ? 99 : 2.2)); fg.visible = rise > .01; slabs.forEach(s => { s.g.visible = view.noFiles !== false; });
    if (fg.visible) { const k = ease(clamp(rise * 1.15)), shut = still ? 1 : clamp((rise - .8) / .16); lock.position.y = -18 + 28 * k + (still ? 0 : Math.sin(time * .7) * .25); lock.rotation.y = -.32 + (1 - k) * 1.6 + (still ? 0 : ms.x * .25 + Math.sin(time * .5) * .08); shackle.position.y = 5.6 + (1 - shut * shut) * 3.4; }
  }
  function draw() {
    const wv = wire.visible; wire.visible = false; turn2 ^= 1; if (loupe.visible && !(lite && turn2)) { loupe.visible = sea.visible = false; gl.setRenderTarget(lensT); gl.render(world, lensCam); loupe.visible = sea.visible = true; }
    // Mirror the camera under the water
    mir.position.set(cam.position.x, -cam.position.y, cam.position.z); const f = tmp.set(0, 0, -1).applyQuaternion(cam.quaternion), u = new V3(0, 1, 0).applyQuaternion(cam.quaternion);
    mir.up.set(u.x, -u.y, u.z); mir.lookAt(mir.position.x + f.x, mir.position.y - f.y, mir.position.z + f.z);
    mir.near = cam.near; mir.far = cam.far; mir.projectionMatrix.copy(cam.projectionMatrix); mir.projectionMatrix.elements[8] *= -1; mir.projectionMatrixInverse.copy(mir.projectionMatrix).invert(); mir.updateMatrixWorld();
    if (!lite || !turn2) { VP.multiplyMatrices(mir.projectionMatrix, mir.matrixWorldInverse); sea.visible = false; const rv = road.visible, lv = loupe.visible; road.visible = loupe.visible = false; gl.setRenderTarget(refl); gl.render(world, mir); sea.visible = true; road.visible = rv; loupe.visible = lv; } wire.visible = wv;
    gl.setRenderTarget(main); gl.render(world, cam);
    const L = U.uA.value.clone().lerp(U.uB.value, clamp(prog * 1.2));
    pD.uniforms.uK.value.x = 1.02 + L.x * .5; blit(pD, main, dn[0]); pD.uniforms.uK.value.x = 0;
    for (let i = 1; i < 6; i++) blit(pD, dn[i - 1], dn[i]);
    pU.uniforms.uK.value.x = 1; blit(pU, dn[5], up[4], dn[4]); for (let i = 3; i >= 0; i--) blit(pU, up[i + 1], up[i], dn[i]);
    if (pF.uniforms.uGl.value.some(g => g.z > 0)) { let from = main; for (const g of gb) { blit(pD, from, g.t); from = g.t; } pF.uniforms.tG.value = from.texture; }
    clip.set(DISC.x, DISC.y, DISC.z, 1).applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix);
    const sx = clip.x / clip.w * .5 + .5, sy = clip.y / clip.w * .5 + .5, vis = clip.w > 0 ? 1 : 0;
    pR.uniforms.uK.value.set(sx, sy, .75, 0); blit(pR, dn[1], ra[0]); pR.uniforms.uK.value.z = .28; blit(pR, ra[0], ra[1]);
    pF.uniforms.uK.value.set(.045 + L.y * .035, vis * (.05 + L.y * .11), 1.0 + L.y * .10, view.fade); blit(pF, main, null, up[0], ra[1]);
  }
  resize();
  // Panels are given in page pixels: [left, top, right, bottom]
  function glass(rects, tint, amount) { pF.uniforms.uGl.value.forEach((g, i) => { const r = rects[i]; r ? g.set((r[0] + r[2]) / 2, vh - (r[1] + r[3]) / 2, (r[2] - r[0]) / 2, (r[3] - r[1]) / 2) : g.set(0, 0, 0, 0); pF.uniforms.uGo.value[i] = r?.[4] ?? 1; }); pF.uniforms.uTint.value.set(...tint); pF.uniforms.uTA.value = amount; }
  return {
    pb, lens, glass, set blue(v) { U.uBlue.value = v; },
    slabs, view, dev, ex, own, cam, focus, setDev, resize, setMode, flip, press, ripple, pick, setHover, mouse, draw, step: frameStep,
    get front() { return front; }, get mode() { return mode; }, get portrait() { return portrait; }, get hover() { return hover; },
    set lite(v) { lite = v; }, get scale() { return scale; }, set scale(s) { scale = s; }, compile: () => gl.compile(world, cam)
  };
}
export { SITES, SPOT };
