// Shared by the menu (popup.html) and the settings page (options.html).
const api = globalThis.browser ?? globalThis.chrome;
const $ = (id) => document.getElementById(id);

// Text comes from _locales in the browser's language; the English in the
// HTML stays if a string is missing.
const t = (key, subs) => api.i18n.getMessage(key, subs);
document.documentElement.lang = t('lang') || 'en';
for (const el of document.querySelectorAll('[data-i18n]')) {
  const text = t(el.dataset.i18n);
  if (text) el.textContent = text;
}
for (const el of document.querySelectorAll('[data-i18n-label]')) {
  const text = t(el.dataset.i18nLabel);
  if (text) el.ariaLabel = text;
}
// Our font has Western European letters only. Other languages get the
// system's font throughout, so no word mixes two.
document.documentElement.classList.toggle('archivo', !/[^\0-ÿ–‘’“”„…]/.test(document.body.textContent));

const WANTS = ['light', 'dark', 'off'];

// A row of buttons, <button data-v="...">, of which one is picked.
function choices(id, onPick) {
  const buttons = [...$(id).querySelectorAll('[data-v]')];
  for (const b of buttons) b.onclick = () => onPick(b.dataset.v);
  return (value, disabled = false) => {
    for (const b of buttons) {
      b.ariaPressed = b.dataset.v === String(value);
      b.disabled = disabled;
    }
  };
}

// The shortcut as key caps, as the browser has it now. Browsers report Mac
// shortcuts with other platforms' key names, or as symbols without a "+".
const mac = /^(Mac|iP)/.test(navigator.userAgentData?.platform ?? navigator.platform);
const SYMBOLS = { Alt: '⌥', Option: '⌥', Shift: '⇧', Command: '⌘', Ctrl: '⌘', MacCtrl: '⌃' };
async function showKeys(el) {
  const [cmds, { click }] = await Promise.all([api.commands?.getAll() ?? [], api.storage.local.get('click')]);
  const key = (name) => cmds.find((c) => c.name === name)?.shortcut;
  // Someone who chose their own keys before 2.0 may have them on the button.
  const text = key('flip') || (click !== 'menu' && key('_execute_action')) || '';
  const keys = text.split('+').flatMap((k) => k.match(/[⌃⌥⇧⌘]|[^⌃⌥⇧⌘]+/g) ?? []);
  el.replaceChildren(...keys.map((k) => Object.assign(document.createElement('kbd'), { textContent: (mac && SYMBOLS[k]) || k })));
  if (!keys.length) el.textContent = t('optShortcutNotSet') || 'not set';
}

// "Light", "Dark" and "Off" are long words in some languages: one size for
// all three, small enough for the longest.
function fitModes(el) {
  const buttons = [...el.querySelectorAll('button')];
  for (const b of buttons) Object.assign(b.style, { fontSize: '', fontWeight: 720 }); // measure the picked, wider weight
  let size = parseFloat(getComputedStyle(buttons[0]).fontSize);
  while (size > 13 && buttons.some((b) => b.scrollWidth > b.clientWidth)) {
    size--;
    for (const b of buttons) b.style.fontSize = size + 'px';
  }
  for (const b of buttons) b.style.fontWeight = '';
}
for (const el of document.querySelectorAll('.modes')) {
  const fit = () => fitModes(el);
  fit();
  document.fonts.ready.then(fit);
  addEventListener('resize', fit);
}
