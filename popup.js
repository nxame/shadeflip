// The menu that opens from the toolbar button. content.js holds the site's
// state; this page shows it and asks for changes.
let tab;
let page = null; // what content.js last said, null where Shadeflip can't work
let level = 0;
let paused = false; // Shadeflip is off on all sites
let blocked = false; // the browser keeps Shadeflip off this site

const modes = choices('modes', (want) => change({ want }));
const levels = choices('level', (v) => {
  if (page?.want !== 'dark') return note(t('whyPick') || 'Pick Dark to change this.', true);
  if (!page.flipped) return note(t('whyOwn') || 'This site has its own dark theme.', true);
  level = +v;
  api.storage.sync.set({ level });
  show();
});
const scene = eclipse({
  canvas: $('sky'),
  disc: $('disc'),
  onPick: (want) => change({ want }),
  onStep: () => change({ want: WANTS[(WANTS.indexOf(page.want) + 1) % 3] }),
});

const NOTES = {
  light: t('noteLight') || 'Keeps this site light.',
  dark: t('noteDark') || 'Keeps this site dark.',
  off: t('noteOff') || 'Shadeflip leaves this site alone.',
};
function note(text, why = false) {
  $('note').textContent = text;
  $('note').classList.toggle('why', why);
}

function show() {
  const want = (!paused && page?.want) || 'off';
  const none = !page || paused;
  const own = want === 'dark' && !page.flipped;
  document.body.dataset.s = want;
  $('host').textContent = page?.host ?? '';
  scene(want, level);
  modes(!none && want, none);
  $('disc').disabled = none;
  levels(own ? -1 : level, none, want !== 'dark' || own);
  if (paused) note(t('isOff') || 'Shadeflip is off.', true);
  else if (blocked) note(t('blocked') || 'Your browser is blocking Shadeflip on this site.', true);
  else if (!page) note(t('whyPage') || "Browsers don't let extensions change this page.", true);
  else note(own ? t('whyOwn') || 'This site has its own dark theme.' : NOTES[want]);
  $('turn-on').hidden = !paused;
  $('allow').hidden = paused || !blocked;
  document.body.classList.toggle('paused', paused);
  $('private').hidden = blocked || !page?.isPrivate; // no room for both
}

const ask = (msg) => api.runtime.sendMessage({ type: 'send', tabId: tab.id, msg }).catch(() => null);

async function change(what) {
  const { host } = page;
  // Move at once; the page's answer corrects it.
  page = { ...page, ...what, ...(what.want === 'dark' && page.want !== 'dark' && { flipped: true }) };
  show();
  page = await ask({ type: 'set', host, ...what }) ?? null;
  show();
}

// The page changed by itself: it finished loading, or its own switch was used.
api.runtime.onMessage.addListener((msg, sender) => {
  if (msg?.type !== 'state' || !tab || sender.tab?.id !== tab.id || sender.frameId) return;
  page = msg;
  show();
});

$('turn-on').onclick = () => api.storage.sync.remove('paused');
api.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync' || !('paused' in changes)) return;
  paused = !!changes.paused.newValue;
  show(); // the page sends its new state by itself
});

async function checkAccess() {
  const { protocol, hostname } = new URL(tab.url ?? 'about:blank');
  blocked = /^https?:$/.test(protocol) && !await allowed(`${protocol}//${hostname}/*`);
}
api.permissions.onAdded.addListener(() => checkAccess().then(show));

$('settings').onclick = async () => {
  await api.runtime.openOptionsPage();
  close();
};

// No shortcut set: link to where it can be.
showKeys($('keys')).then((set) => {
  if (set || !api.commands) return;
  $('keys').hidden = true;
  $('set-keys').hidden = false;
});
$('set-keys').onclick = async () => {
  if (!await openShortcuts()) await api.runtime.openOptionsPage();
  close();
};
(async () => {
  const [tabs, sync] = await Promise.all([api.tabs.query({ active: true, currentWindow: true }), api.storage.sync.get(['level', 'paused'])]);
  tab = tabs[0];
  level = [0, 1, 2].includes(sync.level) ? sync.level : 0;
  paused = !!sync.paused;
  [page] = await Promise.all([ask({ type: 'get' }), checkAccess()]);
  show();
})();
