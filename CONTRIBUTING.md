# Contributing to Shadeflip

Thanks for helping. Shadeflip is kept small on purpose, so the most useful
contributions are bug reports, translation fixes and small, focused changes.

## Report a bug

[Open an issue](https://github.com/nxame/shadeflip/issues) with:

- the site's address,
- your browser and its version,
- what the site was set to (Light, Dark or Off) and what you saw,
- a screenshot if you can.

## Fix a translation

Each language has one file: `_locales/<code>/messages.json`, where `<code>` is
the language code, such as `de` for German or `pt_BR` for Portuguese (Brazil).
`_locales/en/messages.json` is the original.

Change only the text in `"message"`. The first four entries are what the
stores and the browser show:

| Entry | Where it shows | Limit |
|---|---|---|
| `extName` | The name in the store and on the extensions page | 75 characters. Keep "Shadeflip" first and untranslated |
| `extDescription` | The one-line summary in the store | 132 characters |
| `actionTitle` | The toolbar button's tooltip before a site is set | Keep it short |
| `commandDescription` | The shortcut's label on the browser's shortcuts page | Keep it short |

The rest is the settings page (entries starting with `opt`, `global`, `site`,
`click` or `rate`), the menu (`settings`, `darkness`, `turnOn`, and entries
starting with `level`, `remember`, `note` or `why`), the state names (entries
starting with `state` or `is`) and the tooltip once a site is set (`tipState`,
`tipUnsaved`). Keep `$1`, `$2` and `$3` in the text as they are. The extension
puts the site, a state name or an account name there.
Leave `lang` alone: it is the language code of the file.

Use the words your language's browsers use for "dark mode" and "light mode".
You can edit the file on GitHub with the pencil icon and propose the change
from there. If you'd rather not edit a file, open an issue with the language,
the current text and your text.

Most translations were written without a native speaker, so corrections are
welcome even for small things.

### Add a language

Open an issue first. Chrome accepts a fixed list of language codes
([list](https://developer.chrome.com/docs/extensions/reference/api/i18n#locales)),
so a new folder has to use one of them. Right-to-left languages are not
included yet.

## Change the code

- Plain JavaScript, CSS and HTML. No dependencies and no build step.
- One codebase for Firefox and Chromium browsers (Manifest V3).
- Keep it small. A change that adds a setting, a permission or a network
  request needs a strong reason. Open an issue to discuss it first.
- Use `example.com` (or a subdomain of it) wherever an example domain is
  needed.
- Test in both Firefox and a Chromium browser. The README has the steps to
  load the folder locally.
- Test the menu, and the click and the shortcut without it.
- Check a page with its own dark theme, a page with none, and a page with a
  large dark banner or video player.

Branch names are `feat/<what-it-does>`, `fix/<what-it-does>` or
`chore/<what-it-does>`.

## License

By contributing you agree that your work is released under the
[BSD 3-Clause License](LICENSE).
