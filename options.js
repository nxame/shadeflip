const api = globalThis.browser ?? globalThis.chrome;
const $ = (id) => document.getElementById(id);
// Text comes from _locales in the browser's language; the English in
// options.html stays if a string is missing.
const t = (key, subs) => api.i18n.getMessage(key, subs);
document.documentElement.lang = t('lang') || 'en';
for (const el of document.querySelectorAll('[data-i18n]')) {
  const text = t(el.dataset.i18n);
  if (text) el.textContent = text;
}
{
  // The sentence around the key combination; the keys go where $1 is.
  const [before, after] = (t('optShortcutText', '\u0001') || '').split('\u0001');
  if (after !== undefined) $('shortcut-text').replaceChildren(before, $('shortcut'), after);
}
const LABELS = { dark: t('stateDark') || 'Dark', light: t('stateLight') || 'Light', off: t('stateOff') || 'Off' };

function select(value, onChange) {
  const s = document.createElement('select');
  for (const [v, label] of Object.entries(LABELS)) s.add(new Option(label, v, false, v === value));
  s.onchange = () => onChange(s.value);
  return s;
}

async function render() {
  const all = await api.storage.sync.get(null);
  for (const r of document.getElementsByName('mode')) r.checked = r.value === (all.mode ?? 'off');

  const rows = Object.keys(all).filter((k) => k.startsWith('s:')).sort().map((key) => {
    const tr = document.createElement('tr');
    const remove = Object.assign(document.createElement('button'), { textContent: t('optRemove') || 'Remove' });
    remove.onclick = () => {
      api.storage.sync.remove(key);
      api.storage.local.remove('c:' + key.slice(2));
    };
    tr.append(document.createElement('td'), document.createElement('td'), document.createElement('td'));
    tr.cells[0].textContent = key.slice(2);
    tr.cells[1].append(select(all[key], (v) => api.storage.sync.set({ [key]: v })));
    tr.cells[2].append(remove);
    return tr;
  });
  $('sites').replaceChildren(...rows);
}

for (const r of document.getElementsByName('mode')) {
  r.onchange = () => api.storage.sync.set({ mode: r.value });
}

$('add').onclick = () => {
  let host = $('new-host').value.trim().toLowerCase();
  try { host = new URL(host.includes('://') ? host : 'https://' + host).hostname; } catch { return; }
  if (!host) return;
  api.storage.sync.set({ ['s:' + host]: $('new-want').value }).then(() => {
    $('new-host').value = '';
    $('add-error').hidden = true;
  }, () => {
    $('add-error').hidden = false;
  });
};
$('new-host').onkeydown = (e) => e.key === 'Enter' && $('add').click();

$('shortcuts').onclick = async (e) => {
  e.preventDefault();
  if (api.commands?.openShortcutSettings) return api.commands.openShortcutSettings();
  if (!globalThis.browser) return api.tabs.create({ url: 'chrome://extensions/shortcuts' });
  $('shortcut-help').textContent = t('optShortcutHelp')
    || 'Open about:addons, click the gear icon, then "Manage Extension Shortcuts".';
  $('shortcut-help').hidden = false;
};

// Browsers report Mac shortcuts with other platforms' key names.
const mac = /^(Mac|iP)/.test(navigator.userAgentData?.platform ?? navigator.platform);
const keys = (s) => (mac ? s.replace('MacCtrl', 'Control').replace('Alt', 'Option') : s);
$('shortcut').textContent = keys($('shortcut').textContent);
(api.commands?.getAll() ?? Promise.resolve([])).then((cmds) => {
  const key = cmds.find((c) => c.name === '_execute_action')?.shortcut;
  $('shortcut').textContent = key ? keys(key) : (t('optShortcutNotSet') || 'not set');
});

// The rating link goes to the store this copy came from.
if (api.runtime.getURL('').startsWith('moz-extension:')) {
  $('rate').href = 'https://addons.mozilla.org/firefox/addon/shadeflip/reviews/';
}

api.storage.onChanged.addListener((_, area) => area === 'sync' && render());
render();
