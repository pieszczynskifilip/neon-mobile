#!/usr/bin/env python3
"""Publiczne nagłówki RSS dla NEON Mobile. Uruchom: python pobierz.py plik.json"""
import datetime as dt
import gzip
import io
import json
import os
import re
import sys
import tempfile
import time
import unicodedata
import urllib.parse as urls
import urllib.request as web
import xml.etree.ElementTree as xml
from concurrent.futures import ThreadPoolExecutor
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from pathlib import Path

# Nazwa wydawcy, dozwolona domena, kategoria i stała ścieżka kanału.
FEEDS = (
    ("Bankier.pl", "bankier.pl", "market", "/rss/gielda.xml"),
    ("Bankier.pl", "bankier.pl", "macro", "/rss/wiadomosci.xml"),
    ("Bankier.pl", "bankier.pl", "market", "/rss/waluty.xml"),
    ("Polsat News", "polsatnews.pl", "world", "/rss/swiat.xml"),
    ("RMF24", "rmf24.pl", "world", "/fakty/swiat/feed"),
    ("Fed", "federalreserve.gov", "macro", "/feeds/press_monetary.xml"),
    ("CNBC", "cnbc.com", "market", "/id/100003114/device/rss/rss.html"),
)
MAX_BYTES = 2 * 1024 * 1024
MAX_AGE = 72 * 3600 * 1000
MAX_ITEMS = 14


def allowed(parts, domain):
    return parts.netloc.lower() in (domain, "www." + domain)


class SafeRedirect(web.HTTPRedirectHandler):
    max_redirections = 3

    def __init__(self, domain):
        self.domain = domain

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        parts = urls.urlsplit(newurl)
        if parts.scheme != "https" or not allowed(parts, self.domain):
            raise ValueError("Przekierowanie poza wydawcę")
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def download(feed):
    _, domain, _, path = feed
    request = web.Request("https://www." + domain + path, headers={
        "User-Agent": "NEON-Mobile-RSS/1.0",
        "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.1",
        "Accept-Encoding": "identity",
    })
    deadline = time.monotonic() + 18
    with web.build_opener(SafeRedirect(domain)).open(request, timeout=9) as response:
        if response.status != 200 or int(response.headers.get("Content-Length", 0)) > MAX_BYTES:
            raise ValueError("Nieprawidłowa odpowiedź RSS")
        encoding = response.headers.get("Content-Encoding", "identity").lower()
        body = bytearray()
        while len(body) <= MAX_BYTES:
            if time.monotonic() > deadline:
                raise TimeoutError("Czas pobierania RSS")
            block = response.read1(min(65536, MAX_BYTES + 1 - len(body)))
            if not block:
                break
            body.extend(block)
    if len(body) > MAX_BYTES:
        raise ValueError("Rozmiar kanału RSS")
    if encoding == "gzip":
        with gzip.GzipFile(fileobj=io.BytesIO(body)) as stream:
            body = stream.read(MAX_BYTES + 1)
    elif encoding != "identity":
        raise ValueError("Nieobsługiwane kodowanie")
    if not body or len(body) > MAX_BYTES:
        raise ValueError("Rozmiar kanału RSS")
    return bytes(body)


class PlainXML(xml.TreeBuilder):
    def doctype(self, *args):
        raise ValueError("Kanał RSS zawiera DTD")


class Headline(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.chunks = []

    def handle_data(self, data):
        if not self.cdata_elem:
            self.chunks.append(data)


def clean_title(raw):
    if not raw or len(raw) > 2000:
        return ""
    parser = Headline()
    parser.feed(raw)
    parser.close()
    value = " ".join(" ".join(parser.chunks).split())
    value = "".join(c for c in value if unicodedata.category(c) not in ("Cc", "Cf"))
    return value if 0 < len(value) <= 400 and "<" not in value and ">" not in value else ""


def article_url(raw, domain):
    if not raw or len(raw) > 2048 or any(c.isspace() or c in "\\<>\"'" for c in raw):
        return ""
    if raw.startswith("/") and not raw.startswith("//"):
        raw = "https://www." + domain + raw
    parts = urls.urlsplit(raw)
    if parts.scheme not in ("http", "https") or not allowed(parts, domain):
        return ""
    if parts.path in ("", "/") or parts.path.startswith("//"):
        return ""
    # Te kanały kierują do konkretnych ścieżek artykułów. Usuwamy parametry i fragmenty.
    return urls.urlunsplit(("https", parts.netloc.lower(), parts.path, "", ""))


def published(raw):
    try:
        if re.match(r"^\d{4}-\d\d-\d\d[T ]", raw):
            stamp = dt.datetime.fromisoformat(raw.replace("Z", "+00:00"))
        else:
            stamp = parsedate_to_datetime(raw)
        if stamp.tzinfo is None:
            return None
        return int(stamp.timestamp() * 1000)
    except (ValueError, TypeError, OverflowError, OSError):
        return None


def local(node):
    return node.tag.rsplit("}", 1)[-1].lower()


def parse(data, feed, now):
    if len(data) > MAX_BYTES:
        raise ValueError("Rozmiar kanału RSS")
    root = xml.fromstring(data, parser=xml.XMLParser(target=PlainXML()))
    source, domain, category, _ = feed
    rows = []
    for entry in root.iter():
        if local(entry) not in ("item", "entry"):
            continue
        fields = {}
        for node in entry:
            key = local(node)
            if key not in ("title", "pubdate", "published", "date", "updated", "link"):
                continue
            if key == "link" and node.get("rel", "alternate") != "alternate":
                continue
            text = node.get("href") if key == "link" and node.get("href") else "".join(node.itertext())
            if text.strip():
                fields.setdefault(key, text.strip())
        stamp = published(next((fields[k] for k in ("pubdate", "published", "date", "updated") if k in fields), ""))
        if stamp is None or not 0 <= now - stamp <= MAX_AGE:
            continue
        try:
            url = article_url(fields.get("link", ""), domain)
            title = clean_title(fields.get("title", ""))
        except (ValueError, UnicodeError):
            continue
        if title and url:
            rows.append(dict(title=title, source=source, url=url, time=stamp, category=category))
    return rows


def fetch(feed):
    try:
        data = download(feed)
        return parse(data, feed, int(time.time() * 1000))
    except Exception:
        # Awaria jednego wydawcy nie może zablokować pozostałych.
        return []


def assemble(groups, now):
    names = list(dict.fromkeys(f[0] for f in FEEDS))
    counts = dict.fromkeys(names, 0)
    items, paths, titles = [], set(), set()
    for row in sorted((r for g in groups for r in g), key=lambda r: r["time"], reverse=True):
        source = row["source"]
        if counts[source] >= MAX_ITEMS or not 0 <= now - row["time"] <= MAX_AGE:
            continue
        path = (source, urls.urlsplit(row["url"]).path.rstrip("/"))
        title = (source, row["title"].casefold())
        if path in paths or title in titles:
            continue
        paths.add(path)
        titles.add(title)
        counts[source] += 1
        items.append(row)
    ok = [s for s in names if counts[s]]
    failed = [s for s in names if not counts[s]]
    return dict(generated=now, ok=ok, failed=failed, items=items)


def save(output, report):
    if len(report["ok"]) < 2 or not report["items"]:
        return 1
    temp = None
    try:
        with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", dir=output.parent,
                                         prefix=".rss-", delete=False) as handle:
            temp = handle.name
            json.dump(report, handle, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
            handle.write("\n")
        os.replace(temp, output)
        temp = None
    finally:
        if temp is not None:
            try:
                os.unlink(temp)
            except OSError:
                pass
    return 0


def main(args):
    if len(args) != 1:
        print("Użycie: python pobierz.py plik.json", file=sys.stderr)
        return 1
    with ThreadPoolExecutor(max_workers=len(FEEDS)) as pool:
        groups = list(pool.map(fetch, FEEDS))
    result = assemble(groups, int(time.time() * 1000))
    try:
        return save(Path(args[0]), result)
    except OSError:
        print("Nie udało się zapisać prasówki.", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
