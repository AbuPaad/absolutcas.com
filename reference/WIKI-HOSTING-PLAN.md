# Plan — publish the NumOS wiki at `wiki.absolutcas.com`, gated by a Cloudflare Access Service Token

**Written 2026-10-14 for the agent holding the Cloudflare MCP credentials** (the `dev`
profile's Cloudflare MCP is configured but unauthenticated — `no cached tokens found` — so
the split below assumes this doc's reader has the working MCP and write scope).

**IMPLEMENTED 2026-10-14 — this plan is done; it is now a record, not a to-do.**
Access app `wiki` (`5dcdebeb-bdb5-4f31-8560-20653bc94645`, aud `e6939835…a733350`) with both
policy rows, service token `llmwiki-view` (id `bca6647b-ad1e-4490-a252-b29855a8af30`, secret in
`~/wiki/.access-service-token`, mode 600), CNAME created, ingress applied, tunnel restarted. Live checks:
302 to the Access login with `kid=` = the app's `aud` wearing no headers, **200** wearing the
token pair. Change record: `~/.hermes/change-records/2026-10-14-llmwiki-access-hosting.md`.

**One correction to §7, found by running it:** the "origin must serve with a foreign Host
(i.e. what cloudflared will send)" check is wrong and fails with **403** — the viewer
allowlists the Host header (`validateOriginHeaders` → `buildAcceptableHostHeaders` in
`@atomicstrata/llmwiki-core`), accepting only `<bind host>:<port>` plus `localhost:<port>`.
The ingress rule therefore needs `httpHostHeader: 127.0.0.1:8776`, and without it the public
hostname would be 403 for everyone. Use
`curl -H 'Host: 127.0.0.1:8776' http://127.0.0.1:8776/` as the pre-flight instead.

Half the work is already done and verified on this host. Do not redo it. Read
"A: already done" before touching anything.

---

## 1. What is being published, and why this shape

`~/wiki` is an llmwiki knowledge base for NumOS: 75 compiled pages, 51 sources, with
paragraph-level citations, an `index.md`, a generated `MOC.md` and a 768-dim local
embedding index. `llmwiki view` serves a **read-only** browser UI over it (search, page
metadata, graph, freshness badges, citation chips).

Chosen shape: **the viewer stays on loopback; the existing cloudflared tunnel publishes it
at `wiki.absolutcas.com`; Cloudflare Access admits only a Service Token.**

Rejected alternative worth recording, because it looks simpler and is not: a Worker route
on `absolutcas.com` with an `Authorization: Bearer` check. `wrangler.jsonc` sets
`run_worker_first: ["/api/*"]`, so that means editing the live Worker **and** deploying —
and the site repo currently has **uncommitted work in progress** (§6). It would also loop
Cloudflare's edge back to this host's own tunnel. And `llmwiki export` has no HTML target
(only `llms.txt`, JSON, GraphML, Marp, OKF), so a static-only path loses the viewer's UI
entirely.

**What the viewer exposes is the whole wiki** — including the unpublished crowdfunding,
pricing and competitor material. Read-only, but read-only is not "safe": the token is the
only control. Treat it as a real secret.

---

## 2. Current state on this host (verified, this session)

| Thing | State |
|---|---|
| `llmwiki-view.service` (systemd **user** unit) | **enabled + active** |
| Bind | `127.0.0.1:8776` **only** — LAN address refused (verified) |
| `GET http://127.0.0.1:8776/` | **200**, `<title>llmwiki viewer</title>` |
| `Linger` | `yes` — user units survive logout |
| Tunnel | `af90365f-1d37-46b4-9025-a8994e3861fb` |
| Tunnel config | `~/.cloudflared/config.yml` |
| Tunnel unit | `cloudflared-hermes.service` (**active**) |
| Existing hostnames on that tunnel | `hermes.absolutcas.com` -> `127.0.0.1:8778`, `bots.absolutcas.com` -> `127.0.0.1:8799`, then `- service: http_status:404` |
| `cloudflared` auth | `~/.cloudflared/cert.pem` present -> **`tunnel route dns` works from this host** |
| Ingress snippet | `~/wiki/cloudflared-ingress-snippet.yml` — **applied 2026-10-14** (with `httpHostHeader` added; see the correction above) |
| Runbook | `~/wiki/HOSTING.md` |
| Change record | `~/.hermes/change-records/2026-10-14-llmwiki-kb-and-hosting.md` |

### The unit passes NEITHER `--host` NOR `--allow-lan`, and that is load-bearing

The viewer's privacy gate rejects the pair alone:

```
Error: Privacy gate: --host and --allow-lan must be supplied together.
Use both to bind beyond loopback, or neither to keep the viewer on 127.0.0.1.
```

So passing neither is the **only** way to obtain the loopback default. **Never add
`--allow-lan`** to this unit to "fix" a bind error — it widens the bind to the whole LAN.
cloudflared reaches the viewer from `127.0.0.1`, so nothing needs the wider bind.

---

## 3. Order of operations — do not reorder

**Create the Access application BEFORE the hostname resolves through the tunnel.**

The instant cloudflared serves `wiki.absolutcas.com` with no Access policy attached, every
unpublished page is public to anyone who guesses the URL. cloudflared has **no ingress
hot-reload**, so a rule sitting in `config.yml` goes live on the next restart — and since
`Linger=yes`, that includes the next reboot. This is why the ingress rule is still a
snippet file and not in `config.yml`.

Correct order:

1. Create the Access app + policies + Service Token (step 4).
2. Verify the app exists and is attached (§7, "before DNS").
3. **Only then** apply the ingress rule, route DNS, restart the tunnel (step 5).

---

## 4. Steps you own — the Access application

Account-scoped, in the Zero Trust org that owns `absolutcas.com`.

**Identifiers, already measured** (from `reference/CLOUDFLARE-ZONE-CHANGES.md`, same series):

```
zone    absolutcas.com   id 5d2cd25b07800d2cae146504fcee64c8
account                 id b614823f2dc7db64e839195751a39599
plan    Free Website
```

**Finding the MCP tools.** The remote MCP runs with `?codemode=false`, so each Cloudflare API
endpoint registers as its own tool and Hermes's `tool_search` defers the surface. The naming
pattern is `mcp__cloudflare__<verb>_<path>`, verified from real use in that sibling record
(`mcp__cloudflare__get_zones_bot_management`, `mcp__cloudflare__put_zones_bot_management`).
So search for `cloudflare accounts access apps` / `cloudflare access service tokens` rather
than guessing exact spellings. **Read the tool schemas before calling** — do not assume
argument names.

**Self-hosted application**: hostname `wiki.absolutcas.com`. Session duration: your choice;
a Service Token ignores it.

**Two policy rows, in this order. This is the trap that costs an hour:**

| # | Action | Include |
|---|---|---|
| 1 | **Service Auth** | Service Token -> the token created below |
| 2 | **Allow** | Emails -> the owner's address (+ at least one IdP), **only if a browser must also reach it** |

- The Service Auth policy **must be its own row**. Putting the token inside an **Allow**
  policy's Include list does **nothing**: Allow authenticates humans through an IdP and
  cannot admit a service token, whatever its Include rules say. The symptom is a 302 to the
  Access login that is **byte-identical to sending no headers at all**.
- Cloudflare's own docs contradict each other on evaluation order (`policies-and-rules` says
  only Bypass is special-cased; `how-policies-work` says Bypass **and Service Auth** are
  evaluated first). The fix that is safe under both readings: **keep the service token out
  of every Allow policy's Include list.** Do not "fix" it by reordering precedence.
- An app whose **only** policy is Service Auth, with `allowed_idps: []`, answers a
  **browser** with a hard **403**, not a login redirect. Hence row 2 if a human needs in.
- **A dashboard Save is a full-document write.** If the app is open in a dashboard tab while
  you change it through the API, the tab's next Save PUTs the whole application including
  its policy list and silently reverts your API changes. Close the tab; re-read the app
  after any suspicious change.

**Service Token**: Access -> Service Auth -> create. The secret is shown **exactly once**.
Store it in a `chmod 600` file on this host; **never** paste it into a chat transcript, a
commit, or a command line that lands in shell history.

Check the credential's scope before assuming writes work: this project's `dev`-profile MCP
requested `user:read account:read offline_access` (read-only). Read the app back after
writing it (§7) rather than trusting the write's response.

---

## 5. Steps that can be done from this host (cloudflared has the scope)

Only after step 4 is verified:

```bash
# 1. paste the snippet into ~/.cloudflared/config.yml, INSIDE `ingress:`
#    and ABOVE the final `- service: http_status:404` catch-all, which must stay last.
#    The block lives at ~/wiki/cloudflared-ingress-snippet.yml

# 2. validate BEFORE restarting
cloudflared --config ~/.cloudflared/config.yml tunnel ingress validate

# 3. create the proxied CNAME (uses cert.pem; no Access scope needed)
cloudflared tunnel route dns af90365f-1d37-46b4-9025-a8994e3861fb wiki.absolutcas.com

# 4. restart the tunnel
systemctl --user restart cloudflared-hermes.service
```

**The restart briefly drops `hermes.absolutcas.com` and `bots.absolutcas.com` too.** One
`config.yml`, one connector, no per-hostname restart, **no hot-reload**. Say that plainly
rather than claiming zero impact, and prefer doing it when the owner is not mid-session on
the WebUI.

---

## 6. Do NOT do these

- **Do not `wrangler deploy`.** `~/musings/paadweb` has **16** uncommitted entries — five
  modified (`SITE-COPY.md`, `public/index.html`, `public/apps/index.html`,
  `public/emulator/index.html`, `public/assets/site.css`) and the rest untracked
  (`public/about/`, `public/contact/`, `public/privacy/`, `public/llms.txt`,
  `public/robots.txt`, `public/sitemap.xml`, `public/assets/img/og-card.png`,
  `reference/CLOUDFLARE-ZONE-CHANGES.md`,
  `reference/CHANGE-RECORD-agent-readiness-2026-10-08.md`, `tools/agent_readiness_check.py`,
  and this file). A deploy publishes the working tree and there is no staging step.
  **This plan needs no deploy at all.**
- **Do not pick up the sibling zone work by accident.** `reference/CLOUDFLARE-ZONE-CHANGES.md`
  is a separate, still-unapplied set of zone changes (bot management, markdown content
  negotiation). It is *context* for this plan, not part of it. Do not apply it here.
- **Do not put the ingress rule in `config.yml` before the Access app exists** (§3).
- **Do not add `--allow-lan`** to `llmwiki-view.service` (§2).
- **Do not create a public Bypass** for this hostname. (The `hermes-webui` trusted-header
  invariant does not apply — the viewer honours no forwarded identity header and has **no
  auth of its own** — but a Bypass would simply publish the wiki.)
- **Do not hand-edit `paadweb` root.** The repo keeps exactly **one** markdown file at root
  (`SITE-COPY.md`); infrastructure docs live in `reference/`. This file is in `reference/`
  and is not deployed (the asset dir is `./public`).
- **Do not restart the tunnel** until Access is verified.

---

## 7. Verification — no browser session required

**Before DNS** (proves the origin serves with a foreign Host, i.e. what cloudflared will send):

```bash
curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: wiki.absolutcas.com' http://127.0.0.1:8776/
# expect 200
```

**After the tunnel restart** — expect a 302 into Access, and the `kid=` must equal the
Access app's `aud` (that proves *which* app matched):

```bash
curl -s -o /dev/null -w '%{http_code} -> %{redirect_url}\n' https://wiki.absolutcas.com/
# 302 -> https://<team>.cloudflareaccess.com/cdn-cgi/access/login/wiki.absolutcas.com?kid=<aud>

# 502 / 1033 means NO Access app matched the hostname -- the tunnel is routing it.
# Treat that as an incident: apply the Access app before doing anything else.
```

**The token path** — 200 with the pair, 302 without:

```bash
curl -s -o /dev/null -w '%{http_code}\n' \
  -H "CF-Access-Client-Id: <id>.access" \
  -H "CF-Access-Client-Secret: <secret>" \
  https://wiki.absolutcas.com/

curl -s -o /dev/null -w '%{http_code}\n' https://wiki.absolutcas.com/   # expect 302
```

**Confirm the side-effect-free diagnostics.** `service_token_status` in the login `meta` JWT
is **not** decisive — it reads `false` both when no Service Auth policy matched *and* when a
credential was presented and rejected. A bogus secret and no-headers-at-all both give
`302` + `false`. To actually settle "is the policy attached", **read the config**:

- `get_accounts` -> `account_id`
- `get_accounts_access_apps` -> the app's `domain`, `aud`, and full `policies` array with
  `decision`, `include`, `precedence`. A Service Auth policy reports `decision: "non_identity"`;
  Allow reports `"allow"`. Confirm the policy's `include[].service_token.token_id` matches the
  token's `id` from `get_accounts_access_service_tokens`.

Use `tool_search` to discover the exact write-tool names for the Access endpoints on the
authenticated MCP — do not assume names. If a write looks like it silently no-opped, re-read
the app; a dashboard Save may have reverted it (§4).

**A full browser login through the IdP cannot be exercised from a shell.** Do not claim
end-to-end success on the strength of a curl; say what was and was not proven.

---

## 8. Part B — giving **web Gemini** access to the wiki (a separate build)

### The failure, with evidence

Connecting `https://wiki.absolutcas.com` as a Gemini custom app cannot work. That host is the
read-only HTML viewer, and it answers every MCP probe with an Access redirect:

```
POST /  /mcp  /sse  /message                  -> all 302 (Access login)
GET /.well-known/oauth-protected-resource     -> 302
GET /.well-known/oauth-authorization-server   -> 302
GET /.well-known/openid-configuration         -> 302
```

An MCP client fetches those `/.well-known/` documents first to find the authorization server.
It receives an HTML login page instead of JSON, so it declares the server invalid and the OAuth
flow never begins. The symptom is Google's redirect landing on
`oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-…-wiki_absolutcas_com` with
**"A URI fragment or query string must be set"** — that page only renders when it arrives with
`?code=…&state=…`, and no code was ever issued. The error is a consequence, not the fault.

Two things are being conflated and must stay separate:

- The **Service Token** gate is correct for the viewer (a reader of HTML) and **wrong here**:
  Google brokers OAuth, so a remote MCP server must speak OAuth.
- **`llmwiki serve` is stdio-only** — 16 tools over stdin/stdout, no HTTP listener. Nothing on
  the web can reach it until something bridges it.

### What Google's side actually requires

From Google's own help page ("Connect & manage custom apps for Gemini Apps"): add the app at
`gemini.google.com/apps` → *Connected Apps* → *Add a custom app* → MCP server URL. Requires a
personal account, 18+, **US**, English, activity/KEEP on. "The MCP server must follow the
standard MCP specifications." And: *"If the server doesn't support Dynamic Client Registration,
next to Advanced features click Show more, then enter your credentials."* — **so DCR is
optional; manual Client ID/Secret is a supported fallback.** That fallback matters (see Risks).

### The shape

```
llmwiki serve                (stdio, unchanged)
  └─ stdio->HTTP bridge      127.0.0.1:8787/mcp        <-- NEW
       └─ cloudflared ingress  mcp-wiki.absolutcas.com  <-- NEW hostname, proxy ON
            └─ Access -> AI controls -> MCP servers
                 HTTP URL: https://mcp-wiki.absolutcas.com/mcp
                 + Managed OAuth + policies + IdP      <-- the gate Gemini can use
                      └─ Gemini Connected Apps -> custom app -> URL
```

**Superseded 2026-10-14: the MCP endpoint shares the ONE hostname and the ONE app.** The
paragraph that used to sit here said the MCP app "must be its own hostname". That was written
when the viewer's app had no Managed OAuth and therefore 302'd `/.well-known/*`. Enabling
Managed OAuth on the *viewer's* app changes that: that hostname then serves RFC 8414 metadata
itself, and the MCP endpoint can live under it at `/mcp`, path-routed on the tunnel
(`path: ^/(mcp|sse)` -> the gate; everything else -> the viewer). Result: one hostname, one
Access app, one service token, and the second subdomain/app/token are gone.

### State as of 2026-10-14 20:45 — **LIVE on ONE hostname, one app**

| Thing | State |
|---|---|
| Bridge | `llmwiki-mcp-bridge.service`, `127.0.0.1:8787`, Streamable HTTP + SSE; authenticates nothing |
| JWT gate | `llmwiki-mcp-gate.py` + `llmwiki-mcp-gate.service`, `127.0.0.1:8788` — RS256/iss/aud/exp on `Cf-Access-Jwt-Assertion`, 401 with the reason otherwise |
| Public shape | **`https://wiki.absolutcas.com/mcp`** (MCP) and `/` (viewer) — cloudflared path routing on one hostname, `path: ^/(mcp|sse)` -> 8788, everything else -> 8776 |
| Access app | **one app: `wiki`**, id `5dcdebeb-bdb5-4f31-8560-20653bc94645`, aud `e6939835…a733350`, with Managed OAuth enabled (DCR + `oauth-redirect.googleusercontent.com/*`) |
| Service token | **one token: `llmwiki-view`**, id `bca6647b-ad1e-4490-a252-b29855a8af30`, secret in `~/wiki/.access-service-token` (600) |
| Retired | app `mcp-wiki`, its CNAME, and token `llmwiki-mcp` all **deleted**; the hostname no longer resolves |
| Verified over the public hostname | `POST /mcp` with the token -> **200** `initialize` + **16 tools**; `GET /` with the token -> **200** viewer; `POST /mcp` unauthenticated -> **401** + RFC 9728 metadata; `GET /.well-known/oauth-authorization-server` -> **200 JSON** (RFC 8414, `registration_endpoint`) |
| Not verified | the interactive browser/IdP leg of the OAuth flow — cannot be driven from a shell |

**Two claims in this section were measured and one of them is now wrong.** For the record:

- **"Cloudflare's discovery is non-standard" — no longer true.** As of this build,
  `/.well-known/oauth-authorization-server` serves standard RFC 8414 metadata and the 401
  carries an RFC 9728 `resource_metadata` pointer at
  `https://mcp-wiki.absolutcas.com/.well-known/cloudflare-access-protected-resource/mcp`,
  which also returns 200 JSON. The `getsentry/junior#832`-era workaround (manual credentials
  from an Access for SaaS app) is not needed; leave Gemini's Client ID/Secret fields blank.
- **"The bridge must validate the JWT" — correct, and now satisfied**, but not by the bridge:
  `mcp-proxy` has no auth code at all (no `Cf-Access-Jwt-Assertion` handling, no middleware),
  so validation lives in the gate in front of it. Do not put the ingress rule back on 8787.

**No `httpHostHeader` is needed for this one.** Verified: mcp-proxy returns 200 for any
`Host` value (`127.0.0.1:8787`, `mcp-wiki.absolutcas.com`, and even `evil.example.com`),
unlike the llmwiki viewer which 403s foreign hosts. Do not copy the viewer's rewrite.

**Do not publish the bridge before the Access app exists.** The bridge exposes write tools
(`ingest_source`, `compile_wiki`, `import_okf`); an unauthenticated window is remote write
access to the knowledge base, not merely a text leak.

### The two mistakes visible in Gemini's failed attempt

Someone pointed Gemini at the **viewer** with the **wrong credential type**:

1. **URL** was `https://wiki.absolutcas.com/` — the HTML viewer. It must be the bridge path
   on its own hostname, i.e. `https://mcp-wiki.absolutcas.com/mcp`. Note the `/mcp` path:
   the bare origin is not the MCP endpoint.
2. **Client ID / Client secret** were filled with a Cloudflare **Service Token**
   (`833623eb…e0af.access` — the `.access` suffix is the service-token format). Those are
   static request headers (`CF-Access-Client-Id` / `CF-Access-Client-Secret`), **not OAuth
   client credentials**, and Google's fields feed an authorization-code flow. A service
   token cannot satisfy them and will never work there. The service token is correct for the
   *viewer* and wrong here.

**What to put in those fields instead:** leave them **blank** so Dynamic Client Registration
does the work, which Cloudflare Managed OAuth supports. Only fall back to manual credentials
if discovery fails, and then the values must come from the **Access MCP-server application**
(an OAuth client), never from a Service Token.

### Order of work — do not skip the middle

1. **Bridge.** Any stdio->HTTP MCP proxy will do (`mcp-proxy`, `supergateway`, or a small
   FastMCP/Starlette wrapper). Bind **loopback only**, run it as a user unit mirroring
   `llmwiki-view.service`, and pass an absolute binary path (`/home/fih/.local/bin/llmwiki`) —
   a unit has no interactive shell.
2. **Test it on loopback with a real MCP client first** (`mcp-inspector`, or `curl` a
   `initialize` + `tools/list`). Debugging this through Google's opaque redirect page is
   miserable; prove the endpoint before it is public.
3. **Then** the hostname + ingress + Access MCP server app with Managed OAuth.
4. **Verify discovery over the public hostname before touching Gemini:**
   ```bash
   curl -s https://mcp-wiki.absolutcas.com/.well-known/oauth-authorization-server | head -c 400   # want JSON
   curl -s -o /dev/null -w '%{http_code}\n' -X POST https://mcp-wiki.absolutcas.com/mcp \
     -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
     -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"g","version":"1"}}}'
   ```
   A 302 or HTML at either line means it will fail in Gemini too — stop and fix here.
5. **Only then** add it in Gemini.

### Requirements and risks — read before promising success

- **Managed OAuth demands JWT validation.** Cloudflare: *"The MCP server must validate the
  Access JWT sent in the `Cf-Access-Jwt-Assertion` header"*, and *"Do not enable Managed OAuth
  for third-party MCP server code that… cannot validate Access JWTs."* So the bridge must check
  that header, not merely sit behind Access. Edge termination alone is not what Cloudflare
  documents.
- **Cloudflare's discovery is non-standard, and this is the main unknown.** Managed OAuth
  advertises a Cloudflare-specific metadata path
  (`/.well-known/cloudflare-access-protected-resource/…` via a
  `www-authenticate: Cloudflare-Access resource_metadata=…` challenge) rather than the standard
  `/.well-known/oauth-protected-resource`, and it may answer **302 rather than 401** for
  non-browser clients. There are documented MCP-client failures against exactly this
  (e.g. `getsentry/junior#832`). **If Gemini can't discover it, that is the cause — use
  Gemini's "Advanced features → enter your credentials" with the Access for SaaS Client
  ID/Secret instead of relying on DCR.** Google explicitly supports that path.
- **Do not expect a static header to substitute for OAuth.** Google initiates OAuth when it
  sees an auth challenge, and a headerless probe against a Service-Token Access app gets a 302
  — so pointing Gemini at the viewer-style gate fails the same way.
- **This is a build, not a config change.** A bridge process, a second hostname, and a second
  Access app. Plan it as such.
- **Confirm the setup path** (Access → AI controls → *MCP servers* → *Add an MCP server*) is the
  one in use, and that Access *Managed OAuth* is enabled on it. Re-read the app after saving;
  a dashboard Save is a full-document write and can revert API changes (§4).

### For a local agent instead — no hosting needed at all

```bash
hermes mcp add llmwiki --command llmwiki --args serve --root /home/fih/wiki
opencode mcp add llmwiki --global -- llmwiki serve --root /home/fih/wiki
```

Gemini CLI (as opposed to web Gemini) also takes a stdio entry:
`{"mcpServers":{"llmwiki":{"command":"/home/fih/.local/bin/llmwiki","args":["serve","--root","/home/fih/wiki"]}}}`.
Gemini's MCP config on this host is **empty** (`~/.gemini/config/mcp_config.json` is 0 bytes;
the Antigravity settings have no `mcp` key), so whatever failed is not configured here.

Note the JSON export of a page carries `path`, `kind`, `confidence`, `provenanceState`,
`citations`, `aliases`, `freshnessStatus`; if this is later wired into a runtime memory
layer, those are advisory only and are **not re-checked at query time**.

---

## 9. Open items, unrelated to hosting but worth knowing

- **The wiki is incomplete.** 75 pages from stage 1 (absolutos + paadshi, 23 merged).
  Stage 2 (serialthing, 103 sources) was killed at **6%** controlled-vocabulary adherence.
  The cause is **not** the model — the same model scored **83%** on a 10-source serialthing
  slice; the dominant term is that the 45-name vocabulary does not cover
  `casio-cpp-transplant/`, `numos-fit-recon/`, `notes-app/`, `aiskins`, `GameBoy` or
  `acc-numos-wasm-ops`, where inventing names is correct. Fix = vocabulary v2 (~30
  additions), not a model change.
- **Five pages were rejected** by `validateWikiPage` (the model's tool call omitted
  `title:`) and are missing: `theme system` (10 sources), `flash-partition-layout`,
  `build-targets`, `screen-geometry`, `wi-fi-provisioning-portal`.
- `~/wiki/.credentials.json` (mode 600) holds an **OpenCode** credential exported by
  `opencode auth export` — not a Cloudflare or site secret. It is gitignored territory.
- Pages will change substantially as the compile resumes, so expect the viewer's content to
  shift under a stable URL.
