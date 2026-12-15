#!/usr/bin/env python3
"""Check the static site before it is deployed.

- every internal link points at a file that exists
- every #anchor in an internal link exists on the target page
- every JSON-LD block parses
- every page is in sitemap.xml (404.html excepted)
- hreflang links are reciprocal: if A lists B, B lists A

Exits 1 and lists the problems if any check fails.
"""
import json
import pathlib
import re
import sys

SITE = pathlib.Path(__file__).resolve().parent.parent / "site"
ORIGIN = "https://shadeflip.com"
problems = []
pages = sorted(SITE.rglob("*.html"))
text = {p: p.read_text(encoding="utf-8") for p in pages}


def target(href):
    path = href.split("#")[0].split("?")[0]
    if path.endswith("/"):
        path += "index.html"
    return SITE / path.lstrip("/")


for page, html in text.items():
    name = page.relative_to(SITE)
    for href in re.findall(r'(?:href|src)="(/[^"]*)"', html):
        dest = target(href)
        if not dest.exists():
            problems.append(f"{name}: broken link {href}")
        elif "#" in href and dest in text:
            anchor = href.split("#", 1)[1]
            if anchor and f'id="{anchor}"' not in text[dest]:
                problems.append(f"{name}: no #{anchor} on {href.split('#')[0]}")
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', html, re.S):
        try:
            json.loads(block)
        except ValueError as err:
            problems.append(f"{name}: JSON-LD does not parse ({err})")
    for lang, href in re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"', html):
        if not href.startswith(ORIGIN):
            problems.append(f"{name}: hreflang {lang} is not an absolute {ORIGIN} URL")
            continue
        dest = target(href[len(ORIGIN):] or "/")
        if dest not in text:
            problems.append(f"{name}: hreflang {lang} points at a missing page {href}")
            continue
        own = ORIGIN + "/" + str(name).replace("index.html", "")
        if f'href="{own}"' not in "".join(
            re.findall(r'<link rel="alternate" hreflang="[^"]+" href="[^"]+"', text[dest])
        ):
            problems.append(f"{name}: {href} does not link back with hreflang")

sitemap = (SITE / "sitemap.xml").read_text(encoding="utf-8")
for page in pages:
    name = str(page.relative_to(SITE))
    if name == "404.html":
        continue
    url = ORIGIN + "/" + name.replace("index.html", "")
    if f"<loc>{url}</loc>" not in sitemap:
        problems.append(f"{name}: not in sitemap.xml")

if problems:
    print("\n".join(problems))
    sys.exit(1)
print(f"{len(pages)} pages checked, no problems.")
