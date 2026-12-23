// Shadeflip background: the toolbar button, the shortcut and the right-click
// menus. They all send the current tab a message; content.js does the work.
const api = globalThis.browser ?? globalThis.chrome;

// flip.css, with data-shadeflip swapped for the page's own random attribute.
let flipCSS;
const css = async (attr) => (await (flipCSS ??= fetch('flip.css').then((r) => r.text()))).replaceAll('data-shadeflip', attr);

async function send(tab, msg) {
  if (!tab?.id) return;
  try {
    return await api.tabs.sendMessage(tab.id, msg, { frameId: 0 });
  } catch {
    // Tab was open before Shadeflip was installed: inject, then try again.
    try {
      await api.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      return await api.tabs.sendMessage(tab.id, msg, { frameId: 0 });
    } catch {
      // Browser pages (settings, stores, PDFs) can't be changed by extensions.
    }
  }
}
const WANTS = ['light', 'dark', 'off'];
const toggle = (tab) => send(tab, { type: 'toggle' });

// --- the toolbar button ------------------------------------------------------

// A click opens the menu (popup.html) or, as before 2.0, flips the site. New
// installs start with the menu; with nothing stored, a click flips. While
// Shadeflip is off on all sites it opens the menu, which can turn it back on.
const POPUP = api.runtime.getURL('popup.html');
async function button() {
  const [{ click }, { paused }] = await Promise.all([api.storage.local.get('click'), api.storage.sync.get('paused')]);
  const menu = click === 'menu' || !!paused;
  await api.action.setPopup({ popup: menu ? POPUP : '' });
  return menu;
}
button();

// Fires only while no popup is set.
api.action.onClicked.addListener(async (tab) => {
  // The browser has just started and the popup wasn't back yet.
  if (await button()) return api.action.openPopup?.().catch(() => {});
  toggle(tab);
});

// The shortcut always flips, whatever a click does.
api.commands?.onCommand.addListener(async (command, tab) => {
  if (command !== 'flip') return;
  toggle(tab ?? (await api.tabs.query({ active: true, lastFocusedWindow: true }))[0]);
});

// --- settings for one tab ----------------------------------------------------

// "This tab only" and private windows: { host: want } per tab, in memory,
// gone when the tab closes. One change at a time, so none is lost.
let job = Promise.resolve();
const held = (tabId, change) => (job = job.then(async () => {
  const key = 't' + tabId;
  const sites = (await api.storage.session.get(key))[key] ?? {};
  if (!change) return sites;
  change(sites);
  await (Object.keys(sites).length ? api.storage.session.set({ [key]: sites }) : api.storage.session.remove(key));
}).catch(() => ({})));
api.tabs.onRemoved.addListener((tabId) => { job = job.then(() => api.storage.session.remove('t' + tabId)).catch(() => {}); });

api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // From the menu, for the tab it was opened on.
  if (msg?.type === 'send' && sender.url?.startsWith(api.runtime.getURL(''))) {
    send({ id: msg.tabId }, msg.msg).then((state) => sendResponse(state ?? null));
    return true;
  }
  if (!sender.tab || sender.frameId) return;
  // The browser says which site a message came from.
  let host;
  try { host = new URL(sender.url).hostname; } catch { return; }

  // A page is being flipped: add the flip rules.
  if (msg?.type === 'css') {
    if (!/^data-[a-z]{10}$/.test(msg.attr)) return;
    css(msg.attr)
      .then((text) => api.scripting.insertCSS({ target: { tabId: sender.tab.id, frameIds: [0] }, css: text }))
      .then(() => sendResponse(true), () => sendResponse(false));
    return true; // async response
  }

  if (msg?.type === 'held') {
    held(sender.tab.id).then((sites) => sendResponse(Object.hasOwn(sites, host) ? sites[host] : null));
    return true;
  }
  if (msg?.type === 'hold') {
    if (msg.want && !WANTS.includes(msg.want)) return;
    held(sender.tab.id, (sites) => {
      if (msg.want) sites[host] = msg.want;
      else delete sites[host];
    });
    return;
  }

  // Show what the site is set to on the toolbar button and in its tooltip.
  if (msg?.type !== 'state' || !WANTS.includes(msg.want)) return;
  const t = (key, subs) => api.i18n.getMessage(key, subs);
  const name = { off: t('stateOff') || 'Off', dark: t('stateDark') || 'Dark', light: t('stateLight') || 'Light' };
  const next = name[WANTS.includes(msg.next) ? msg.next : 'light'];
  const tabId = sender.tab.id;
  api.action.setIcon({ tabId, path: { 16: `icons/${msg.want}-16.png`, 32: `icons/${msg.want}-32.png` } });
  api.storage.local.get('click').then(({ click }) => api.action.setTitle({
    tabId,
    title: msg.unsaved
      ? t('tipUnsaved') || "Shadeflip: couldn't save this site. The list may be full (512 sites)."
      : msg.paused ? t('isOff') || 'Shadeflip is off.'
      : click === 'menu' ? `Shadeflip: ${host}, ${name[msg.want]}`
        : t('tipState', [host, name[msg.want], next])
          || `Shadeflip for: ${host} is ${name[msg.want]}. Click for ${next}.`,
  })).catch(() => {}); // the tab may be gone by now
  if (sender.tab.active) check(msg);
});

api.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
  if (reason === 'install') await api.storage.local.set({ click: 'menu', pageMenu: true });

  // Before 2.0 the shortcut was the browser's own "click the button" command.
  // The manifest gives both commands the same keys: Chrome then leaves them on
  // the click for people who had 1.x, and gives them to "flip" on new
  // installs. Without that, an update would take the shortcut away. Firefox
  // sets both, so clear the click there, moving any keys someone chose.
  if (api.commands?.update) {
    if (reason === 'update' && previousVersion?.startsWith('1.')) {
      const old = (await api.commands.getAll()).find((c) => c.name === '_execute_action')?.shortcut;
      await api.commands.update({ name: 'flip', shortcut: old ?? '' });
    }
    if (reason !== 'browser_update') await api.commands.update({ name: '_execute_action', shortcut: '' });
  }

  // Brightness notes are kept only for sites with their own setting. Drop
  // any that earlier versions saved for every site visited.
  const [sync, local] = await Promise.all([api.storage.sync.get(null), api.storage.local.get(null)]);
  const stale = Object.keys(local).filter((k) => k.startsWith('c:') && !(('s:' + k.slice(2)) in sync));
  api.storage.local.remove([...stale, 'attr']); // attr: a 1.0.2 test build's name
  // Off means something only against "all websites light" or "dark".
  if (!sync.mode || sync.mode === 'off') {
    api.storage.sync.remove(Object.keys(sync).filter((k) => k.startsWith('s:') && sync[k] === 'off'));
  }

  menu();
});

// --- right-click menus ---------------------------------------------------------

// The same choices on the toolbar button ("b:") and on pages ("p:"), where
// the browser puts them under one Shadeflip item. Made again at each browser
// start so they follow a change of browser language.
// The store this copy came from. ui.js has the same.
const RATE = POPUP.startsWith('moz-extension:')
  ? 'https://addons.mozilla.org/firefox/addon/shadeflip/reviews/'
  : 'https://chromewebstore.google.com/detail/shadeflip/nbdfmpknchaboakjefemnlkfffjohkjk/reviews';
const WEB = ['http://*/*', 'https://*/*'];
let menuJob = Promise.resolve();
function menu() {
  if (!api.contextMenus) return; // Firefox for Android has no menus
  // One at a time: install and startup can both fire.
  menuJob = menuJob.then(async () => {
    const t = (key, or) => api.i18n.getMessage(key) || or;
    const { pageMenu } = await api.storage.local.get('pageMenu');
    await api.contextMenus.removeAll();
    const add = (item) => api.contextMenus.create(item, () => api.runtime.lastError);
    for (const p of pageMenu ? ['b', 'p'] : ['b']) {
      const at = p === 'b' ? { contexts: ['action'] } : { contexts: ['page'], documentUrlPatterns: WEB, parentId: 'p' };
      if (p === 'p') add({ id: 'p', title: 'Shadeflip', contexts: ['page'], documentUrlPatterns: WEB });
      const names = [t('stateLight', 'Light'), t('stateDark', 'Dark'), t('stateOff', 'Off')];
      WANTS.forEach((want, i) => add({ ...at, id: `${p}:${want}`, type: 'radio', title: names[i], checked: want === 'off' }));
      add({ ...at, id: `${p}:level`, title: t('darkness', 'Darkness'), enabled: false });
      const levels = [t('levelBlack', 'Black'), t('levelDim', 'Dim'), t('levelSoft', 'Soft')];
      levels.forEach((title, i) => add({ ...at, id: `${p}:${i}`, type: 'radio', title, parentId: `${p}:level`, checked: !i }));
      if (p === 'p') {
        add({ ...at, id: 'line', type: 'separator' });
        add({ ...at, id: 'p:options', title: t('settings', 'Settings') });
        add({ ...at, id: 'p:rate', title: t('optRateLink', 'Rate Shadeflip') });
      }
    }
    add({ id: 'options', title: t('optTitle', 'Shadeflip settings'), contexts: ['action'] });
    add({ id: 'rate', title: t('optRateLink', 'Rate Shadeflip'), contexts: ['action'] });
  }).then(ask, () => {});
}

// Tick what the tab in front is set to.
function check({ want = 'off', flipped = false, level = 0, paused = false }) {
  if (!api.contextMenus) return;
  menuJob = menuJob.then(async () => {
    const { pageMenu } = await api.storage.local.get('pageMenu');
    const set = (id, change) => Promise.resolve(api.contextMenus.update(id, change)).catch(() => {});
    for (const p of pageMenu ? ['b', 'p'] : ['b']) {
      await Promise.all([
        ...WANTS.map((w) => set(`${p}:${w}`, { checked: w === want, enabled: !paused })),
        ...[0, 1, 2].map((l) => set(`${p}:${l}`, { checked: l === level })),
        set(`${p}:level`, { enabled: want === 'dark' && flipped }),
      ]);
    }
  }).catch(() => {});
}
async function ask() {
  const [tab] = await api.tabs.query({ active: true, lastFocusedWindow: true });
  if (tab) check(await api.tabs.sendMessage(tab.id, { type: 'get' }, { frameId: 0 }).catch(() => null) ?? {});
}

api.runtime.onStartup.addListener(menu);
if (api.contextMenus) {
  api.tabs.onActivated.addListener(ask);
  api.windows?.onFocusChanged.addListener((id) => { if (id !== api.windows.WINDOW_ID_NONE) ask(); });
  api.contextMenus.onClicked.addListener(async (info, tab) => {
    const id = String(info.menuItemId);
    const pick = id.replace(/^[bp]:/, '');
    if (pick === 'options') return api.runtime.openOptionsPage();
    if (pick === 'rate') return api.tabs.create({ url: RATE });
    if (WANTS.includes(pick)) await send(tab, { type: 'set', want: pick });
    else await api.storage.sync.set({ level: +pick });
    ask(); // the browser has ticked the item even where nothing could change
  });
}
api.storage.onChanged.addListener((changes, area) => {
  if (area === 'sync' && 'paused' in changes) {
    button();
    ask();
  }
  if (area !== 'local') return;
  if ('click' in changes) button();
  if ('pageMenu' in changes) menu();
});
