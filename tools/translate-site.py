#!/usr/bin/env python3
"""Build the translated copies of the site pages.

The English pages in site/ are the source. For each language file in
tools/translations/ this writes site/<lang>/<page> with the same HTML and the
translated text, and adds hreflang links and the language row to every
version, English included. Run it after changing one of the pages listed in
PAGES or a translation file:

    python3 tools/translate-site.py
    python3 tools/check-site.py

A translation file has an @ui section of key=value lines, then one section
per page: title=, desc= and crumb= lines, a --- line, and one line per text
block in the order the blocks appear in the English page. Run with --blocks
to print the English blocks with their numbers. {1}...{/1} stand for the
links and other tags of the English block, so a translation keeps them and
moves them to where they belong in its sentence.

If an English page gains or loses a block, the script stops and names the
page, so a translation can never drift out of step unnoticed.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent
SITE = ROOT.parent / "site"
ORIGIN = "https://shadeflip.com"
PAGES = ["index.html", "dark-mode-chrome-firefox.html", "light-mode.html", "dark-reader-alternative.html"]
# folder, hreflang code, og:locale, Chrome Web Store hl, name shown in the language row
LANGS = [
    ("es", "es", "es_ES", "es", "Español"),
    ("pt-br", "pt-BR", "pt_BR", "pt-BR", "Português (Brasil)"),
    ("de", "de", "de_DE", "de", "Deutsch"),
    ("fr", "fr", "fr_FR", "fr", "Français"),
    ("ja", "ja", "ja_JP", "ja", "日本語"),
]
BLOCK = re.compile(r"<(h1|h2|h3|p|li|th|td|figcaption)((?:\s[^>]*)?)>(.*?)</\1>", re.S)
FOOTER_KEYS = {
    "/": "l_home", "/how-it-works.html": "nav_how", "/shortcut.html": "nav_shortcut",
    "/privacy.html": "nav_privacy", "/support.html": "nav_support",
    "/dark-reader-alternative.html": "l_dra", "/light-mode.html": "l_light",
    "/dark-mode-chrome-firefox.html": "l_dmcf", "/dark-mode-for-one-website.html": "l_one",
    "/why-is-this-website-dark.html": "l_why", "/is-dark-mode-extension-safe.html": "l_safe",
    "/accessibility.html": "l_a11y", "/changelog.html": "l_changelog", "/press.html": "l_press",
    "/translate.html": "l_translate", "https://github.com/nxame/shadeflip": "l_source",
}


def tokenize(inner):
    """Swap the tags of a block for numbered tokens. Returns (text, {token: tag})."""
    tags, count = {}, [0]

    def atom(m):
        count[0] += 1
        tags["{%d}" % count[0]] = m.group(0)
        return "{%d}" % count[0]

    def pair(m):
        count[0] += 1
        i = count[0]
        tags["{%d}" % i] = m.group(1)
        tags["{/%d}" % i] = "</%s>" % m.group(2)
        return "{%d}%s{/%d}" % (i, m.group(3), i)

    text = re.sub(r'<span class="alt-key">.*?</span>|<img [^>]*>|<code>.*?</code>', atom, inner, flags=re.S)
    before = None
    while before != text:
        before = text
        text = re.sub(r"(<(a|b)(?:\s[^>]*)?>)((?:(?!<(?:a|b)[\s>]).)*?)</\2>", pair, text, flags=re.S)
    return text, tags


def blocks(html):
    """The translatable blocks of <main>: (start, end, tag, text, tags) in page order."""
    main = re.search(r"<main>(.*?)</main>", html, re.S)
    out = []
    for m in BLOCK.finditer(html, main.start(1), main.end(1)):
        tag, attrs, inner = m.groups()
        if 'class="stores"' in attrs or not inner.strip():
            continue
        text, tags = tokenize(inner.strip())
        out.append((m.start(3), m.end(3), tag, text, tags))
    return out


def read_translation(path):
    ui, pages, section, body = {}, {}, None, False
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("@"):
            section, body = line[1:], False
            if section != "ui":
                pages[section] = {"meta": {}, "lines": []}
        elif section == "ui":
            if "=" in line:
                k, v = line.split("=", 1)
                ui[k] = v
        elif line == "---":
            body = True
        elif body:
            pages[section]["lines"].append(line)
        elif "=" in line:
            k, v = line.split("=", 1)
            pages[section]["meta"][k] = v
    return ui, pages


def esc(s):
    return s.replace("&", "&amp;").replace('"', "&quot;")


def plain(s):
    return re.sub(r"\{/?\d+\}", "", s).strip()


def url_of(folder, page):
    path = "" if page == "index.html" else page
    return f"{ORIGIN}/{folder + '/' if folder else ''}{path}"


def local_href(folder, href):
    """Point an internal link at the translated page when there is one."""
    path, _, frag = href.partition("#")
    page = "index.html" if path == "/" else path.lstrip("/")
    if page in PAGES:
        path = f"/{folder}/" + ("" if page == "index.html" else page)
    return path + ("#" + frag if frag else "")


def hreflang_block(page):
    rows = [f'<link rel="alternate" hreflang="en" href="{url_of("", page)}">']
    rows += [f'<link rel="alternate" hreflang="{code}" href="{url_of(folder, page)}">' for folder, code, *_ in LANGS]
    rows.append(f'<link rel="alternate" hreflang="x-default" href="{url_of("", page)}">')
    return "\n".join(rows) + "\n"


def lang_row(page, current):
    def link(folder, code, name):
        href = "/" + (folder + "/" if folder else "") + ("" if page == "index.html" else page)
        cur = ' aria-current="true"' if folder == current else ""
        return f'<a href="{href}" lang="{code}" hreflang="{code}"{cur}>{name}</a>'
    links = [link("", "en", "English")] + [link(f, c, n) for f, c, _, _, n in LANGS]
    return '  <p class="lang-row">' + " ".join(links) + "</p>\n"


def with_alternates(html, page, current):
    """Add (or refresh) the hreflang links and the language row."""
    html = re.sub(r'<link rel="alternate" hreflang="[^"]*" href="[^"]*">\n', "", html)
    html = re.sub(r'  <p class="lang-row">.*?</p>\n', "", html)
    html = html.replace('<link rel="canonical"', hreflang_block(page) + '<link rel="canonical"', 1)
    return re.sub(r"(  <p>[^\n]*</p>\n</footer>)", lambda m: lang_row(page, current) + m.group(1), html, count=1)


def update_sitemap():
    path = SITE / "sitemap.xml"
    xml = path.read_text(encoding="utf-8")
    for folder, *_ in LANGS:
        if not (SITE / folder).exists():
            continue
        for page in PAGES:
            url = url_of(folder, page)
            if f"<loc>{url}</loc>" in xml:
                continue
            lastmod = re.search(r"<loc>%s</loc><lastmod>([^<]*)" % re.escape(url_of("", page)), xml).group(1)
            xml = xml.replace("</urlset>", f"  <url><loc>{url}</loc><lastmod>{lastmod}</lastmod></url>\n</urlset>")
    path.write_text(xml, encoding="utf-8")


def translate(page, english, folder, code, og_locale, hl, ui, tr):
    meta, lines = tr["meta"], tr["lines"]
    found = blocks(english)
    if len(found) != len(lines):
        sys.exit(f"{folder}/{page}: the English page has {len(found)} blocks, the translation has {len(lines)}.")
    html = english
    for (start, end, tag, text, tags), line in reversed(list(zip(found, lines))):
        missing = [t for t in tags if t not in line]
        if missing:
            sys.exit(f"{folder}/{page}: block {found.index((start, end, tag, text, tags))} lacks {missing}")
        out = line
        for token, markup in tags.items():
            markup = re.sub(r'href="(/[^"]*)"', lambda m: 'href="%s"' % local_href(folder, m.group(1)), markup)
            out = out.replace(token, markup)
        html = html[:start] + out + html[end:]
    h1 = plain(lines[0])

    # head
    old_title = re.search(r"<title>(.*?)</title>", html).group(1)
    old_desc = re.search(r'<meta name="description" content="([^"]*)">', html).group(1)
    old_alt = re.search(r'<meta property="og:image:alt" content="([^"]*)">', html).group(1)
    html = html.replace(old_title, esc(meta["title"])).replace(old_desc, esc(meta["desc"])).replace(old_alt, esc(ui["og_alt"]))
    html = html.replace('<html lang="en">', f'<html lang="{code}">', 1)
    html = html.replace('content="en_US"', f'content="{og_locale}"', 1)
    en_url, new_url = url_of("", page), url_of(folder, page)
    html = html.replace(f'<meta property="og:url" content="{en_url}">', f'<meta property="og:url" content="{new_url}">')
    html = html.replace(f'<link rel="canonical" href="{en_url}">', f'<link rel="canonical" href="{new_url}">')

    # structured data
    m = re.search(r'(<script type="application/ld\+json">\n)(.*?)(\n</script>)', html, re.S)
    data = json.loads(m.group(2))
    for node in data["@graph"]:
        kind = node.get("@type")
        if kind in ("Article", "WebPage", "TechArticle", "FAQPage"):
            node["@id"], node["url"], node["inLanguage"] = new_url + "#page", new_url, code
            for key in ("name", "headline"):
                if key in node:
                    node[key] = h1
            if "description" in node:
                node["description"] = meta["desc"]
            if kind == "FAQPage":
                qa, entries = found, []
                for i, (_, _, tag, _, _) in enumerate(qa):
                    if tag == "h3" and i + 1 < len(qa):
                        entries.append({"@type": "Question", "name": plain(lines[i]),
                                        "acceptedAnswer": {"@type": "Answer", "text": plain(lines[i + 1])}})
                node["mainEntity"] = entries
        elif kind == "BreadcrumbList":
            node["itemListElement"][0]["item"] = url_of(folder, "index.html")
            node["itemListElement"][1]["name"] = meta.get("crumb", h1)
            node["itemListElement"][1]["item"] = new_url
    html = html[:m.start(2)] + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + html[m.end(2):]

    # header, footer and shared strings
    def menu_link(m):
        href, rest, label = m.group(1), m.group(2), m.group(3)
        key = FOOTER_KEYS.get(href)
        if not key:
            return m.group(0)
        new = local_href(folder, href) if href.startswith("/") else href
        return f'<li><a href="{new}"{rest}>{ui[key]}</a></li>'
    html = re.sub(r'<li><a href="([^"]+)"([^>]*)>([^<]*)</a></li>', menu_link, html)
    html = html.replace('<a href="/" class="brand">', f'<a href="/{folder}/" class="brand">')
    html = html.replace("<h2>Add Extension</h2>", f"<h2>{ui['f_add']}</h2>")
    html = html.replace("<h2>Guides</h2>", f"<h2>{ui['f_guides']}</h2>").replace("<h2>Project</h2>", f"<h2>{ui['f_project']}</h2>")
    html = html.replace('alt="Available in the Chrome Web Store"', f'alt="{esc(ui["alt_cws"])}"')
    html = html.replace('alt="Get the add-on for Firefox"', f'alt="{esc(ui["alt_amo"])}"')
    html = html.replace('alt="Shadeflip toggle button"', f'alt="{esc(ui["btn_alt"])}"')
    html = html.replace("https://chromewebstore.google.com/detail/shadeflip/nbdfmpknchaboakjefemnlkfffjohkjk\"",
                        f"https://chromewebstore.google.com/detail/shadeflip/nbdfmpknchaboakjefemnlkfffjohkjk?hl={hl}\"")
    html = html.replace("https://addons.mozilla.org/en-US/firefox/addon/shadeflip/", "https://addons.mozilla.org/firefox/addon/shadeflip/")
    credit = re.search(r"  <p>(A project by .*?)</p>\n</footer>", html, re.S)
    _, ctags = tokenize(credit.group(1))
    line = ui["credit"]
    for token, markup in ctags.items():
        line = line.replace(token, markup)
    html = html[:credit.start(1)] + line + html[credit.end(1):]
    if page == "index.html":
        html = html.replace("Before: the site's normal colors.", ui["flip_l"])
        html = html.replace("After one click. It stays this way on your next visit.", ui["flip_d"])
        shot = re.search(r'<img src="/screenshot.png"[^>]*alt="([^"]*)"', html)
        html = html[:shot.start(1)] + esc(ui["shot_alt"]) + html[shot.end(1):]
    return with_alternates(html, page, folder)


def main():
    if "--blocks" in sys.argv:
        for page in PAGES:
            print("@" + page)
            for i, (_, _, tag, text, _) in enumerate(blocks((SITE / page).read_text(encoding="utf-8"))):
                print(f"{i:3} {tag:10} {text}")
        return
    english = {}
    for page in PAGES:
        html = with_alternates((SITE / page).read_text(encoding="utf-8"), page, "")
        (SITE / page).write_text(html, encoding="utf-8")
        english[page] = html
    for folder, code, og_locale, hl, _ in LANGS:
        path = ROOT / "translations" / f"{folder}.txt"
        if not path.exists():
            print(f"skipped {folder}: no {path.name}")
            continue
        ui, pages = read_translation(path)
        (SITE / folder).mkdir(exist_ok=True)
        for page in PAGES:
            out = translate(page, english[page], folder, code, og_locale, hl, ui, pages[page])
            (SITE / folder / page).write_text(out, encoding="utf-8")
        print(f"wrote {folder}: {len(PAGES)} pages")
    update_sitemap()


if __name__ == "__main__":
    main()
