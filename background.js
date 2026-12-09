// Shadeflip background: toolbar click / Alt+Shift+D -> step the current site
// through Light, Dark, Off.
const api = globalThis.browser ?? globalThis.chrome;

// flip.css, with data-shadeflip swapped for the page's own random attribute.
let flipCSS;
const css = async (attr) => (await (flipCSS ??= fetch('flip.css').then((r) => r.text()))).replaceAll('data-shadeflip', attr);

async function toggle(tab) {
  if (!tab?.id) return;
  try {
    await api.tabs.sendMessage(tab.id, { type: 'toggle' }, { frameId: 0 });
  } catch {
    // Tab was open before Shadeflip was installed: inject, then try again.
    try {
      await api.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      await api.tabs.sendMessage(tab.id, { type: 'toggle' }, { frameId: 0 });
    } catch {
      // Browser pages (settings, stores, PDFs) can't be changed by extensions.
    }
  }
}

api.action.onClicked.addListener(toggle);

api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!sender.tab || sender.frameId) return;

  // A page is being flipped: add the flip rules.
  if (msg?.type === 'css') {
    if (!/^data-[a-z]{10}$/.test(msg.attr)) return;
    css(msg.attr)
      .then((text) => api.scripting.insertCSS({ target: { tabId: sender.tab.id, frameIds: [0] }, css: text }))
      .then(() => sendResponse(true), () => sendResponse(false));
    return true; // async response
  }

  // Show what the site is set to on the toolbar button and in its tooltip.
  if (msg?.type !== 'state') return;
  const t = (key, subs) => api.i18n.getMessage(key, subs);
  const name = { off: t('stateOff') || 'Off', dark: t('stateDark') || 'Dark', light: t('stateLight') || 'Light' };
  if (!(msg.want in name)) return;
  const tabId = sender.tab.id;
  api.action.setIcon({ tabId, path: { 16: `icons/${msg.want}-16.png`, 32: `icons/${msg.want}-32.png` } });
  api.action.setTitle({
    tabId,
    title: msg.unsaved
      ? t('tipUnsaved') || "Shadeflip: couldn't save this site. The list may be full (512 sites)."
      : t('tipState', [String(msg.host), name[msg.want], name[msg.next] ?? name.light])
        || `Shadeflip for: ${msg.host} is ${name[msg.want]}. Click for ${name[msg.next] ?? name.light}.`,
  });
});

api.runtime.onInstalled.addListener(async () => {
  // Brightness notes are kept only for sites with their own setting. Drop
  // any that earlier versions saved for every site visited.
  const [sync, local] = await Promise.all([api.storage.sync.get(null), api.storage.local.get(null)]);
  const stale = Object.keys(local).filter((k) => k.startsWith('c:') && !(('s:' + k.slice(2)) in sync));
  api.storage.local.remove([...stale, 'attr']); // attr: a 1.0.2 test build's name

  menu();
});

// Settings item on the toolbar button's menu (Firefox has none of its own).
// Made again at each browser start so it follows a change of browser language.
let menuJob = Promise.resolve();
function menu() {
  if (!api.contextMenus) return; // Firefox for Android has no menus
  // One at a time: install and startup can both fire.
  menuJob = menuJob.then(async () => {
    await api.contextMenus.removeAll();
    api.contextMenus.create({ id: 'options', title: api.i18n.getMessage('optTitle') || 'Shadeflip settings', contexts: ['action'] });
  }).catch(() => {});
}
api.runtime.onStartup.addListener(menu);
api.contextMenus?.onClicked.addListener((info) => {
  if (info.menuItemId === 'options') api.runtime.openOptionsPage();
});
