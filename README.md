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
  [Releases](https://github.com/nxame/shadeflip/releases), unzip it, and follow
  the steps under [Try it locally](#try-it-locally).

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

## Releasing

Bump `version` in `manifest.json`. On the site, update the version, its
link and the date in the footer of all pages (`<p class="ver">`, six
languages), add an entry with an `id` such as `v1.1.0` to
`site/changelog.html`, and set the version in `site/llms.txt` and in
`softwareVersion` in `site/index.html`. Merge to `main`. Then either:

- on GitHub, open **Actions**, choose **Release**, click **Run workflow** and
  run it on `main`, or
- push a matching tag: `git tag v1.1.0 && git push origin v1.1.0`.

The Release workflow lints the extension, builds `shadeflip-<version>.zip` and
publishes a GitHub Release with it (it creates the tag when you use the
button). Upload the same zip to Firefox Add-ons and the Chrome Web Store.
Don't create the release by hand on the Releases page first, or the workflow
stops because the release already exists.

## Translations

The store name, summary, tooltips, the menu and the settings page are translated in
`_locales/`. The extension follows the browser's language. See [CONTRIBUTING.md](CONTRIBUTING.md) to fix one.

## Try it locally

### Firefox (140 or newer)

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and pick `manifest.json` in this folder.
3. Pin the Shadeflip button from the puzzle-piece menu if it isn't shown.

Temporary add-ons are removed when Firefox quits; repeat step 2 next time.

### Chrome, Edge, Brave, Vivaldi, Opera, Arc

1. Open `chrome://extensions` (or `edge://extensions`, etc.).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.
4. Pin Shadeflip from the puzzle-piece menu.

Tabs that were open before installing need a reload to pick up saved choices
automatically; clicking the button works on them straight away.

Extensions can't change browser pages (settings, extension stores, the new
tab page), so the button does nothing there.

## Files

| File | What it does |
|---|---|
| `manifest.json` | Manifest V3, shared by Firefox and Chromium browsers |
| `content.js` | Measures the page, switches the site's own theme or asks for the filter, handles what the menu, the button and the shortcut ask for |
| `flip.css` | The invert filter, active only while `<html data-shadeflip>` is set (the attribute name is swapped for a random one on each page load) |
| `background.js` | Toolbar click, shortcut and right-click menus, toolbar icon and tooltip, adds `flip.css` to pages being flipped |
| `popup.html`, `popup.css`, `popup.js` | The menu |
| `options.html`, `options.css`, `options.js` | Settings page |
| `ui.js`, `look.css` | Shared by the menu and the settings page |
| `scene.js` | The sun and moon, drawn with WebGL |
| `fonts/` | Archivo, cut down to the letters the menu uses, and its licence |
| `icons/` | Store icons, and a toolbar icon for each state (`off`, `light`, `dark`) |
| `_locales/` | The name, summary, tooltips, menu and settings page text in each language |

Settings live in `storage.sync` (one key per site, `s:<hostname>`, plus
`mode`, `level` and `paused`). The right-click menu on pages is
kept per device in `storage.local` (`pageMenu`). For sites with their own setting, what worked last time is
cached in `storage.local` so it can be applied before the page finishes
loading. Only names from a short fixed list are cached, never text from the page.
Sites without a setting leave nothing behind. Flips made in
private windows are kept in memory
(`storage.session`) until the tab closes and are never saved.

What starts an action is kept apart from the action itself. In `background.js`,
`ACTIONS` has `theme` (step the site) and `popup` (open the menu), and `TRIGGERS`
says which one a click and the shortcut start. To change that, change the name
there. The shortcut is a command of its own, `flip`. Up to 1.1.0 it was
`_execute_action`, the browser's own "click the button" command, so people who
update may have to set their keys once.

`flip.css` isn't added to every page. When a page needs flipping, the content
script makes up a random attribute name for that page load, sets it on
`<html>` and asks the background to add the flip rules with that name. Until they land, an inline filter stands in so the page doesn't
flash. This keeps pages from detecting Shadeflip by setting a known attribute, and a
new name per page means the name can't link visits across sites.
