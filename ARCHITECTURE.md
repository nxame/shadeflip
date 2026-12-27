# Architecture

Shadeflip is a Manifest V3 extension with one codebase for Firefox and Chromium
browsers. A content script on each page does the work. The background script
passes on clicks and shortcuts, and the menu and settings page show the state.

## Files

| File | What it does |
|---|---|
| `manifest.json` | Shared by Firefox and Chromium browsers |
| `content.js` | Measures the page, switches the site's own theme or asks for the filter, and handles requests from the menu, the button and the shortcut |
| `flip.css` | The invert filter |
| `background.js` | Toolbar button, shortcut, right-click menus, toolbar icon and tooltip. Adds `flip.css` to pages being flipped, passes the menu's requests to the page and holds choices made in private windows |
| `popup.html`, `popup.css`, `popup.js` | The menu |
| `options.html`, `options.css`, `options.js` | The settings page |
| `ui.js`, `look.css` | Shared by the menu and the settings page |
| `scene.js` | The sun and moon, drawn with WebGL |
| `fonts/` | Archivo, cut down to Western European letters, and its licence |
| `icons/` | Store icons, and a toolbar icon for each state |
| `_locales/` | The extension's text in each language |
| `site/` | The website, not part of the extension |
| `wrangler.jsonc` | Cloudflare hosting for the website |
| `.github/workflows/` | The release build, and IndexNow for the website |

## How a page is changed

1. `content.js` reads the site's setting. If it has a note of what worked last
   time, it applies that straight away. Then it measures the page's background
   colour. If that matches the setting, it does nothing more.
2. Otherwise it tries the site's own theme: the page's `prefers-color-scheme`
   rules, then the attributes and classes sites use for themes. It measures
   again after each try and keeps a change only if the page has the look the
   user asked for.
3. If that fails, it inverts the page with a CSS filter. Images, video, canvases
   and iframes are inverted back.

If the user then uses the site's own switch and the page moves away from the
setting, the site is set to Off.

### The filter

`flip.css` is added only to pages that need it. The content script makes up a
random attribute name for that page load, sets it on `<html>` and asks the
background script to add the rules with that name in place of
`data-shadeflip`. An inline filter stands in until the rules arrive, so the page
doesn't flash.

The random name keeps pages from detecting Shadeflip by a known attribute. It
changes on each load, so it can't link visits across sites.

## Triggers and actions

In `background.js`, `ACTIONS` holds what Shadeflip can do: `theme` steps the
site through Light, Dark and Off, and `popup` opens the menu. `TRIGGERS` says
which action the toolbar button and the shortcut start. The shortcut is the
`flip` command in the manifest.

## Storage

| Area | Key | Value |
|---|---|---|
| `sync` | `s:<hostname>` | The site's setting: `light`, `dark` or `off` |
| `sync` | `mode` | The global setting for sites without their own: `light`, `dark` or `off` |
| `sync` | `level` | How dark an inverted page gets: `0` Black, `1` Dim, `2` Soft |
| `sync` | `paused` | `true` while Shadeflip is off on all sites |
| `local` | `pageMenu` | Whether pages have the right-click menu, per device |
| `local` | `c:<hostname>` | What worked last time, so it can be applied before the page finishes loading |
| `session` | `t<tab id>` | Choices made in a private window |

There is one `sync` key per site because browsers limit the size of a single
item.

Privacy rules that changes must keep:

- Write a `c:` entry only for sites with their own setting. Visiting a site
  leaves nothing behind.
- Cache only names from the fixed list in `content.js`, never text from the
  page.
- Keep a site's setting from a private window in memory until the tab closes.
  Never save it.
- Make no network requests.
