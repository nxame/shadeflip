const setLevel = choices('level', (v) => api.storage.sync.set({ level: +v }));
const setClick = choices('click', (click) => api.storage.local.set({ click }));
$('page-menu-section').hidden = !api.contextMenus; // Firefox for Android

let mode = 'off';
async function pickMode(want) {
  await api.storage.sync.set({ mode: want });
  if (want !== 'off') return;
  // Off entries only hold out against "all websites light" or "dark".
  const all = await api.storage.sync.get(null);
  api.storage.sync.remove(Object.keys(all).filter((k) => k.startsWith('s:') && all[k] === 'off'));
}
const setMode = choices('mode', pickMode);
const scene = eclipse({
  canvas: $('sky'),
  disc: $('disc'),
  onPick: pickMode,
  onStep: () => pickMode(WANTS[(WANTS.indexOf(mode) + 1) % 3]),
});

let newWant = 'dark';
const setNew = choices('new-want', (v) => setNew(newWant = v));
setNew(newWant);

const LABELS = { light: t('stateLight') || 'Light', dark: t('stateDark') || 'Dark', off: t('stateOff') || 'Off' };
const ON = t('stateOn') || 'On';
const MODES = {
  light: t('globalLight') || 'Turns all websites light, except the sites below.',
  dark: t('globalDark') || 'Turns all websites dark, except the sites below.',
  off: t('globalNone') || 'Shadeflip changes only the sites below.',
};
$('follow').textContent = t('optFollow', '@theadriannoel') || 'Follow @theadriannoel';
$('version').textContent = `Shadeflip ${api.runtime.getManifest().version}`;

$('power').onclick = () => ($('power').ariaChecked === 'true' ? api.storage.sync.set({ paused: true }) : api.storage.sync.remove('paused'));
$('page-menu').onclick = () => api.storage.local.set({ pageMenu: $('page-menu').ariaChecked !== 'true' });

const el = (tag, props, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

function row(key, value) {
  const name = key.slice(2);
  const pick = el('div', { className: 'seg', role: 'group', ariaLabel: name });
  for (const want of WANTS) {
    if (want === 'off' && mode === 'off') continue; // already so without an entry
    const b = el('button', { ariaPressed: want === value, textContent: LABELS[want] });
    b.dataset.v = want;
    b.onclick = () => api.storage.sync.set({ [key]: want });
    pick.append(b);
  }
  const remove = el('button', { className: 'x', textContent: '×', title: t('optRemove') || 'Remove', ariaLabel: `${t('optRemove') || 'Remove'}: ${name}` });
  remove.onclick = () => {
    api.storage.sync.remove(key);
    api.storage.local.remove('c:' + name);
  };
  const host = el('span', { className: 'host' }, name);
  if (value === 'off') host.append(el('small', { textContent: t('noteOff') || 'Shadeflip leaves this site alone.' }));
  const li = el('li', {}, el('span', { className: 'dot' }), host, pick, remove);
  li.dataset.w = value;
  return li;
}

async function render() {
  const [all, local] = await Promise.all([api.storage.sync.get(null), api.storage.local.get(['click', 'pageMenu'])]);
  mode = WANTS.includes(all.mode) ? all.mode : 'off';
  const level = [0, 1, 2].includes(all.level) ? all.level : 0;
  const on = !all.paused;
  document.body.dataset.s = on ? mode : 'off';
  document.body.classList.toggle('paused', !on);
  scene(on ? mode : 'off', level);
  $('power').ariaChecked = on;
  $('power-text').textContent = on ? t('isOn') || 'Shadeflip is on.' : t('isOff') || 'Shadeflip is off.';
  setMode(mode, !on);
  $('disc').disabled = !on;
  $('mode-text').textContent = MODES[mode];
  setLevel(level);
  setClick(local.click === 'menu' ? 'menu' : 'flip');
  $('page-menu').ariaChecked = !!local.pageMenu;
  $('page-menu-text').textContent = local.pageMenu ? ON : LABELS.off;

  $('site-text').textContent = mode === 'off' ? '' : t('siteHelp') || 'These sites ignore the global setting.';
  $('new-want').querySelector('[data-v=off]').hidden = mode === 'off';
  if (mode === 'off' && newWant === 'off') setNew(newWant = 'dark');

  // Redrawing the list must not lose the keyboard's place in it.
  const list = $('sites');
  const at = [...list.querySelectorAll('button')].indexOf(document.activeElement);
  const sites = Object.keys(all).filter((k) => k.startsWith('s:') && !(mode === 'off' && all[k] === 'off')).sort();
  $('count').textContent = sites.length;
  list.replaceChildren(...sites.map((k) => row(k, all[k])));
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

api.storage.onChanged.addListener((_, area) => (area === 'sync' || area === 'local') && render());
render();
