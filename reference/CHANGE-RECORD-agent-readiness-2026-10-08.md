# Change record — agent-readiness pass (Group B)

**Date:** 2026-10-08
**Repo:** `~/musings/paadweb` (`AbuPaad/absolutcas.com`)
**Trigger:** Ora "Is Agentic" audit of https://absolutcas.com (46/100). This session implements the
repo-side fixes only (Group B). The Cloudflare zone changes (Group A) are written up separately in
`CLOUDFLARE-ZONE-CHANGES.md` and are **not** applied.
**Deploy status:** NOT deployed. Nothing in this record is live yet.

## Why items 1 and 4 are not in this record

Two audit items are Cloudflare zone configuration, not repository code, and were measured live:

- **Item 1 (crawler blocking).** `ClaudeBot`, `Claude-Web`, `anthropic-ai` and `Bytespider` receive
  `403 "Your request was blocked."` at the edge, while `GPTBot`, `CCBot`, `PerplexityBot`,
  `Google-Extended` and `DeepSeekBot` return 200. Zone `5d2cd25b07800d2cae146504fcee64c8` reports
  `ai_training: "disallow"`, `is_robots_txt_managed: true`, `crawler_protection: "disabled"`.
- **Item 4 (markdown negotiation).** The homepage always answers `content-type: text/html` with no
  `Vary`. This is Cloudflare's "Markdown for Agents" zone feature, which is not enabled.

Both are actioned in `CLOUDFLARE-ZONE-CHANGES.md`.

## Files created

| Path | What |
|---|---|
| `public/about/index.html` | New trust page. ~1730 chars of readable text. |
| `public/contact/index.html` | New trust page. ~1550 chars. Points at GitHub as the contact channel (no public email exists in the repo). |
| `public/privacy/index.html` | New trust page. ~1860 chars. Describes the actual data flow: email only, Cloudflare D1 storage, Brevo sending, no cookies or analytics. |
| `public/sitemap.xml` | Six URLs (`/`, `/apps/`, `/emulator/`, `/about/`, `/contact/`, `/privacy/`) with `lastmod`. |
| `public/robots.txt` | `Allow: /` plus named AI-crawler allow blocks and a `Sitemap:` line. |
| `public/llms.txt` | Project summary, page list, developer-resource links, per the llms.txt convention. |
| `public/assets/img/og-card.png` | 1200x630 Open Graph / Twitter card. Text-only (the available product photo is a white-background shot that reads as a block on dark). |
| `tools/agent_readiness_check.py` | Runnable checker for every audit item; exits non-zero on any failure. |

## Files modified

| Path | Change |
|---|---|
| `public/index.html` | Added `canonical`, `og:image` (+ width/height/alt), `twitter:card`, a JSON-LD graph (`Organization` + `WebSite` + `Product`, no `offers`), a visually-hidden `<h1 class="sr-only">`, and `About`/`Contact`/`Privacy` footer links. |
| `public/apps/index.html` | Added `canonical`, `og:*`, `twitter:card`; added the three trust links to the footer. |
| `public/emulator/index.html` | Same metadata additions and footer links. |
| `public/assets/site.css` | Added `.sr-only` (used only by the landing `<h1>`) and styles for the trust pages. Existing rules untouched. |
| `SITE-COPY.md` | Appended PART 6 recording the new slot ids; PART 5 items 1 and 7 marked resolved. |

## Deliberate design decisions

- **The homepage `<h1>` is visually hidden.** The hero headline was deliberately removed on
  2026-10-05 (retired L1.6/L1.7, "two buttons on the pale ground"). Restoring a visible headline
  would undo that decision, so the H1 is `.sr-only`: present for assistive tech and for machines that
  parse document structure, invisible to sighted visitors. If you want a visible headline instead,
  it is a one-line change.
- **No `Product.offers` in the JSON-LD.** Nothing is for sale; a price or availability claim needs a
  real mechanism, so the `Product` node carries name/description/brand/category only.
- **The OG image has no product photo.** `assets/img/fx82.jpg` is a white-background shot; on a dark
  card it reads as a pasted white rectangle. A clean wordmark card was preferred over a mangled one.

## Verification

Run against a local static server rooted at `public/`:

```
BASE_URL=http://127.0.0.1:8788 python3 tools/agent_readiness_check.py
```

Result: **27/31 checks pass.** The 4 failures are the Group A items (markdown negotiation, markdown
404 body) which no repository change can satisfy. Confirmed locally: homepage H1 present, 2928 chars
of readable text, JSON-LD parses (`Organization`, `WebSite`, `Product`), sitemap served as XML,
`llms.txt` served and links the repository, and all three trust pages return 200 with >500 chars.

Pre-deploy check: `npx wrangler deploy --dry-run` reads all 86 asset files with no error.

**Not yet verified:** `public/robots.txt` may be shadowed by Cloudflare's zone-managed robots.txt
(`is_robots_txt_managed: true`); this is called out in the Group A checklist.

## Remaining recommendations

- **Group A** (`CLOUDFLARE-ZONE-CHANGES.md`): unblock the AI crawlers, enable Markdown for Agents,
  decide on managed robots.txt.
- **No public contact email exists.** `/contact/` routes everything to GitHub. Give me an address if
  you want one published.
- **Submit the sitemap** to Google Search Console and Bing Webmaster after deploy.
- `SITE-COPY.md` PART 5 retains the older flags (ESP32-S3 spec, `$5` mechanism, dead `#features`
  anchor) which this pass did not touch.
