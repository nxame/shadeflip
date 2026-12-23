// The menu that opens from the toolbar button. content.js holds the site's
// state; this page shows it and asks for changes.
let tab;
let page = null; // what content.js last said, null where Shadeflip can't work
let level = 0;

const modes = choices('modes', (want) => change({ want }));
const levels = choices('level', (v) => {
  level = +v;
  api.storage.sync.set({ level });
  show();
});
const keep = choices('keep', (v) => change({ held: v === 'true' }));
const scene = eclipse({
  canvas: $('sky'),
  disc: $('disc'),
  onPick: (want) => change({ want }),
  onStep: () => change({ want: WANTS[(WANTS.indexOf(page.want) + 1) % 3] }),
});

function show() {
  const want = page?.want ?? 'off';
  const own = want === 'dark' && !page.flipped;
  document.body.dataset.s = want;
  $('host').textContent = page?.host ?? '';
  scene(want, level);
  modes(page && want, !page);
  $('disc').disabled = !page;
  levels(own ? -1 : level, want !== 'dark' || own);
  $('why').textContent = !page ? t('whyPage') || "Browsers don't let extensions change this page."
    : own ? t('whyOwn') || 'This site has its own dark theme.'
      : want !== 'dark' ? t('whyPick') || 'Pick Dark to change this.' : '';
  keep(page?.held ?? false, !page);
  $('keep').hidden = !!page?.isPrivate;
  $('private').hidden = !page?.isPrivate;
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

$('settings').onclick = async () => {
  await api.runtime.openOptionsPage();
  close();
};

showKeys($('keys'));
(async () => {
  const [tabs, sync] = await Promise.all([api.tabs.query({ active: true, currentWindow: true }), api.storage.sync.get('level')]);
  tab = tabs[0];
  level = [0, 1, 2].includes(sync.level) ? sync.level : 0;
  page = await ask({ type: 'get' }) ?? null;
  show();
})();
