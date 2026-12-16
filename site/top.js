// Scroll-to-top button. It shows once the page is scrolled down, so a page
// that fits in the window never shows it.
(() => {
  const labels = { en: 'Scroll to top', es: 'Volver arriba', 'pt-BR': 'Voltar ao topo', de: 'Nach oben', fr: 'Haut de page', ja: 'ページの先頭へ' };
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', labels[document.documentElement.lang] || labels.en);
  btn.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.append(btn);

  let queued = false;
  const update = () => {
    queued = false;
    const show = scrollY > 300;
    // A hidden button can't keep keyboard focus, so hand it to the logo link.
    if (!show && document.activeElement === btn) {
      document.querySelector('header a.brand')?.focus({ preventScroll: true });
    }
    btn.classList.toggle('show', show);
  };
  addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();

  // The scroll is animated here so it eases the same way in every browser.
  // Any wheel, touch or key press hands the page back to the reader.
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let job = 0;
  for (const type of ['wheel', 'touchstart', 'keydown']) {
    addEventListener(type, () => { job++; }, { passive: true });
  }
  btn.addEventListener('click', () => {
    const from = scrollY;
    const mine = ++job;
    if (still.matches) { scrollTo(0, 0); return; }
    const time = Math.min(900, 400 + from / 8);
    const start = performance.now();
    const step = now => {
      if (mine !== job) return;
      const t = Math.min(1, (now - start) / time);
      const eased = t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
      scrollTo(0, from * (1 - eased));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
})();
