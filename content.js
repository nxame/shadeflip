// Shadeflip content script: bring this page to the look its site is set to.
// A site's own dark or light theme is used when it has one; the invert
// filter is the fallback.
(() => {
  if (globalThis.__shadeflip) return; // already injected
  globalThis.__shadeflip = true;

  const api = globalThis.browser ?? globalThis.chrome;
  const host = location.hostname;
  const root = document.documentElement;
  if (!host || !root) return;

  const SITE = 's:' + host;   // storage.sync: "dark" | "light" | "off"
  const CACHE = 'c:' + host;  // storage.local: how the site was last brought to
                              // its setting, kept only for sites with their own

  // invert() amounts for Black, Dim and Soft. flip.css has the same numbers.
  const LEVELS = [1, .94, .88];

  // Private window: changes last for the tab, nothing is saved.
  const isPrivate = !!api.extension?.inIncognitoContext;

  let want = 'off';       // what the user asked for on this site
  let mode = 'off';       // the setting for sites without their own
  let held = false;       // changed in a private window: ignore saved settings
  let paused = false;     // Shadeflip is off on all sites; settings are kept
  let level = 0;          // how dark an inverted page gets: index into LEVELS
  let ownSetting = false; // this site has its own entry, not just the default
  let how = '';           // what worked last: "" nothing needed or not known,
                          // "x" invert, "os" or an attribute change (JSON)
  let done = '';          // the change to the page's own theme in place now
  let undo = [];          // ...and how to take it back
  let forced = '';        // "dark" | "light" while the page is told the OS prefers it
  let fights = 0;         // times the page put its own theme back
  let last = null;        // the page's look at the last check, filter aside
  let canvasOnly = false;
  let flipped = false;    // invert filter on
  let mine = 0;           // when we last changed the page ourselves
  let userAt = -1e9;      // when the page last changed its root during a user action
  let cached;             // last value written to CACHE

  // Flip rules key on an attribute name made up fresh for each page load and
  // are added only to flipped pages, so a page can't probe for Shadeflip with a
  // known name, and the name can't link visits across sites.
  const attr = 'data-' + Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => String.fromCharCode(97 + n % 26)).join('');
  let css = '';         // flip rules: "" | "asked" | "in"
  let standing = false;
  let told = '';        // last state sent to background.js
  const opposite = (look) => (look === 'dark' ? 'light' : 'dark');
  const quiet = () => watch.takeRecords(); // our change, not the page's

  // --- the page's look -------------------------------------------------------

  let ctx;
  function rgba(color) {
    // Let the browser parse any CSS colour (rgb, oklch, color(), ...) into sRGB.
    ctx ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 })
      .getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#0000';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    return ctx.getImageData(0, 0, 1, 1).data;
  }

  function isDark(color) {
    const [r, g, b] = rgba(color);
    const lin = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) < 0.2;
  }

  const bg = (el) => {
    const c = getComputedStyle(el).backgroundColor;
    return rgba(c)[3] > 127 ? c : null;
  };
  // The background the page gives <html>, not the one flip.css paints there.
  const rootBg = () => (flipped && canvasOnly ? null : bg(root));

  // Colour of the page itself when nothing paints a background.
  function canvasIsDark() {
    const scheme = (document.querySelector('meta[name="color-scheme"]')?.content || '') + ' ' +
      getComputedStyle(root).colorScheme;
    if (!/dark/.test(scheme)) return false;
    return !/light/.test(scheme) || forced === 'dark' || (!forced && matchMedia('(prefers-color-scheme: dark)').matches);
  }

  // "dark" | "light": the background of the page as a whole. Only boxes about
  // as tall as the page count, so a dark banner, video player or footer under
  // a sample point doesn't decide it.
  const points = [[.5, .5], [.25, .25], [.75, .25], [.25, .75], [.75, .75]];
  function look() {
    const body = document.body;
    const w = innerWidth, h = innerHeight;
    const tall = Math.max(root.scrollHeight, h) * 0.9;
    const page = (body && bg(body)) || rootBg();
    let dark = 0;
    for (const [x, y] of points) {
      let c = null;
      for (let el = document.elementFromPoint(w * x, h * y); el && el !== root && el !== body; el = el.parentElement) {
        const r = el.getBoundingClientRect();
        if (r.width >= w / 2 && r.height >= tall && (c = bg(el))) break;
      }
      c ||= page;
      dark += c ? isDark(c) : canvasIsDark();
    }
    return dark * 2 > points.length ? 'dark' : 'light';
  }

  // Text must not have ended up the same shade as the background.
  function readable() {
    let bad = 0;
    for (const [x, y] of points) {
      const el = document.elementFromPoint(innerWidth * x, innerHeight * y) ?? document.body;
      bad += isDark(getComputedStyle(el).color) === (want === 'dark');
    }
    return bad * 2 < points.length;
  }

  // A change we just made counts once the page's colour fades have ended.
  function skipFades() {
    getComputedStyle(root).color; // starts them
    for (const a of document.getAnimations?.() ?? []) if (a.transitionProperty) a.finish();
  }

  // --- the site's own theme --------------------------------------------------

  // Tell the page the OS prefers `forced`: color-scheme for light-dark() and
  // default colours, and its prefers-color-scheme rules switched by hand.
  const QUERY = /\(\s*prefers-color-scheme\s*:\s*(dark|light)\s*\)/gi;
  const media = new Map(); // MediaList -> its own text
  function rewrite() {
    each((x) => {
      const m = x.media;
      if (!m) return;
      const own = media.get(m) ?? m.mediaText;
      const now = own.replace(QUERY, (_, s) => (s.toLowerCase() === forced ? '(min-width:0)' : '(max-width:0)'));
      if (now === own) return;
      media.set(m, own);
      if (m.mediaText !== now) m.mediaText = now;
    });
  }

  // Every stylesheet and rule the page lets us read.
  function each(fn) {
    const walk = (x) => {
      try {
        fn(x);
        for (const r of x.cssRules ?? []) walk(r.styleSheet ?? r); // throws for a stylesheet from another site
      } catch {}
    };
    try {
      for (const s of [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])]) walk(s);
    } catch {}
  }

  // What the page's own CSS keys the wanted look on, e.g. html.night or
  // [data-appearance="dark"], as changes for use().
  function named() {
    const is = new RegExp('(^|[^a-z])(' + (want === 'dark' ? 'dark|night' : 'light|day') + ')(?![a-z])', 'i');
    const first = /(?:^|,)\s*(html|:root|body)?(?:\[([\w-]+)(?:[~|^$*]?=["']?([\w-]*)["']?)?\]|\.([\w-]+))/gi;
    const firm = [], loose = [];
    each((r) => {
      const sel = r.selectorText;
      if (!sel || !is.test(sel)) return;
      for (const [, on, name, value, cls] of sel.matchAll(first)) {
        const i = /body/i.test(on) ? 1 : 0;
        const id = cls ? is.test(cls) && [i, 'class', [[], [cls]]]
          : is.test(value ?? name) && [i, name, value ?? ''];
        if (id) (on ? firm : loose).push(JSON.stringify(id));
      }
    });
    return [...new Set([...firm, ...loose])].slice(0, 8);
  }

  function os() {
    const s = root.style;
    const old = s.getPropertyValue('color-scheme'), pri = s.getPropertyPriority('color-scheme');
    s.setProperty('color-scheme', want, 'important');
    forced = want;
    rewrite();
    undo.push(() => {
      forced = '';
      for (const [m, own] of media) try { m.mediaText = own; } catch {}
      media.clear();
      if (old) s.setProperty('color-scheme', old, pri);
      else s.removeProperty('color-scheme');
      if (!s.length) root.removeAttribute('style');
    });
  }

  // Names of attributes that can hold a theme. Others are left alone.
  const THEME = /^(?!on)(class|data-[\w-]+|[\w-]*(dark|light|night|day|theme|mode|scheme|appearance|skin)[\w-]*)$/i;

  // The usual names sites key their themes on.
  function usual() {
    const o = opposite(want);
    const ids = [[0, 'class', [[o], [want]]]];
    for (const name of ['data-theme', 'data-bs-theme', 'data-color-mode', 'data-color-scheme', 'data-mode']) ids.push([0, name, want]);
    if (want === 'dark') ids.push([0, 'dark', '']);
    ids.push([1, 'class', [[o], [want]]]);
    return ids.map((id) => JSON.stringify(id));
  }

  // Changes that may be kept for the next visit. A short fixed list, about a
  // hundred for each look, so a page can't leave an ID of its own with us.
  // Private windows use only the usual ones. Other themes are found again
  // after each load.
  const NAMES = ['data-theme', 'data-bs-theme', 'data-color-mode', 'data-color-scheme', 'data-mode', 'data-scheme', 'data-appearance', 'theme', 'mode', 'color-scheme'];
  function keepable(id) {
    if (id === 'x' || id === 'os' || usual().includes(id)) return true;
    if (isPrivate) return false;
    const o = opposite(want);
    const words = want === 'dark' ? ['dark', 'night'] : ['light', 'day'];
    const ids = [[0, o, null]];
    for (const i of [0, 1]) {
      for (const w of words) for (const name of NAMES) ids.push([i, name, w]);
      for (const w of words) {
        for (const s of ['*', 'theme-*', 'mode-*', '*-theme', '*-mode', 'skin-theme-clientpref-*']) {
          const put = s.replace('*', w), gone = s.replace('*', o);
          ids.push([i, 'class', [[], [put]]], [i, 'class', [[gone], [put]]], [i, 'class', [[gone], []]]);
        }
      }
    }
    return ids.some((x) => JSON.stringify(x) === id);
  }

  // One change to the page's own theme. `id` is "os" or JSON [body?, name,
  // value]: an attribute on <html> or <body> to set (null: remove), or for
  // "class" the [names to drop, names to add].
  function use(id) {
    try {
      if (id === 'os') return os();
      const [i, name, value] = JSON.parse(id);
      const el = i ? document.body : root;
      if (!el || !THEME.test(name)) return false;
      if (name === 'class') {
        const gone = value[0].filter((t) => el.classList.contains(t));
        const put = value[1].filter((t) => !el.classList.contains(t));
        el.classList.remove(...gone);
        el.classList.add(...put);
        undo.push(() => { el.classList.remove(...put); el.classList.add(...gone); });
      } else {
        const old = el.getAttribute(name);
        if (value === null) el.removeAttribute(name);
        else el.setAttribute(name, value);
        undo.push(() => {
          if (el.getAttribute(name) !== value) return; // the page moved on
          if (old === null) el.removeAttribute(name);
          else el.setAttribute(name, old);
        });
      }
    } catch {
      return false;
    } finally {
      mine = performance.now();
      quiet();
    }
  }

  function revert() {
    if (undo.length) mine = performance.now();
    for (const f of undo.splice(0).reverse()) try { f(); } catch {}
    done = '';
    quiet();
  }

  // Changes worth trying, the one that worked last time first: what the page
  // already says about itself with the other look's name swapped in, then
  // the names its CSS uses, then the usual names sites key their themes on.
  function tricks() {
    const o = opposite(want);
    const has = new RegExp('(^|[^a-z])' + o + '(?![a-z])', 'i');
    const ids = new Set(how && how !== 'x' ? [how] : []);
    const add = (...t) => ids.add(JSON.stringify(t));
    ids.add('os');
    for (const [i, el] of [root, document.body].entries()) {
      for (const { name, value } of el?.attributes ?? []) {
        if (name === 'style' || name === attr) continue;
        if (name === o) add(i, name, null);
        if (name === 'class') {
          const hit = [...el.classList].filter((t) => has.test(t));
          if (hit.length) {
            add(i, name, [hit, hit.map((t) => t.replace(has, '$1' + want))]);
            add(i, name, [hit, []]);
          }
        } else if (has.test(value)) {
          add(i, name, value.replace(has, '$1' + want));
        }
      }
    }
    for (const id of named()) ids.add(id);
    for (const id of usual()) ids.add(id);
    return ids;
  }

  // --- the invert filter -----------------------------------------------------

  // Until the rules are in, an inline filter stands in so the page never
  // shows the wrong color (photos stay inverted for that moment).
  function standIn(on) {
    if (on === standing) return;
    standing = on;
    root.style.setProperty('filter', on ? `invert(${want === 'dark' ? LEVELS[level] : 1}) hue-rotate(180deg)` : '', on ? 'important' : '');
    if (!on && !root.style.length) root.removeAttribute('style');
    quiet();
  }

  function invert(on) {
    // A page with no background of its own needs one painted to flip. Ask
    // once per flip: afterwards flip.css's own paint would be in the way.
    if (!(on && flipped && canvasOnly)) canvasOnly = on && !!document.body && !bg(root) && !bg(document.body);
    flipped = on;
    if (on) root.setAttribute(attr, [canvasOnly && 'canvas', want === 'dark' && ['', 'dim', 'soft'][level]].filter(Boolean).join(' '));
    else root.removeAttribute(attr);
    if (on && !css) {
      css = 'asked';
      api.runtime.sendMessage({ type: 'css', attr }).catch(() => false).then((ok) => {
        css = ok ? 'in' : ''; // failed: the inline filter stays, next flip asks again
        standIn(flipped && !ok);
      });
    }
    standIn(on && css !== 'in');
    quiet();
  }

  // --- deciding --------------------------------------------------------------

  // What the next press of the shortcut gives.
  const next = () => ({ off: 'light', light: 'dark', dark: 'off' })[want];

  // For the toolbar button and the menus. `flipped` tells them whether the
  // Darkness levels do anything here.
  const state = () => ({ host, want, flipped, isPrivate, level, paused });

  function report() {
    const now = { type: 'state', ...state() };
    if (told === (told = JSON.stringify(now))) return; // nothing new
    api.runtime.sendMessage(now).catch(() => {});
  }

  // Kept in memory by background.js until the tab closes.
  const hold = (value) => api.runtime.sendMessage({ type: 'hold', host, want: value }).catch(() => {});

  function remember() {
    if (isPrivate || held || paused) return;
    const value = ownSetting && want !== 'off' && how && keepable(how) ? want + ':' + how : undefined;
    if (value === cached) return;
    cached = value;
    if (value) api.storage.local.set({ [CACHE]: value });
    else api.storage.local.remove(CACHE);
  }

  // `resume`: turn Shadeflip on again too, in the same write.
  function save(resume) {
    const on = resume && { paused: false };
    if (isPrivate) held = true;
    if (held) {
      hold(want);
      if (on) api.storage.sync.set(on).catch(() => {});
      return;
    }
    ownSetting = want !== 'off' || mode !== 'off';
    // Off needs an entry only to hold out against "Dark/Light everywhere".
    (ownSetting ? api.storage.sync.set({ [SITE]: want, ...on }) : api.storage.sync.remove(SITE)).catch(() => {
      // Full list (512 items) or too many changes a minute.
      told = '';
      api.runtime.sendMessage({ type: 'state', ...state(), unsaved: true }).catch(() => {});
    });
  }

  function settle() {
    if (!document.body) return;
    const byUser = userAt > mine + 1000 && performance.now() - userAt < 2500;
    if (forced) rewrite();
    let l = look();

    // The site's own theme switch was used and took the page away from the
    // setting: the visitor chose, so this site is Off from here on.
    if (want !== 'off' && byUser && last && l !== last && l !== want) {
      want = 'off';
      how = '';
      save();
    }
    if (want === 'off') {
      revert();
      invert(false);
      last = look();
      remember();
      return report();
    }

    if (l !== want && done) {
      // The page put its own theme back.
      revert();
      l = look();
      if (++fights > 3) how = 'x';
    }
    if (l === want && !done) how = '';
    if (l !== want && how !== 'x') {
      // Guess only once everything has loaded; before that, what worked last.
      const full = document.readyState === 'complete';
      for (const id of full ? tricks() : how ? [how] : []) {
        if (use(id) === false) continue;
        skipFades();
        if (look() === want && readable()) {
          done = how = id;
          l = want;
          break;
        }
        revert();
        skipFades();
      }
      if (l !== want && full) how = 'x';
    }
    invert(l !== want);
    last = l;
    remember();
    report();
  }

  // A new setting: start over from the page as the site gives it.
  function reset() {
    how = '';
    fights = 0;
    last = null;
    revert();
    settle();
  }

  // --- wiring ----------------------------------------------------------------

  let timer, timer2;
  const later = (ms = 250) => { clearTimeout(timer); timer = setTimeout(settle, ms); };

  const askHeld = () => api.runtime.sendMessage({ type: 'held', host }).catch(() => null);

  const ready = (async () => {
    const before = isPrivate && askHeld();
    const [sync, local] = await Promise.all([
      api.storage.sync.get([SITE, 'mode', 'level', 'paused']),
      api.storage.local.get(CACHE),
    ]);
    level = LEVELS[sync.level] ? sync.level : 0;
    ownSetting = SITE in sync;
    mode = sync.mode ?? 'off';
    paused = !!sync.paused;
    want = paused ? 'off' : sync[SITE] ?? mode;
    // Early, from what worked last time, to avoid a flash before the page renders.
    cached = local[CACHE];
    const [w, ...rest] = (cached ?? '').split(':');
    if (want !== 'off') {
      if (rest.length && w === want && keepable(rest.join(':'))) how = rest.join(':');
      if (how === 'x' || (!rest.length && w && w !== want)) invert(true); // 1.0.2 kept the page's look
      else if (how && use(how) !== false) done = how;
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', settle, { once: true });
    } else {
      settle();
    }
    if (document.readyState !== 'complete') addEventListener('load', () => later(100), { once: true });

    // Set in this private window, before a reload.
    const now = await before;
    if (!now) return;
    held = true;
    if (!paused && now !== want) {
      want = now;
      reset();
    }
  })();

  // Pages that switch their own theme (attribute changes on html or body).
  const watch = new MutationObserver(() => {
    if (navigator.userActivation?.isActive) userAt = performance.now();
    later();
    // Once more after any colour transition has run.
    clearTimeout(timer2);
    timer2 = setTimeout(settle, 1200);
  });
  const opts = { attributes: true };
  watch.observe(root, opts);
  if (document.body) watch.observe(document.body, opts);
  else document.addEventListener('DOMContentLoaded', () => document.body && watch.observe(document.body, opts), { once: true });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => later(0));
  // A stylesheet arrived while the page is told what the OS prefers.
  document.addEventListener('load', (e) => {
    if (forced && e.target?.sheet) { rewrite(); later(50); }
  }, true);

  // Someone else removed our attribute (e.g. a framework rewrote <html>).
  // A page that keeps doing it gets slower answers, so the tab can't hang.
  let again = 0, timer3;
  new MutationObserver(() => {
    if (!flipped || root.hasAttribute(attr)) return;
    if (++again <= 10) return invert(true);
    clearTimeout(timer3);
    timer3 = setTimeout(() => flipped && invert(true), 500);
  }).observe(root, { attributes: true, attributeFilter: [attr] });

  api.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    if ('level' in changes) {
      const now = changes.level.newValue;
      level = LEVELS[now] ? now : 0;
      if (flipped) invert(true);
      report();
    }
    if (!(SITE in changes || 'mode' in changes || 'paused' in changes)) return;
    Promise.all([api.storage.sync.get([SITE, 'mode', 'paused']), held && askHeld()]).then(([s, forTab]) => {
      mode = s.mode ?? 'off';
      paused = !!s.paused;
      if (!held) ownSetting = SITE in s;
      const now = paused ? 'off' : (held && forTab) || (s[SITE] ?? mode);
      if (now === want) {
        remember();
        return report();
      }
      want = now;
      reset();
    });
  });

  // From the shortcut and the menus. "toggle" steps this site to its next
  // setting; "set" picks one; "get" only asks. While Shadeflip is off on all
  // sites, "toggle" turns it on again and "set" does nothing. The menu names
  // the site it shows: if the tab has moved on to another one, nothing changes.
  const act = (msg) => ready.then(() => {
    const resume = paused && msg.type === 'toggle';
    if (msg.type !== 'get' && (!paused || resume) && (msg.host ?? host) === host) {
      const before = want;
      paused = false;
      if (msg.type === 'toggle') want = next();
      else if (['light', 'dark', 'off'].includes(msg.want)) want = msg.want;
      save(resume);
      if (want !== before) reset();
      else report();
    }
    return state();
  });
  api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!['toggle', 'set', 'get'].includes(msg?.type)) return;
    act(msg).then(sendResponse);
    return true; // async response
  });

  // --- the shortcut ----------------------------------------------------------

  // To the browser the shortcut is a click on the toolbar button, and a click
  // opens the menu. Firefox shows the keys to the page first, so take them here.
  if (api.runtime.getURL('').startsWith('moz-extension:')) {
    const CODES = { Comma: 188, Period: 190, Space: 32, PageUp: 33, PageDown: 34, End: 35, Home: 36, Left: 37, Up: 38, Right: 39, Down: 40, Insert: 45, Delete: 46 };
    const mac = navigator.platform.startsWith('Mac');
    let keys = [];
    const ask = () => api.runtime.sendMessage({ type: 'keys' }).then((s) => (keys = s ? s.split('+') : []), () => {});
    ask();
    document.addEventListener('visibilitychange', () => document.hidden || ask()); // it may have been changed
    addEventListener('keydown', (e) => {
      const key = keys.at(-1);
      if (!key || !e.isTrusted) return;
      const code = CODES[key] ?? (/^F\d+$/.test(key) ? 111 + +key.slice(1) : key.charCodeAt(0));
      const has = (...names) => names.some((n) => keys.includes(n));
      if (e.keyCode !== code || (key.length > 1 && !CODES[key] && !/^F\d+$/.test(key))
        || e.altKey !== has('Alt') || e.shiftKey !== has('Shift')
        || e.ctrlKey !== (mac ? has('MacCtrl') : has('Ctrl')) || e.metaKey !== (mac && has('Ctrl', 'Command'))) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) act({ type: 'toggle' });
    }, true);
  } else {
    // Chrome keeps the last key to itself, but shows the page the ones held
    // with it. background.js then knows that a "click" is the shortcut.
    const tell = (e) => {
      if (!e.isTrusted || !['Alt', 'Shift', 'Control', 'Meta'].includes(e.key)) return;
      const down = e.type === 'keydown' && (e.altKey || e.ctrlKey || e.metaKey);
      api.runtime.sendMessage({ type: 'held-keys', down }).catch(() => {});
    };
    addEventListener('keydown', tell, true);
    addEventListener('keyup', tell, true);
  }
})();
