#!/usr/bin/env python3
"""Submit site pages to IndexNow (Bing and the engines that share it).

Run by .github/workflows/pages.yml after a deploy.

  push:              submits the pages changed by the pushed commit
  workflow_dispatch: submits every page in site/sitemap.xml

Pass --dry-run as the second argument to print the request and not send it.
"""
import json
import os
import re
import subprocess
import sys
import urllib.request

HOST = "shadeflip.com"
ENDPOINT = "https://www.bing.com/indexnow"


def url_for(path):
    """site/index.html -> https://shadeflip.com/, site/de/x.html -> .../de/x.html"""
    rel = path[len("site/"):]
    if rel == "index.html" or rel.endswith("/index.html"):
        rel = rel[: -len("index.html")]
    return f"https://{HOST}/{rel}"


def changed_pages():
    out = subprocess.run(
        ["git", "diff", "--name-only", "--diff-filter=AM", "HEAD^", "HEAD", "--", "site"],
        check=True, capture_output=True, text=True,
    ).stdout.split()
    return [url_for(p) for p in out if p.endswith(".html") and not p.endswith("404.html")]


def all_pages():
    with open("site/sitemap.xml", encoding="utf-8") as f:
        return re.findall(r"<loc>([^<]+)</loc>", f.read())


def main():
    event = sys.argv[1] if len(sys.argv) > 1 else "push"
    dry = "--dry-run" in sys.argv
    key = os.environ["INDEXNOW_KEY"]
    urls = all_pages() if event == "workflow_dispatch" else changed_pages()
    if not urls:
        print("No pages changed, nothing to submit.")
        return
    body = {
        "host": HOST,
        "key": key,
        "keyLocation": f"https://{HOST}/{key}.txt",
        "urlList": urls,
    }
    print("\n".join(urls))
    if dry:
        print(json.dumps(body, indent=2))
        return
    req = urllib.request.Request(
        ENDPOINT,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json; charset=utf-8"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        # 200: received. 202: received, key check pending.
        print("IndexNow answered", resp.status)


if __name__ == "__main__":
    main()
