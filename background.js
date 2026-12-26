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

// --- triggers and actions ----------------------------------------------------

// What Shadeflip can do, and what starts it. To give a trigger another action,
// change its name in TRIGGERS; nothing else has to change.
const ACTIONS = {
  theme: (tab) => send(tab, { type: 'toggle' }),
  popup: () => {
    api.action.setPopup({ popup: 'popup.html' });
    return api.action.openPopup().catch(() => {}).then(setClick);
  },
};
const TRIGGERS = {
  click: 'popup',
  shortcut: 'theme',
};
const run = (trigger, tab) => ACTIONS[TRIGGERS[trigger]](tab);

// The shortcut is a command of its own, "flip" in the manifest.
api.commands?.onCommand.addListener((command, tab) => { if (command === 'flip') run('shortcut', tab); });

// With a popup set, the browser opens it on a click by itself. Without one, the
// click comes to onClicked.
const setClick = () => api.action.setPopup({ popup: TRIGGERS.click === 'popup' ? 'popup.html' : '' });
api.action.onClicked.addListener((tab) => run('click', tab));
setClick();

// --- private windows ---------------------------------------------------------

// What was picked there: { host: want } per tab, in memory, gone when the tab
// closes. One change at a time, so none is lost.
let job = Promise.resolve();
const held = (tabId, change) => (job = job.then(async () => {
  const key = 't' + tabId;
  const sites = (await api.storage.session.get(key))[key] ?? {};
  if (!change) return sites;
  change(sites);
  await api.storage.session.set({ [key]: sites });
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
    if (sender.tab.incognito && WANTS.includes(msg.want)) held(sender.tab.id, (sites) => { sites[host] = msg.want; });
    return;
  }

  // Show what the site is set to on the toolbar button and in its tooltip.
  if (msg?.type !== 'state' || !WANTS.includes(msg.want)) return;
  const t = (key, subs) => api.i18n.getMessage(key, subs);
  const name = { off: t('stateOff') || 'Off', dark: t('stateDark') || 'Dark', light: t('stateLight') || 'Light' };
  const tabId = sender.tab.id;
  api.action.setIcon({ tabId, path: { 16: `icons/${msg.want}-16.png`, 32: `icons/${msg.want}-32.png` } });
  api.action.setTitle({
    tabId,
    title: msg.unsaved
      ? t('tipUnsaved') || "Shadeflip: couldn't save this site. The list may be full (512 sites)."
      : msg.paused ? t('isOff') || 'Shadeflip is off.'
        : `Shadeflip: ${host}, ${name[msg.want]}`,
  })?.catch(() => {}); // the tab may be gone by now
  if (sender.tab.active) ask(); // it may be in a window behind
});

api.runtime.onInstalled.addListener(async () => {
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
const RATE = api.runtime.getURL('').startsWith('moz-extension:')
  ? 'https://addons.mozilla.org/firefox/addon/shadeflip/reviews/'
  : 'https://chromewebstore.google.com/detail/shadeflip/nbdfmpknchaboakjefemnlkfffjohkjk/reviews';
const WEB = ['http://*/*', 'https://*/*'];
let menuJob = Promise.resolve();
function menu() {
  if (!api.contextMenus) return; // Firefox for Android has no menus
  // One at a time: install and startup can both fire.
  menuJob = menuJob.then(async () => {
    const t = (key, or) => api.i18n.getMessage(key) || or;
    const { pageMenu = true } = await api.storage.local.get('pageMenu');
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
    const { pageMenu = true } = await api.storage.local.get('pageMenu');
    const set = (id, change) => Promise.resolve(api.contextMenus.update(id, change)).catch(() => {});
    for (const p of pageMenu ? ['b', 'p'] : ['b']) {
      // Chrome always ticks one of a radio group, so for no tick: plain items.
      await Promise.all(WANTS.map((w) => set(`${p}:${w}`, { type: want ? 'radio' : 'normal' })));
      await Promise.all([
        ...WANTS.map((w) => set(`${p}:${w}`, { ...(want && { checked: w === want }), enabled: !paused })),
        ...[0, 1, 2].map((l) => set(`${p}:${l}`, { checked: l === level })),
        set(`${p}:level`, { enabled: want === 'dark' && flipped }),
      ]);
    }
  }).catch(() => {});
}
async function ask() {
  const [tab] = await api.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return;
  const state = await api.tabs.sendMessage(tab.id, { type: 'get' }, { frameId: 0 }).catch(() => null);
  // Where the browser keeps Shadeflip out, nobody can tell what is set: no tick.
  check(state ?? (await api.permissions.contains({ origins: ['<all_urls>'] }) ? {} : { want: '' }));
}
// The browser lets Shadeflip in: start in the tabs that are open already.
api.permissions.onAdded.addListener(async () => {
  const tabs = await api.tabs.query({ url: WEB, discarded: false });
  await Promise.all(tabs.map((tab) => send(tab, { type: 'get' })));
  ask();
});
api.permissions.onRemoved.addListener(ask);

api.runtime.onStartup.addListener(menu);
if (api.contextMenus) {
  api.tabs.onActivated.addListener(ask);
  api.tabs.onUpdated.addListener((_id, change, tab) => { if (change.status === 'complete' && tab.active) ask(); });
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
  if (area === 'sync' && 'paused' in changes) ask();
  if (area !== 'local') return;
  if ('pageMenu' in changes) menu();
});
