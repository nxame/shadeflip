# Contributing to Shadeflip

Shadeflip is a browser extension for Firefox and Chromium browsers, written in
plain JavaScript, CSS and HTML. It has no dependencies and no build step: the
files in the repository are the files that ship.

By taking part you agree to the [code of conduct](CODE_OF_CONDUCT.md).

- [Report a bug](#report-a-bug)
- [Set up](#set-up)
- [Make a change](#make-a-change)
- [Translate](#translate)
- [Work on the website](#work-on-the-website)
- [Release](#release)

## Report a bug

[Open an issue](https://github.com/nxame/shadeflip/issues/new/choose) and fill
in the form. The site's address and your browser's version help most. Report
security problems in private, as described in [SECURITY.md](SECURITY.md).

## Set up

```sh
git clone https://github.com/nxame/shadeflip.git
cd shadeflip
```

To run the extension you need only a browser. The lint and the website preview
use `npx`, which comes with [Node.js](https://nodejs.org).

### Load the extension

Firefox, from the oldest version allowed by `strict_min_version` in
`manifest.json`:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on…** and pick `manifest.json`.
3. Pin Shadeflip from the puzzle-piece menu if its button isn't shown.

Firefox removes temporary add-ons when it quits.

Chrome, Edge, Brave and other Chromium browsers:

1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick the repository folder.
4. Pin Shadeflip from the puzzle-piece menu.

After an edit, click the reload button on the extension's card, then reload
the page you are testing on.

## Make a change

Open an issue first if the change adds a setting, a permission or a network
request. Those need a strong reason. Small fixes can go straight to a pull
request.

[ARCHITECTURE.md](ARCHITECTURE.md) explains what each file does and how a page
is changed.

### Code guidelines

- Use plain JavaScript, CSS and HTML, with no dependencies.
- Keep one codebase for all browsers. Where they differ, check whether the API
  exists.
- Take text shown to users from `_locales/`, with the English text as the
  fallback in the code. Add a new string to all language files.
- Use `example.com` or a subdomain of it wherever an example domain is needed.
- Write comments that explain why the code does something. History belongs in
  commit messages.
- If you add a file or folder to the extension, add it to the `Build zip` step in
  `.github/workflows/release.yml`. The zip holds only what is listed there.

### Test

There is no automated test suite, so test by hand in Firefox and in a Chromium
browser:

- the menu, the shortcut and the right-click menus
- the settings page
- a page with its own dark theme
- a page with only one look
- a page with a large dark banner or video player
- a private window, where a site's setting must not be saved (allow the
  extension in private windows first)

Then run the linter:

```sh
npx web-ext lint --ignore-files "site/**" ".github/**" "*.md"
```

It gives one expected warning, about `background.service_worker`. Chromium
needs that key and Firefox ignores it.

### Open a pull request

1. Fork the repository and create a branch from `main`. Name it
   `feat/<what-it-does>`, `fix/<what-it-does>` or `chore/<what-it-does>`.
2. Keep the pull request to one change.
3. Say what changed, why, and which browsers you tested in. Add screenshots if
   the change is visible.
4. If you changed how Shadeflip works or what it stores, update
   [ARCHITECTURE.md](ARCHITECTURE.md) too.

## Translate

Each language has one file, `_locales/<code>/messages.json`.
`_locales/en/messages.json` is the original. You can edit a file on GitHub with
the pencil icon and propose the change from there. If you'd rather not edit a
file, [open an issue](https://github.com/nxame/shadeflip/issues/new/choose) with
the current text and yours.

- Change only the text in `"message"`.
- Keep "Shadeflip" untranslated.
- Keep `$1` in the text. The extension puts a name there.
- Don't change `lang`. It is the file's language code.
- Use the words your language's browsers use for "dark mode" and "light mode".
- Norwegian has two folders, `nb` and `no`. Make the same change in both.

The stores limit the length of two entries:

| Entry | Where it shows | Limit |
|---|---|---|
| `extName` | The name in the store and on the extensions page. "Shadeflip" comes first | 75 characters |
| `extDescription` | The summary in the store | 132 characters |

Other entries appear on buttons and in tooltips, so keep them about as long as
the English. To see where one is used, search the code for its name.

To add a language, open an issue first. The folder name has to be one of the
[codes Chrome accepts](https://developer.chrome.com/docs/extensions/reference/api/i18n#locales).
Right-to-left languages are not supported yet.

## Work on the website

[shadeflip.com](https://shadeflip.com) is the static files in `site/`. English
pages are at the top level and translations are in a folder per language, with
the same file names. A change to an English page usually needs the same change
in the translations.

When you change a page's text, update its `dateModified` and its `lastmod` in
`sitemap.xml`.

Preview it locally:

```sh
npx wrangler dev
```

Cloudflare deploys `site/` when a change reaches `main`, using
`wrangler.jsonc`. The IndexNow workflow then tells search engines which pages
changed.

## Release

This part is for maintainers.

1. Update `version` in `manifest.json` in a pull request and merge it.
2. Start the [Release workflow](.github/workflows/release.yml) in one of two
   ways:
   - On GitHub, open **Actions > Release** and run the workflow on `main`. It
     creates the tag.
   - Push a tag that matches the manifest:

     ```sh
     git switch main
     git pull
     git tag v<version>
     git push origin v<version>
     ```

3. The workflow lints the extension, builds `shadeflip-<version>.zip` and
   publishes a GitHub release with it. Don't create the release by hand first:
   the workflow stops if it already exists.
4. Upload the zip to
   [Firefox Add-ons](https://addons.mozilla.org/developers/) and the
   [Chrome Web Store](https://chrome.google.com/webstore/devconsole).
5. Update the website, in all languages:
   - a new entry in `changelog.html`, with `id="v<version>"` on its heading
   - the version, link and date in the footer, `<p class="ver">`
   - `softwareVersion` in `index.html` and `text.html`
   - the version in `llms.txt`
   - pages that describe something the release changed

## License

By contributing you agree that your work is released under the
[BSD 3-Clause License](LICENSE).
