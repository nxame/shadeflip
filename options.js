const setMode = choices('mode', (mode) => api.storage.sync.set({ mode }));
const setLevel = choices('level', (v) => api.storage.sync.set({ level: +v }));
const setClick = choices('click', (click) => api.storage.local.set({ click }));
const setPageMenu = choices('page-menu', (v) => api.storage.local.set({ pageMenu: v === 'true' }));
let newWant = 'dark';
const setNew = choices('new-want', (v) => setNew(newWant = v));
setNew(newWant);
$('page-menu-section').hidden = !api.contextMenus; // Firefox for Android

let mode = 'off';
const scene = eclipse({
  canvas: $('sky'),
  disc: $('disc'),
  onPick: (want) => api.storage.sync.set({ mode: want }),
  onStep: () => api.storage.sync.set({ mode: WANTS[(WANTS.indexOf(mode) + 1) % 3] }),
});

const LABELS = { light: t('stateLight') || 'Light', dark: t('stateDark') || 'Dark', off: t('stateOff') || 'Off' };
const MODES = {
  light: t('optModeLight') || 'Light everywhere',
  dark: t('optModeDark') || 'Dark everywhere',
  off: t('optModeOff') || 'Off: leave sites as they are',
};
{
  // The sentence around the key combination; the keys go where $1 is.
  const [before, after] = (t('optShortcutText', '\u0001') || '').split('\u0001');
  if (after !== undefined) $('shortcut-text').replaceChildren(before, $('shortcut'), after);
}
$('version').textContent = `Shadeflip ${api.runtime.getManifest().version}`;

function row(key, value) {
  const li = document.createElement('li');
  const host = Object.assign(document.createElement('span'), { textContent: key.slice(2) });
  const pick = Object.assign(document.createElement('div'), { className: 'pick dots', role: 'group', ariaLabel: key.slice(2) });
  for (const want of WANTS) {
    const b = Object.assign(document.createElement('button'), { ariaPressed: want === value });
    b.dataset.v = want;
    b.append(Object.assign(document.createElement('span'), { textContent: LABELS[want] }));
    b.onclick = () => api.storage.sync.set({ [key]: want });
    pick.append(b);
  }
  const remove = Object.assign(document.createElement('button'), { textContent: t('optRemove') || 'Remove' });
  remove.onclick = () => {
    api.storage.sync.remove(key);
    api.storage.local.remove('c:' + key.slice(2));
  };
  li.append(host, pick, remove);
  return li;
}

async function render() {
  const [all, local] = await Promise.all([api.storage.sync.get(null), api.storage.local.get(['click', 'pageMenu'])]);
  mode = WANTS.includes(all.mode) ? all.mode : 'off';
  const level = [0, 1, 2].includes(all.level) ? all.level : 0;
  document.body.dataset.s = mode;
  scene(mode, level);
  setMode(mode);
  $('mode-text').textContent = MODES[mode];
  setLevel(level);
  setClick(local.click === 'menu' ? 'menu' : 'flip');
  setPageMenu(!!local.pageMenu);

  // Redrawing the list must not lose the keyboard's place in it.
  const list = $('sites');
  const at = [...list.querySelectorAll('button')].indexOf(document.activeElement);
  list.replaceChildren(...Object.keys(all).filter((k) => k.startsWith('s:')).sort().map((k) => row(k, all[k])));
  if (at >= 0) list.querySelectorAll('button')[at]?.focus();
  showKeys($('shortcut'));
}

$('add').onsubmit = (e) => {
  e.preventDefault();
  let host = $('new-host').value.trim().toLowerCase();
  try { host = new URL(host.includes('://') ? host : 'https://' + host).hostname; } catch { return; }
  if (!host) return;
  api.storage.sync.set({ ['s:' + host]: newWant }).then(() => {
    $('new-host').value = '';
    $('add-error').hidden = true;
  }, () => {
    $('add-error').hidden = false;
  });
};

$('shortcuts').onclick = async (e) => {
  e.preventDefault();
  if (api.commands?.openShortcutSettings) return api.commands.openShortcutSettings();
  if (!globalThis.browser) return api.tabs.create({ url: 'chrome://extensions/shortcuts' });
  $('shortcut-help').textContent = t('optShortcutHelp')
    || 'Open about:addons, click the gear icon, then "Manage Extension Shortcuts".';
  $('shortcut-help').hidden = false;
};
addEventListener('focus', () => showKeys($('shortcut'))); // back from changing it

// The rating link goes to the store this copy came from.
if (api.runtime.getURL('').startsWith('moz-extension:')) {
  $('rate').href = 'https://addons.mozilla.org/firefox/addon/shadeflip/reviews/';
}

api.storage.onChanged.addListener((_, area) => (area === 'sync' || area === 'local') && render());
render();
