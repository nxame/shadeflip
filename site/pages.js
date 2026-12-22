// The seven sample websites, drawn on canvas once in light and once in dark.
export const SITES = [
  { host: 'news.example.com', kind: 'news' },
  { host: 'mail.example.com', kind: 'mail' },
  { host: 'docs.example.com', kind: 'docs' },
  { host: 'shop.example.com', kind: 'shop' },
  { host: 'video.example.com', kind: 'video' },
  { host: 'maps.example.com', kind: 'maps' },
  { host: 'code.example.com', kind: 'code' }
];
export const W = 1280, H = 800; // the shape of a browser window
// The window buttons look like the ones on the visitor's own computer
const SYS = navigator.userAgentData?.platform || navigator.platform || navigator.userAgent;
export const OS = /Mac|iP(hone|ad|od)/i.test(SYS) ? 'mac' : /Win/i.test(SYS) ? 'win' : 'linux';
const L = { bg: '#ffffff', fg: '#17181c', mute: '#8b8d96', line: '#e5e5ea', soft: '#f1f2f5', bar: '#e9eaee', a: '#c22f22', b: '#2452d6' };
const D = { bg: '#0e1118', fg: '#eceef4', mute: '#7b8090', line: '#242936', soft: '#181d28', bar: '#1c212d', a: '#ff7a66', b: '#86a5ff' };
const F = (px, w = 600) => `${w} ${px}px Archivo, system-ui, sans-serif`;

export function photo(g, x, y, w, h, k = 0) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, Math.min(14, w / 12)); g.clip();
  const sky = [['#1d3f8f', '#f08a4b', '#ffd79a'], ['#2f7fc1', '#9fd3e8', '#f4f1d8'], ['#3a1f5c', '#c9486b', '#ffb37a']][k % 3];
  let q = g.createLinearGradient(0, y, 0, y + h); sky.forEach((c, i) => q.addColorStop(i * .36, c)); g.fillStyle = q; g.fillRect(x, y, w, h);
  g.fillStyle = '#fff3d0'; g.beginPath(); g.arc(x + w * .64, y + h * .52, h * .11, 0, 7); g.fill();
  const hill = (base, amp, c, s) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + h); for (let i = 0; i <= 40; i++) { const u = i / 40; g.lineTo(x + w * u, y + h * (base - amp * Math.abs(Math.sin(u * 5.3 + s) * .7 + Math.sin(u * 13 + s * 2) * .3))); } g.lineTo(x + w, y + h); g.fill(); };
  hill(.78, .3, '#7d5a78', k); hill(.86, .24, '#3b3f68', k + 2); hill(1, .22, '#161d3a', k + 4);
  g.restore();
}
const lines = (g, P, x, y, w, n, gap = 26, th = 10) => { g.fillStyle = P.mute; for (let i = 0; i < n; i++) { g.beginPath(); g.roundRect(x, y + i * gap, w * (i === n - 1 ? .58 : .93 + .07 * Math.sin(i * 9)), th, 5); g.fill(); } };
const box = (g, c, x, y, w, h, r = 12) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const text = (g, c, s, x, y, px, w) => { g.fillStyle = c; g.font = F(px, w); g.fillText(s, x, y); };

const draw = {
  news(g, P) {
    text(g, P.a, 'The Example Times', 60, 146, 34, 800); box(g, P.line, 60, 172, W - 120, 2, 0);
    text(g, P.fg, 'Why screens', 60, 262, 68, 750); text(g, P.fg, 'feel brighter', 60, 336, 68, 750); text(g, P.fg, 'at night', 60, 410, 68, 750);
    lines(g, P, 60, 460, 500, 10, 30); photo(g, 620, 210, 600, 380, 0); lines(g, P, 620, 624, 600, 5, 30);
  },
  mail(g, P) {
    box(g, P.soft, 0, 72, 250, H, 0); box(g, P.b, 36, 108, 150, 54, 27); text(g, P.bg, 'Write', 76, 145, 27, 700);
    ['Inbox', 'Starred', 'Sent', 'Drafts'].forEach((s, i) => text(g, i ? P.mute : P.fg, s, 40, 226 + i * 50, 26, i ? 500 : 750));
    ['Team lunch', 'Your invoice', 'Photos from Oslo', 'Train tickets', 'Weekly notes', 'Book club', 'Parcel update'].forEach((s, i) => {
      const y = 92 + i * 98; if (i === 1) box(g, P.soft, 270, y, W - 290, 90);
      g.fillStyle = [P.a, P.b, P.mute][i % 3]; g.beginPath(); g.arc(326, y + 45, 25, 0, 7); g.fill();
      text(g, P.fg, s, 376, y + 54, 28, i < 3 ? 750 : 500); box(g, P.mute, 690, y + 40, 380 + 120 * Math.sin(i * 5), 10, 5);
    });
  },
  docs(g, P) {
    box(g, P.soft, 0, 72, 280, H, 0); for (let i = 0; i < 12; i++) box(g, i === 2 ? P.b : P.mute, 44, 126 + i * 50, 130 + 50 * Math.sin(i * 4), 12, 6);
    text(g, P.fg, 'Getting started', 340, 170, 54, 750); lines(g, P, 340, 206, 860, 4, 30);
    box(g, P.soft, 340, 346, 860, 180); for (let i = 0; i < 4; i++) box(g, [P.a, P.b, P.fg, P.mute][i], 376 + (i % 3) * 28, 382 + i * 34, 300 + 130 * Math.sin(i * 3), 12, 6);
    text(g, P.fg, 'Settings', 340, 600, 40, 750); lines(g, P, 340, 634, 860, 5, 30);
  },
  shop(g, P) {
    text(g, P.fg, 'Shop', 60, 156, 54, 800); text(g, P.mute, 'Cart 2', W - 150, 150, 28, 600);
    for (let i = 0; i < 6; i++) { const x = 60 + (i % 3) * 396, y = 190 + (i >> 1 > 0 && i > 2 ? 306 : 0); photo(g, x, y, 368, 210, i + 1); box(g, P.fg, x, y + 230, 200, 14, 6); text(g, P.b, ['$24', '$58', '$12', '$36', '$19', '$44'][i], x, y + 280, 28, 750); }
  },
  video(g, P) {
    photo(g, 40, 104, 820, 462, 2); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(410, 285); g.lineTo(500, 335); g.lineTo(410, 385); g.fill();
    box(g, P.a, 40, 560, 380, 8, 0); text(g, P.fg, 'A night on the fjord', 40, 636, 44, 750); lines(g, P, 40, 668, 760, 3, 30);
    for (let i = 0; i < 5; i++) { photo(g, 900, 104 + i * 136, 190, 112, i); lines(g, P, 1110, 126 + i * 136, 130, 3); }
  },
  maps(g, P) {
    const dark = P === D; g.fillStyle = dark ? '#151b27' : '#eef0e8'; g.fillRect(0, 72, W, H);
    g.fillStyle = dark ? '#173057' : '#a9d3ee'; g.beginPath(); g.moveTo(0, 520); g.bezierCurveTo(420, 400, 700, 700, W, 470); g.lineTo(W, 680); g.bezierCurveTo(760, 860, 430, 580, 0, 690); g.fill();
    box(g, dark ? '#1c3329' : '#cbe4bd', 820, 130, 330, 230, 46);
    g.strokeStyle = dark ? '#39435a' : '#ffffff'; g.lineCap = 'round'; [[0, 260, W, 330, 26], [330, 72, 470, H, 26], [0, 440, W, 400, 14], [720, 72, 640, H, 14], [1040, 72, 1110, H, 14]].forEach(([a, b, c, d, w]) => { g.lineWidth = w; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });
    g.strokeStyle = P.b; g.lineWidth = 13; g.beginPath(); g.moveTo(450, 720); g.lineTo(368, 282); g.lineTo(880, 309); g.stroke();
    g.fillStyle = P.a; g.beginPath(); g.arc(880, 268, 38, 0, 7); g.moveTo(844, 280); g.lineTo(880, 340); g.lineTo(916, 280); g.fill();
    box(g, P.bg, 40, 104, 480, 78, 39); text(g, P.mute, 'Search the map', 82, 153, 29, 500);
  },
  code(g, P) {
    box(g, P.soft, 0, 72, 250, H, 0); for (let i = 0; i < 12; i++) box(g, i === 3 ? P.b : P.mute, 36 + (i % 4 ? 26 : 0), 122 + i * 48, 110 + 40 * Math.sin(i * 4), 12, 6);
    text(g, P.b, 'example / project', 300, 140, 34, 700); box(g, P.line, 300, 166, W - 340, 2, 0);
    for (let i = 0; i < 19; i++) { const ind = [0, 1, 2, 2, 1, 0, 0, 1, 2, 3, 3, 2, 1][i % 13] * 44, q = 130 + 90 * Math.abs(Math.sin(i * 3)); box(g, P.line, 300, 200 + i * 31, 24, 11, 5); box(g, [P.fg, P.a, P.b, P.mute][(i * 7) % 4], 360 + ind, 200 + i * 31, q, 13, 6); box(g, P.mute, 384 + ind + q, 200 + i * 31, 120 + 260 * Math.abs(Math.cos(i * 5)), 13, 6); }
  }
};
function bar(g, P, host) {
  g.fillStyle = P.bar; g.fillRect(0, 0, W, 72); g.lineCap = 'round';
  if (OS === 'mac') [['#ff5f57', '#e0443e'], ['#febc2e', '#d99e1f'], ['#28c840', '#1aab29']].forEach(([c, e], n) => { g.fillStyle = c; g.strokeStyle = e; g.lineWidth = 2; g.beginPath(); g.arc(42 + n * 42, 36, 14, 0, 7); g.fill(); g.stroke(); });
  else ['min', 'max', 'close'].forEach((k, n) => {
    const win = OS === 'win', x = W - (win ? 206 - n * 80 : 142 - n * 50), y = 36, s = win ? 11 : 7;
    if (!win) box(g, P.line, x - 18, y - 18, 36, 36, 18);
    g.strokeStyle = P.fg; g.lineWidth = win ? 2.6 : 3; g.beginPath();
    if (k === 'min') { g.moveTo(x - s, win ? y : y + 5); g.lineTo(x + s, win ? y : y + 5); }
    if (k === 'close') { g.moveTo(x - s, y - s); g.lineTo(x + s, y + s); g.moveTo(x + s, y - s); g.lineTo(x - s, y + s); }
    if (k === 'max') { if (win) { g.roundRect(x - s, y - s + 5, 2 * s - 5, 2 * s - 5, 3); g.moveTo(x - s + 5, y - s); g.lineTo(x + s - 2, y - s); g.arcTo(x + s, y - s, x + s, y - s + 2, 2); g.lineTo(x + s, y + s - 5); } else g.rect(x - s, y - s, 2 * s, 2 * s); }
    g.stroke();
  });
  box(g, P.bg, 330, 13, 620, 46, 14); g.textAlign = 'center'; text(g, P.fg, host, 640, 45, 25, 560); g.textAlign = 'left';
}
export function page(i, dark) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), P = dark ? D : L;
  g.fillStyle = P.bg; g.fillRect(0, 0, W, H); draw[SITES[i].kind](g, P);
  bar(g, P, SITES[i].host);
  return c;
}
// Two layers of one article, for the "how it darkens" scene: text only, on transparent.
export function article(dark) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const P = dark ? { fg: '#f2f2f2', mute: '#8d8d8d', a: '#ff9d92' } : { fg: '#0d0d0d', mute: '#727272', a: '#c22f22' };
  g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 36); g.clip(); bar(g, dark ? D : L, SITES[0].host); g.restore();
  text(g, P.a, 'The Example Times', 70, 142, 36, 800);
  text(g, P.fg, 'Why screens', 70, 250, 72, 750); text(g, P.fg, 'feel brighter', 70, 330, 72, 750); text(g, P.fg, 'at night', 70, 410, 72, 750); lines(g, P, 70, 466, 480, 9, 33);
  return c;
}
export function photoCanvas(inverted) {
  const c = document.createElement('canvas'); c.width = 608; c.height = 320; const g = c.getContext('2d');
  if (inverted) { const s = photoCanvas(false); g.filter = 'invert(1) hue-rotate(180deg)'; g.drawImage(s, 0, 0); return c; }
  photo(g, 0, 0, 608, 320, 0); return c;
}
export function label(lines, w = 512, h = 512, px = 200, color = '#fff') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((s, i) => { g.fillStyle = color; g.font = F(Array.isArray(px) ? px[i] : px, 600); g.fillText(s, w / 2, h / 2 + (i - (lines.length - 1) / 2) * (Array.isArray(px) ? px[0] : px) * 1.35); });
  return c;
}
