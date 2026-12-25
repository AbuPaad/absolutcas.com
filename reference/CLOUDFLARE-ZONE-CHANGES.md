# Cloudflare zone changes for agent readiness (Group A)

**Status:** SAVED, NOT APPLIED. These are dashboard / API changes on the Cloudflare zone, not
repository code, so they are yours to run. Nothing here has been changed.

**Zone:** `absolutcas.com`, id `5d2cd25b07800d2cae146504fcee64c8`, account
`b614823f2dc7db64e839195751a39599`, plan **Free Website**.

Measured on 2026-10-08 with `curl`.

---

## A1. Unblock the AI crawlers (audit item 1)

**Symptom.** `ClaudeBot`, `Claude-Web`, `anthropic-ai` and `Bytespider` get
`403 "Your request was blocked."`; `GPTBot`, `CCBot`, `PerplexityBot`, `Google-Extended` and
`DeepSeekBot` get 200.

**Cause.** Zone Bot Management reports:

```
fight_mode:              false
ai_bots_protection:      only_on_ad_pages
crawler_protection:      disabled
ai_training:             disallow        <-- the block
ai_search:               disabled
ai_user:                 disabled
is_robots_txt_managed:   true
```

`ai_training: disallow` is what denies the training crawlers.

**Fix (dashboard).** Cloudflare dashboard > select `absolutcas.com` > **Security > Bots** (or the
**AI Crawl Control** / **AI Audit** view) > set AI training / crawler access so the agents the audit
checks are allowed. The narrow version is to allow `ClaudeBot` specifically; the broad version is to
allow AI training generally. Your call: this is your anti-scraping posture.

**Fix (API).** `PUT /zones/{zone_id}/bot_management` with the desired `ai_training` value. The MCP
tool is `mcp__cloudflare__put_zones_bot_management`. Get current state with
`mcp__cloudflare__get_zones_bot_management`.

**Verify.** `curl -sS -o /dev/null -w '%{http_code}\n' -A 'ClaudeBot/1.0' https://absolutcas.com/`
should print `200`, not `403`.

---

## A2. Enable Markdown content negotiation (audit item 4, and the rest of item 3)

**Symptom.** `curl -H 'Accept: text/markdown' https://absolutcas.com/` returns `content-type:
text/html` and no `Vary`. The audit fails item 4 and gives item 3 partial credit for a missing
Markdown 404 body.

**Fix.** Enable Cloudflare **Markdown for Agents** on the zone (Cloudflare converts the HTML to
Markdown at the edge when the request carries `Accept: text/markdown`, emitting
`content-type: text/markdown`, `Vary: accept`, `x-markdown-tokens`). It is a zone-level toggle.

**Caveat.** I could not confirm from the API that this feature is available on the **Free** plan.
If it is not, the fallback is a Worker change: add an `/index.md` mirror and handle `Accept:
text/markdown` for `/` and for unmatched paths (the 404), setting `Vary: Accept`. That is real code,
so it is a separate decision and I have not written it.

**This also fixes item 3.** Once the edge converts responses, a request with `Accept: text/markdown`
to a nonexistent path returns a Markdown body with the 404 status, which is what item 3 wants.

**Verify both:**

```
curl -sS -L -i -H 'Accept: text/markdown' https://absolutcas.com/ | head -20
curl -sS -L -i -H 'Accept: text/html'     https://absolutcas.com/ | head -20
curl -sS -L -i -H 'Accept: text/markdown' https://absolutcas.com/__ora-404-probe | head -20
```

Expect `text/markdown` + `Vary: accept` on the first and third, `text/html` on the second, and HTTP
404 on the third.

---

## A3. robots.txt ownership (affects audit item 1 evidence)

The zone has `is_robots_txt_managed: true`, yet `https://absolutcas.com/robots.txt` currently returns
the site's 404 page. A `public/robots.txt` now ships in the repo (Group B). Two possible outcomes on
deploy, both acceptable but worth checking:

- If our file is served, item 1's robots evidence is satisfied and no zone change is needed.
- If Cloudflare's managed robots.txt shadows it, turn **off** managed robots.txt for the zone (or
  configure the rules there to match `public/robots.txt`).

**Verify after deploy:** `curl -sS https://absolutcas.com/robots.txt` should print the file from the
repo (starts `# robots.txt for absolutcas.com`, ends with the `Sitemap:` line), not HTML.

---

## A4. Optional, after A2

- Configure the zone **Content-Signal** header if you want to state `ai-train` / `search` /
  `ai-input` policy explicitly. Markdown for Agents sets a default; adjust to taste.

---

## Order

1. A1 (unblocks the crawlers the audit weighs most).
2. A2 (turns item 4 from Failed to Passed and completes item 3).
3. A3 (only if our robots.txt is shadowed).
4. A4 (optional).

After A1 and A2, re-run `tools/agent_readiness_check.py` against the live domain; the four
crawler/markdown checks that cannot pass locally should go green.
