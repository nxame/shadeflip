// Light, dark or off for the page itself. Opens in light. Only Dark follows the visitor from page to page.
(() => {
  const root = document.documentElement; let mode = 'light';
  try { const nav = performance.getEntriesByType('navigation')[0]?.type; if (sessionStorage.getItem('shade') === 'dark' && nav !== 'reload' && (nav === 'back_forward' || document.referrer.startsWith(location.origin + '/'))) mode = 'dark'; } catch {}
  root.dataset.mode = mode;
  // The same page in two looks: the new one, or plain text with today's stylesheet
  const home = /\/text(\.html)?$/.test(location.pathname), sheet = document.querySelector('link[href$="pages.css"]'); let look = 'new';
  const keep = () => { try { look === 'text' ? localStorage.setItem('look', 'text') : localStorage.removeItem('look'); } catch {} };
  const read = () => { look = 'new'; try { if (localStorage.getItem('look') === 'text') look = 'text'; } catch {} if (home && look !== 'text') { look = 'text'; keep(); } };
  // Both stylesheets stay loaded once the page is up, so switching is instant. In classic the sheet is written into the head, so the page never shows without it.
  let plain = null; const dress = () => { root.dataset.look = look; const text = look === 'text'; sheet.media = text ? 'not all' : 'all'; if (plain) plain.media = text ? 'all' : 'not all'; };
  const url = sheet.getAttribute('href').replace('pages.css', 'style.css'); read(); if (look === 'text') { root.dataset.mode = mode = 'light'; document.write(`<link rel="stylesheet" href="${url}">`); plain = document.querySelector('link[href="/style.css"]'); } dress();
  addEventListener('load', () => { if (!plain) { plain = document.createElement('link'); plain.rel = 'stylesheet'; plain.media = 'not all'; plain.href = url; sheet.after(plain); } });
  const show = () => {
    root.dataset.mode = mode;
    document.querySelectorAll('source[data-dark]').forEach(s => { s.media = mode === 'dark' || look === 'new' ? 'all' : 'not all'; });
    document.querySelectorAll('#switch button').forEach(b => b.setAttribute('aria-pressed', b.dataset.set === mode));
  };
  const pick = m => { mode = m; outside = false; try { mode === 'dark' ? sessionStorage.setItem('shade', mode) : sessionStorage.removeItem('shade'); } catch {} show(); };
  // The installed extension sets data-mode too. The buttons then follow it. When it goes from dark to off, it puts back the light it found.
  let outside = false;
  new MutationObserver(() => { const m = root.dataset.mode; if (m === mode || !['light', 'dark', 'off'].includes(m)) return; mode = outside && mode === 'dark' && m === 'light' ? 'off' : m; outside = true; show(); }).observe(root, { attributeFilter: ['data-mode'] });
  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('#switch button').forEach(b => { b.onclick = () => { pick(b.dataset.set); callout(mode, true); }; });
    // The extension's own shortcut flips this page too, so people can try it before they install
    addEventListener('keydown', e => { if (look === 'text' || e.repeat || !e.altKey || !e.shiftKey || e.code !== 'KeyD') return; e.preventDefault(); pick({ light: 'dark', dark: 'off', off: 'light' }[mode]); callout(mode); });
    // The language menu closes on Escape or a click elsewhere
    const lang = document.querySelector('.lang');
    addEventListener('click', e => { if (lang && !lang.contains(e.target)) lang.open = false; });
    addEventListener('keydown', e => { if (e.key === 'Escape' && lang?.open) { lang.open = false; lang.querySelector('summary').focus(); } });
    // Modern or classic. The switch keeps the page you're on, and the logo and Home links stay in the version you picked.
    const view = document.querySelector('.view');
    const homes = [...document.querySelectorAll('a[href]')].filter(a => /^\/([a-z-]+\/)?$/.test(a.getAttribute('href')) && !view.contains(a) && !a.closest('.lang')).map(a => [a, a.getAttribute('href')]);
    const mark = () => { [...view.children].forEach((a, i) => (i === 1) === (look === 'text') ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); homes.forEach(([a, href]) => a.setAttribute('href', href + (look === 'text' ? 'text.html' : ''))); };
    [...view.children].forEach((a, i) => a.onclick = e => { look = i ? 'text' : 'new'; keep(); if (home && !i) return; e.preventDefault(); if (!plain) { plain = document.createElement('link'); plain.rel = 'stylesheet'; plain.href = url; sheet.after(plain); } dress(); mark(); i ? pick('light') : show(); });
    mark(); addEventListener('pageshow', e => { if (e.persisted) { read(); dress(); mark(); show(); } });
    // Window buttons on the sample pages, as on the visitor's own system
    const sys = navigator.userAgentData?.platform || navigator.platform, mac = /Mac|iP(hone|ad|od)/i.test(sys), win = /Win/i.test(sys);
    document.querySelectorAll('.flip b').forEach(b => b.insertAdjacentHTML('afterbegin', mac ? '<i></i>' : `<svg viewBox="0 0 74 14" aria-hidden="true"><path d="${win ? 'M4 7h9M32 5h7v7h-7zM34.5 2.5h7v7M60 2.5l9 9M69 2.5l-9 9' : 'M4 10h8M32 3h8v8h-8zM60 3l8 8M68 3l-8 8'}"/></svg>`));
    show();
  });
})();
