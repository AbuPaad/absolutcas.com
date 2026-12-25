#!/usr/bin/env python3
"""Agent-readiness checks for absolutcas.com.

Mirrors the Ora "Is Agentic" audit items so a fix can be verified rather than
assumed: crawler access, content without JavaScript, agent-friendly 404s,
markdown content negotiation, developer discoverability, JSON-LD, sitemap,
trust pages and metadata completeness.

Usage:
    tools/agent_readiness_check.py                                  # live domain
    BASE_URL=http://127.0.0.1:8788 tools/agent_readiness_check.py   # a dev server

Exit code is non-zero if any check fails. Crawler-access and markdown checks
depend on the Cloudflare zone configuration, not on the repository, so they fail
against the live domain until the zone changes listed in the Group A checklist
are applied; they pass on a plain dev server only for the code-side items.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request

BASE = os.environ.get("BASE_URL", "https://absolutcas.com").rstrip("/")
TIMEOUT = 20

results = []


def check(section, name, passed, detail=""):
    results.append((section, name, passed, detail))


def fetch(path, ua=None, accept=None):
    req = urllib.request.Request(BASE + path)
    req.add_header("User-Agent", ua or "Mozilla/5.0 (compatible; agent-readiness-check)")
    if accept:
        req.add_header("Accept", accept)
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, {k.lower(): v for k, v in e.headers.items()}, e.read().decode("utf-8", "replace")
    except Exception as e:  # noqa: BLE001
        return 0, {}, str(e)


def text_of(html):
    html = re.sub(r"<script\b[^>]*>.*?</script>", " ", html, flags=re.S | re.I)
    html = re.sub(r"<style\b[^>]*>.*?</style>", " ", html, flags=re.S | re.I)
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", html)).strip()


# --- 1. Crawler and bot rules -------------------------------------------------
for ua in ("ClaudeBot/1.0", "ChatGPT-User/1.0", "Google-Extended", "DeepSeekBot/1.0",
           "GPTBot/1.0", "PerplexityBot/1.0", "CCBot/2.0", "anthropic-ai"):
    status, _, _ = fetch("/", ua=ua)
    check("1 crawler access", ua.split("/")[0], status == 200, f"HTTP {status}")

# --- 2. Content available without JavaScript ---------------------------------
status, headers, home = fetch("/", accept="text/html")
has_h1 = bool(re.search(r"<h1[\s>]", home, re.I))
readable = len(text_of(home))
check("2 no-JS content", "homepage 200", status == 200, f"HTTP {status}")
check("2 no-JS content", "H1 present", has_h1)
check("2 no-JS content", "readable text >= 500 chars", readable >= 500, f"{readable} chars")

# --- 3. Agent-friendly 404 ----------------------------------------------------
status, headers, body = fetch("/__ora-404-probe", accept="text/markdown")
ct = headers.get("content-type", "")
check("3 404", "nonexistent path returns 404", status == 404, f"HTTP {status}")
check("3 404", "404 body is markdown for Accept: text/markdown",
      status == 404 and "text/markdown" in ct and len(body.strip()) >= 20, f"content-type: {ct or 'none'}")

# --- 4. Markdown content negotiation -----------------------------------------
status, headers, body = fetch("/", accept="text/markdown")
ct = headers.get("content-type", "")
vary = headers.get("vary", "")
check("4 markdown negotiation", "Accept: text/markdown -> text/markdown",
      "text/markdown" in ct and len(body.strip()) > 0, f"content-type: {ct or 'none'}")
check("4 markdown negotiation", "Vary: Accept set", "accept" in vary.lower(), f"vary: {vary or 'none'}")
status, headers, _ = fetch("/", accept="text/html")
check("4 markdown negotiation", "Accept: text/html -> still HTML",
      "text/html" in headers.get("content-type", ""), f"content-type: {headers.get('content-type', 'none')}")

# --- 5. Developer resource discoverability -----------------------------------
status, _, body = fetch("/llms.txt")
check("5 developer resources", "llms.txt served", status == 200 and len(body) > 100, f"HTTP {status}")
check("5 developer resources", "llms.txt references the repository", "github.com" in body.lower())

# --- 6. JSON-LD structured data ----------------------------------------------
blocks = re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', home, re.S | re.I)
check("6 JSON-LD", "JSON-LD block present on homepage", len(blocks) > 0, f"{len(blocks)} block(s)")
if blocks:
    ok_json = True
    detail = ""
    types = []
    for b in blocks:
        try:
            data = json.loads(b.strip())
            graph = data.get("@graph", [data]) if isinstance(data, dict) else data
            for node in (graph if isinstance(graph, list) else [graph]):
                if isinstance(node, dict) and "@type" in node:
                    types.append(node["@type"])
        except Exception as e:  # noqa: BLE001
            ok_json = False
            detail = str(e)
    check("6 JSON-LD", "JSON-LD parses as valid JSON", ok_json, detail)
    check("6 JSON-LD", "identity type present (Organization/Product/WebSite)",
          any(t in ("Organization", "Product", "WebSite", "SoftwareApplication") for t in types),
          ", ".join(types))

# --- 7. Sitemap ---------------------------------------------------------------
status, headers, body = fetch("/sitemap.xml")
check("7 sitemap", "sitemap.xml served", status == 200 and "<urlset" in body, f"HTTP {status}")
check("7 sitemap", "sitemap content-type is XML", "xml" in headers.get("content-type", ""),
      f"content-type: {headers.get('content-type', 'none')}")
check("7 sitemap", "sitemap lists the homepage",
      "<loc>" in body and "absolutcas.com" in body)

# --- 8. Trust anchor pages ----------------------------------------------------
for path, label in (("/about/", "about"), ("/contact/", "contact"), ("/privacy/", "privacy")):
    status, _, body = fetch(path)
    length = len(text_of(body))
    check("8 trust pages", f"/{label}/ 200 with >= 500 chars",
          status == 200 and length >= 500, f"HTTP {status}, {length} chars")

# --- 9. Metadata completeness -------------------------------------------------
check("9 metadata", "html lang present", bool(re.search(r"<html[^>]+lang=", home, re.I)))
check("9 metadata", "canonical link present", 'rel="canonical"' in home)
check("9 metadata", "og:image present", 'property="og:image"' in home)
check("9 metadata", "og:type present", 'property="og:type"' in home)

# --- report -------------------------------------------------------------------
print(f"Agent readiness: {BASE}\n")
section = None
for sec, name, passed, detail in results:
    if sec != section:
        print(sec)
        section = sec
    mark = "\033[32mPASS\033[0m" if passed else "\033[31mFAIL\033[0m"
    print(f"  {mark} {name}" + (f"  ({detail})" if detail else ""))

total = len(results)
failed = sum(1 for *_, p, _ in results if not p)
print(f"\n{total - failed}/{total} checks passed")
sys.exit(1 if failed else 0)
