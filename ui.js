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

// Chrome has `browser` too these days, so that can't tell the two apart.
const firefox = api.runtime.getURL('').startsWith('moz-extension:');
// The rating link goes to the store this copy came from. background.js has
// the same.
$('rate').href = firefox
  ? 'https://addons.mozilla.org/firefox/addon/shadeflip/reviews/'
  : 'https://chromewebstore.google.com/detail/shadeflip/nbdfmpknchaboakjefemnlkfffjohkjk/reviews';

// The browser can keep Shadeflip off some or all sites. Has it access there?
const allowed = (origin) => api.permissions.contains({ origins: [origin] }).catch(() => true);
$('allow').onclick = () => api.permissions.request({ origins: ['<all_urls>'] }).catch(() => {});

const WANTS = ['light', 'dark', 'off'];

// A row of buttons, <button data-v="...">, of which one is picked.
function choices(id, onPick) {
  const buttons = [...$(id).querySelectorAll('[data-v]')];
  for (const b of buttons) b.onclick = () => onPick(b.dataset.v);
  // `why`: grayed out, but a click still says why.
  return (value, disabled = false, why = false) => {
    for (const b of buttons) {
      b.ariaPressed = b.dataset.v === String(value);
      b.disabled = disabled;
      b.ariaDisabled = why;
    }
  };
}

// The shortcut as key caps, as the browser has it now. Browsers report Mac
// shortcuts with other platforms' key names, or as symbols without a "+".
const mac = /^(Mac|iP)/.test(navigator.userAgentData?.platform ?? navigator.platform);
const SYMBOLS = { Alt: '⌥', Option: '⌥', Shift: '⇧', Command: '⌘', Ctrl: '⌘', MacCtrl: '⌃' };
async function showKeys(el) {
  const cmds = await api.commands?.getAll() ?? [];
  const text = cmds.find((c) => c.name === 'flip')?.shortcut ?? '';
  const keys = text.split('+').flatMap((k) => k.match(/[⌃⌥⇧⌘]|[^⌃⌥⇧⌘]+/g) ?? []);
  el.replaceChildren(...keys.map((k) => Object.assign(document.createElement('kbd'), { textContent: (mac && SYMBOLS[k]) || k })));
  if (!keys.length) el.textContent = t('optShortcutNotSet') || 'not set';
  return !!keys.length;
}

// The browser's own page for changing it. False: this browser has no way there.
async function openShortcuts() {
  if (api.commands?.openShortcutSettings) await api.commands.openShortcutSettings();
  else if (!firefox) await api.tabs.create({ url: 'chrome://extensions/shortcuts' });
  else return false;
  return true;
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
