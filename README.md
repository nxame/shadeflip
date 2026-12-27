# Shadeflip - Dark Mode & Light Mode

[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/nbdfmpknchaboakjefemnlkfffjohkjk?label=Chrome%20Web%20Store)](https://chromewebstore.google.com/detail/shadeflip/nbdfmpknchaboakjefemnlkfffjohkjk)
[![Firefox Add-ons](https://img.shields.io/amo/v/shadeflip?label=Firefox%20Add-ons)](https://addons.mozilla.org/en-US/firefox/addon/shadeflip/)
[![License: BSD 3-Clause](https://img.shields.io/badge/license-BSD%203--Clause-blue)](LICENSE)

Dark mode or light mode for the websites you choose. Shadeflip is a free
browser extension for Chrome, Firefox, Edge, Brave and other Chromium
browsers. It uses a site's own dark theme when it has one, and remembers each
site.

![The same example.com article in light and in dark, with the shortcut Alt or Option + Shift + D](site/screenshot-1280x800.jpg)

Click the toolbar button and drag the moon over the sun, or pick Light, Dark
or Off below it. To skip the menu, press
<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> (<kbd>⌥⇧D</kbd> on a Mac) and the
current site steps through Light, Dark and Off. On a page that is already light,
the first press goes to Dark. Other sites stay as they were.

- **Per site.** Each exact hostname keeps its own choice (`mail.example.com` and
  `news.example.com` are separate).
- **Uses the site's own theme.** If a site has a dark or a light theme,
  Shadeflip switches to it. Colours are inverted only when the site has none.
- **Light mode for dark sites.** Set a dark site to Light and it gets the
  same treatment the other way round.
- **Leaves matching sites alone.** If a site is already dark and you asked for
  Dark, nothing happens.
- **Three levels of dark.** Black, Dim or Soft, for the sites Shadeflip
  inverts. Sites with their own dark theme keep their own colours.
- **One off switch.** Turn Shadeflip off on all sites and back on later. Your
  list of sites is kept.
- **Shows the state.** The toolbar icon tells you whether the site is set to
  Light, Dark or Off.
- **Small.** Plain JavaScript, no dependencies, no build step, no tracking, no
  nagging.

Website: [shadeflip.com](https://shadeflip.com) ·
[How it works and why it's safe](https://shadeflip.com/how-it-works.html) ·
[Shadeflip and Dark Reader compared](https://shadeflip.com/dark-reader-alternative.html) ·
[Changelog](https://shadeflip.com/changelog.html)

## Install

- **Chrome, Edge, Brave and other Chromium browsers:** from the
  [Chrome Web Store](https://chromewebstore.google.com/detail/shadeflip/nbdfmpknchaboakjefemnlkfffjohkjk).
- **Firefox (desktop and Android):** from
  [Firefox Add-ons](https://addons.mozilla.org/en-US/firefox/addon/shadeflip/).
- **Any browser, manually:** download `shadeflip-<version>.zip` from
  [Releases](https://github.com/nxame/shadeflip/releases), unzip it, and load
  the unzipped folder as described under
  [Load the extension](CONTRIBUTING.md#load-the-extension).

Tabs that were already open need a reload before Shadeflip applies saved
choices to them. Extensions can't change browser pages such as settings, the
extension stores and the new tab page. On those the menu says so.

## How it works

On load, Shadeflip measures the page's background colour. If it already
matches your choice for the site, the page is left untouched.

If it doesn't match, Shadeflip tries the site's own theme first. It switches
the page's `prefers-color-scheme` rules to the look you asked for, and tries
the attributes and classes sites use for themes (`data-theme`, a `dark` class,
names found in the page's CSS). After each try it measures the page again and
keeps the change only if the page shows the look you asked for.

If none of that works, the page is flipped with a CSS filter
(`invert(1) hue-rotate(180deg)`), and images, video, canvases and iframes are
flipped back so they look normal. Dim and Soft invert a little less, `.94` and
`.88`, which turns white into dark grey instead of black.

If you use a site's own light or dark switch and it moves the page away from
your Shadeflip choice, Shadeflip sets that site to Off.

Browsers let you keep an extension off some or all sites. Where yours blocks
Shadeflip, the menu says so and has an **Allow** button, which opens the
browser's own question. The right-click menu then ticks none of Light, Dark
and Off.

## Settings

Click **Settings** in the menu, or right-click the toolbar button and choose
**Shadeflip settings**. There you can set:

- **Shadeflip is on / off:** off means no site is changed, whatever is set
  below. Turn it on again here, in the menu or with the shortcut.
- **Allow:** shown only when your browser blocks Shadeflip on some sites.
- **Global setting:** Light or Dark for all websites, or only the sites in the
  list (default).
- **Site settings:** the sites you've set, with Light, Dark or Off. A site's
  own choice always beats the global setting. Off is kept only while the global
  setting is Light or Dark.
- **How dark is Dark?** Black (default), Dim or Soft.
- **Right-click menu:** Shadeflip in the right-click menu on pages, on
  (default) or off.
- **Shortcut:** a link to change it. Dark Reader uses the same default
  shortcut, so turn Dark Reader off or rebind one of them.

## Contributing

Bug reports, translation fixes and small, focused changes are welcome.

- [CONTRIBUTING.md](CONTRIBUTING.md): set up, test, translate, open a pull
  request and release
- [ARCHITECTURE.md](ARCHITECTURE.md): what each file does, how a page is
  changed and what is stored
- [SECURITY.md](SECURITY.md): report a vulnerability in private
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)

## License

[BSD 3-Clause](LICENSE). The bundled Archivo font has its own licence, the
[SIL Open Font License](fonts/LICENSE.txt).
