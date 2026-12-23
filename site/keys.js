// The shortcut with Mac key names and symbols on Apple devices, and the callout over Light, Dark and Off that invites people to try it.
(() => {
  const mac = /mac|iphone|ipad/i.test(navigator.userAgentData?.platform || navigator.platform || navigator.userAgent), names = mac ? ['⌥ Option', '⇧ Shift', 'D'] : ['Alt', 'Shift', 'D'];
  if (mac) {
    for (const el of document.querySelectorAll('.alt-key')) el.innerHTML = names.map(n => `<kbd>${n}</kbd>`).join('+');
    for (const el of document.querySelectorAll('kbd.alt')) { el.textContent = names[0]; el.nextElementSibling.textContent = names[1]; }
  }
  const TEXT = {
    en: ['Light mode is on.', 'Dark mode is on.', 'Off. The site keeps its own colors.', 'Try the extension now. Press', 'Now try'],
    es: ['Modo claro activado.', 'Modo oscuro activado.', 'Desactivado. El sitio conserva sus colores.', 'Prueba la extensión ahora. Pulsa', 'Ahora prueba'],
    pt: ['Modo claro ativado.', 'Modo escuro ativado.', 'Desativado. O site mantém as próprias cores.', 'Teste a extensão agora. Pressione', 'Agora teste'],
    de: ['Heller Modus ist an.', 'Dunkler Modus ist an.', 'Aus. Die Website behält ihre Farben.', 'Probier die Erweiterung jetzt aus. Drück', 'Probier jetzt'],
    fr: ['Mode clair activé.', 'Mode sombre activé.', 'Désactivé. Le site garde ses couleurs.', "Essayez l'extension maintenant. Appuyez sur", 'Essayez maintenant'],
    ja: ['ライトモードがオンです。', 'ダークモードがオンです。', 'オフ。サイト本来の色のままです。', '拡張機能を今すぐ試せます。押すキー:', '次はキーで:']
  }[document.documentElement.lang.slice(0, 2)];
  const bar = document.querySelector('#switch'), store = f => { try { return f(sessionStorage); } catch {} };
  // mode: what was just set, or nothing for the invitation. keys: also show the shortcut.
  window.callout = (mode, keys) => {
    document.querySelector('.say')?.remove(); const over = (mode && bar.querySelector(`[data-set=${mode}]`)) || bar, r = over.getBoundingClientRect(); if (!r.width) return;
    const t = document.createElement('div'); t.className = mode ? 'say' : 'say invite'; t.setAttribute('role', 'status');
    if (mode) t.append(TEXT[['light', 'dark', 'off'].indexOf(mode)]);
    if (keys) t.insertAdjacentHTML('beforeend', `<span>${TEXT[mode ? 4 : 3]} ${names.map(n => `<kbd>${n}</kbd>`).join('')}</span>`);
    document.body.append(t); const half = t.offsetWidth / 2 + 10;
    t.style.left = Math.max(half, Math.min(innerWidth - half, r.left + r.width / 2)) + 'px'; t.style.top = r.top - 14 + 'px'; t.onanimationend = () => t.remove();
    store(s => s.setItem('tried', 1));
  };
  // Once per visit, in the opening scene, for people with a keyboard
  if (bar && matchMedia('(hover: hover) and (pointer: fine)').matches) setTimeout(() => { if (scrollY < innerHeight / 2 && !store(s => s.getItem('tried')) && !document.documentElement.classList.contains('filming')) callout('', true); }, 4000);
})();
