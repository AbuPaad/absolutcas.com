# Astro migration design

Status: DRAFT — awaiting owner review.
Date: 2026-11-18.
Owner: M. SA.
Repo: `~/musings/paadweb` (absolutcas.com).

## 1. Purpose

Move absolutcas.com from nine hand-written HTML files to a markdown-first Astro site. The move must give one source for chrome (head, navigation, footer), let the owner edit page copy in markdown, and add a posts section. The site must keep every current URL and keep the waitlist API working.

## 2. Decisions (locked by the owner, 2026-11-18)

| # | Decision |
|---|---|
| D1 | Path B. Full markdown-first rebuild. The owner accepts that page markup is rebuilt and the output is not byte-identical to the current HTML. |
| D2 | No URL changes. `/`, `/about/`, `/apps/`, `/contact/`, `/privacy/`, `/emulator/` stay as they are. |
| D3 | The waitlist API stays as it is. `src/worker.js`, `src/emails.js`, D1 and Brevo do not change. |
| D4 | Deploy command stays `wrangler deploy`. `wrangler.jsonc` changes one value only. |
| D5 | A posts section is in scope as a scaffold: `/posts/`, one post layout, one RSS feed. The scaffold ships with no posts. |

## 3. Non-goals

- No rewrite of page copy. Text moves into markdown with its wording intact.
- No CSS redesign. `site.css` is used as it is.
- No change to `/api/*`, the D1 schema, the Brevo list, or the Turnstile check.
- No rebuild of the emulator WASM or its loader. `/emulator/` is static passthrough.
- No new fonts, no font CDN, no analytics.
- No CMS.

## 4. Target layout

The Astro application lives in `site/`. This keeps `src/worker.js` where the Worker expects it and matches the `ekhoni-shomoi` convention.

```
paadweb/
  wrangler.jsonc            # assets.directory: ./public -> ./site/dist
  src/worker.js             # unchanged
  src/emails.js             # unchanged
  public/                   # DELETED after migration (content moves to site/)
  site/
    package.json
    astro.config.mjs
    tsconfig.json
    .gitignore              # node_modules, dist, .astro
    src/
      content.config.ts     # collections: pages, apps, posts
      content/
        pages/              # home.mdx, about.md, contact.md, privacy.md, apps-intro.md
        apps/               # 11 markdown entries, one per app
        posts/              # empty at first; .gitkeep
      layouts/
        Base.astro          # html/head/meta/JSON-LD/theme script/body wrapper
        Page.astro          # Base + nav + prose main + footer
        Post.astro          # Base + nav + article + footer
      components/
        Nav.astro
        Footer.astro
        Hero.astro
        Section.astro
        SpecList.astro
        Spec.astro
        CapGrid.astro
        Cap.astro
        OpenPromise.astro
        ActionBanner.astro
        WaitlistForm.astro
        AppPlate.astro
        Shot.astro
        AppIndex.astro
      pages/
        index.astro         # renders content/pages/home.mdx
        about.astro
        contact.astro
        privacy.astro
        apps/index.astro
        posts/index.astro
        posts/[...slug].astro
        rss.xml.ts
        404.astro
      styles/               # none: site.css is served from public
    public/
      assets/               # copied verbatim from ./public/assets
      emulator/             # copied verbatim from ./public/emulator
      CNAME
      .nojekyll
```

## 5. Content model

### 5.1 `pages`

```ts
{ title, description, canonical?, ogType?, noindex? }
```

Entries: `home.mdx`, `about.md`, `contact.md`, `privacy.md`, `apps-intro.md`.

`home.mdx` carries the landing sections as MDX. Every visual block is a component. Prose between blocks is markdown. The MDX body is the whole landing page.

### 5.2 `apps`

```ts
{ title, eyebrow, slug, accent, sub, shots: {src, alt}[], caps: string[], order }
```

Eleven entries. `apps/index.astro` sorts by `order` and renders one `AppPlate` per entry. The `app-jump` index inside each plate is built from the collection, not hand-written.

### 5.3 `posts`

```ts
{ title, description, pubDate, updated?, draft }
```

`draft: true` entries are excluded from `/posts/`, from `/rss.xml` and from the build.

## 6. Route map

| URL | Source | Notes |
|---|---|---|
| `/` | `content/pages/home.mdx` via `index.astro` | |
| `/about/` | `content/pages/about.md` | |
| `/contact/` | `content/pages/contact.md` | |
| `/privacy/` | `content/pages/privacy.md` | |
| `/apps/` | `content/pages/apps-intro.md` + `content/apps/*` | |
| `/posts/` | collection index | empty state message |
| `/posts/<slug>/` | `content/posts/<slug>.md` | |
| `/rss.xml` | `rss.xml.ts` | hand-rolled RSS 2.0 |
| `/emulator/` | `site/public/emulator/` | passthrough, unchanged files |
| `/404.html` | `404.astro` | `not_found_handling: 404-page` needs this |
| `/api/*` | `src/worker.js` | untouched, `run_worker_first` |

## 7. Components

Every component emits the class names that `site.css` already styles. A component that cannot reuse an existing class name is a defect in this design, not a licence to add CSS.

| Component | Emits |
|---|---|
| `Base.astro` | `<!doctype>`, head, per-page JSON-LD, theme bootstrap script, `site.css`, `site.js` |
| `Nav.astro` | `#nav`, theme button, site links |
| `Footer.astro` | `.site-footer`, `.footer-content`, link list |
| `Hero.astro` | `.hero-section` |
| `Section.astro` | `.section[.alt-bg]`, `.container`, `.section-label`, `.section-heading` |
| `SpecList.astro` / `Spec.astro` | `.spec-list`, `.spec-item`, `.spec-badge`, `.spec-content` |
| `CapGrid.astro` / `Cap.astro` | `.cap-card`, `.cap-num`, `.cap-body` |
| `OpenPromise.astro` | `.open-promise-box` |
| `ActionBanner.astro` | `.action-banner`, `.action-flex` |
| `WaitlistForm.astro` | `#waitlist-form`, `#form-ok`, `#form-bad`, honeypot `hp` |
| `AppPlate.astro` | `.app-plate`, `.app-plate-head`, `.app-eyebrow`, `.app-jump`, `.app-shots`, `.app-caps`, `.app-cta` |
| `Shot.astro` | `.shot`, `.shot-titlebar`, `.shot-frame`, `img[loading=lazy]` |
| `AppIndex.astro` | `.app-index` with the 11 entries |

Interactivity is not re-implemented. `site.js` keeps its current behaviour: theme toggle, smooth anchors, waitlist submit. It finds the same ids, so the form works without a change.

## 8. Build and deploy

`astro.config.mjs`:

```js
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

export default defineConfig({
  site: 'https://absolutcas.com',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  image: { service: { entrypoint: 'astro/assets/services/noop' } },
  integrations: [mdx()],
});
```

The noop image service is required. The box has no `sharp`, and the site has no `<Image>` components.

`wrangler.jsonc` change, one line:

```diff
-    "directory": "./public",
+    "directory": "./site/dist",
```

Deploy procedure:

```sh
cd ~/musings/paadweb/site && npm run build
cd ~/musings/paadweb && npx wrangler@latest deploy
```

## 9. Verification

These run as commands. An item does not pass without its output.

1. Build. `cd site && npm run build` exits 0 and writes 6 or more HTML files to `dist/`.
2. Route check. Start `npx astro preview` and request each URL from §6. Each returns 200. `/does-not-exist/` returns the 404 page.
3. API check. Start `npx wrangler dev` from the repo root. POST a test address to `/api/waitlist`. The response has `ok: true`. The row appears in `wrangler d1 execute --local`. No mail sends.
4. Emulator check. Request `/emulator/` from `astro preview`. The page returns 200 and the loader file `assets/numos-loader.js` resolves.
5. Visual check. Take one screenshot per page at 393×852 and at 1440×900. The owner judges them. The assistant does not report on look.
6. Asset hash check. Compare `sha256sum` for every file under `dist/emulator/` against the current `public/emulator/`. All hashes match.
7. Link check. No internal link in `dist/` points to a path outside §6.

## 10. Risks

| Risk | Effect | Control |
|---|---|---|
| Rebuilt markup loses a selector that `site.css` depends on | Sections lose styling | Component table in §7 fixes class names. Screenshot pass in §9.5. |
| Astro import depth is wrong for nested pages | Build fails to resolve layouts | Pages under `src/pages/<dir>/` use `../../`. Known pitfall from `ekhoni-shomoi`. |
| `sharp` is absent | Build fails on image service | noop service, §8 |
| Emulator files get rewritten or minified | The WASM app breaks | The directory is copied, not imported. Hash check §9.6. |
| `trailingSlash: ignore` plus default format produces `/about.html` | URL changes, D2 breaks | `build.format: 'directory'`, §8 |
| Worker assets path points at `./public` after the move | The deploy serves 404s or stale pages | One-line change in §8, verified by §9.2 against a real deploy |
| Stale `public/` tree stays in the repo | Two sources of truth | `public/` is deleted in the same commit as the move |

## 11. Rollback

The migration lands on branch `astro-migration`. `main` keeps the current site. To roll back a deploy, run `git checkout main` and `npx wrangler@latest deploy` from the repo root. The Worker, D1 and Brevo need no rollback because they do not change.

## 12. Open items

None. Every choice above is either locked by the owner or a consequence of the locked choices.
