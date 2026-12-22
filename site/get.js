// The Download button at the top opens the store for the visitor's own browser. In other browsers, and on phones that can't install it, it goes to the store buttons on the page.
(() => {
  const ua = navigator.userAgent, store = /Firefox\//.test(ua) ? 'addons.mozilla.org' : /Chrome\//.test(ua) && !/Mobile|Android/.test(ua) ? 'chromewebstore.google.com' : null;
  const link = store && document.querySelector(`#get a[href*="${store}"]`);
  if (link) document.querySelector('.dl').href = link.href;
})();
