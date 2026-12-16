// A visitor who arrives on an English page goes to the same page in their
// browser's language, when we have it. A language picked from the menu is
// kept in this browser and wins over the browser's setting.
(() => {
  let picked = null;
  try { picked = localStorage.getItem('lang'); } catch {}
  addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('.lang a[hreflang]');
    if (!a) return;
    try { localStorage.setItem('lang', a.hreflang); } catch {}
  });

  if (document.documentElement.lang !== 'en') return;
  // Only on arrival from outside. Moving between our own pages changes nothing.
  try {
    if (document.referrer && new URL(document.referrer).host === location.host) return;
  } catch {}

  const pages = {};
  for (const link of document.querySelectorAll('link[rel="alternate"][hreflang]')) {
    pages[link.hreflang.toLowerCase().split('-')[0]] = new URL(link.href).pathname;
  }
  const wanted = picked ? [picked] : navigator.languages || [navigator.language || 'en'];
  for (const tag of wanted) {
    const base = tag.toLowerCase().split('-')[0];
    if (base === 'en' || base === 'x') return;
    if (pages[base]) {
      location.replace(pages[base] + location.search + location.hash);
      return;
    }
  }
})();
