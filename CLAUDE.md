# docsy-axoflow — Shared Claude Configuration

This submodule is shared across Axoflow documentation projects built with Hugo and the Docsy theme. It provides the theme, shared scripts, and shared Claude agent configuration.

## Available scripts

### move_hugo_files.py

Moves Hugo content pages while preserving git history, adding URL aliases, and rewriting cross-references. Always use `/move-page` (or run directly) instead of `git mv`.

```bash
python3 themes/docsy-axoflow/scripts/move_hugo_files.py <source> <destination>
```

Both paths are relative to the project root. The script:
- Uses `git mv` to preserve history
- Adds the old URL to `aliases` in front matter (enables redirects)
- Rewrites all `xref`, `relref`, and `ref:` links across `content/`

### check_main_menu.py / check_footer.py / check_banner.py / check_chrome_css.py

Four scripts that diff the site's marketing chrome against axoflow.com. The first three can merge the live version back into the data file it renders from; the fourth compares live's own design against a recorded baseline. They share `scripts/axoflow_site.py` (fetch with retry, comparison keys, raw-markup slicing, comment-preserving writes) — a module, not a script; run the four by path and the import resolves.

| Script | Data file | Live |
|--------|-----------|------|
| `check_main_menu.py` | `data/nav-menu.yaml` — `items`, `mobile.items` | `.v3-navbar_desktop-contents`, `.v3-navbar_mobile-contents` |
| `check_footer.py` | `data/footer.yaml` — columns, tagline, copyright, privacy, badges, social | `footer.v3-footer_component` |
| `check_banner.py` | `data/chrome.yaml` — `announcement` | `.v2-banner_component` |
| `check_chrome_css.py` | `baselines/chrome-css.json` | the CSS rules for the chrome's own classes |

The content checkers compare wording and layout, not just links: group headings and blurbs, the per-link one-liners, the icons (by their path data), and the `column` / `sub` keys that carry live's mega-panel layout. A rewritten blurb or a group that moved column is drift even when every URL matches.

`check_chrome_css.py` answers a different question — has marketing *redrawn* the chrome — by keeping every rule whose selector mentions a chrome class, normalizing it, and diffing against `baselines/chrome-css.json` (kept out of `data/` so Hugo does not load 27KB of somebody else's stylesheet into `site.Data`). It deliberately does not compare live's CSS with ours: the two share no class names, and visual parity is a question about rendered geometry that needs a browser and a judgement call.

```bash
python3 themes/docsy-axoflow/scripts/check_footer.py               # drift report
python3 themes/docsy-axoflow/scripts/check_footer.py --format yaml # the scraped chrome
python3 themes/docsy-axoflow/scripts/check_footer.py --write       # merge into the data file
```

All three exit 1 on drift, so any of them can gate CI. The menu and footer `--write` additively: rows the data file has and live does not are carried over, and the comment blocks are preserved. Comments inside a list are not — read the diff. `check_banner.py --write` edits only the two lines it owns, so anything else `chrome.yaml` grows is safe, and it rewrites nothing when the banner already matches.

The banner is the one piece of chrome meant to change often, and it also goes away — marketing takes the strip down between events. `announcement.label` empty is how that is recorded (the partial then renders nothing), the stored `href` is kept as the record of where the last one pointed, and a down strip is not counted as drift.

What the footer script deliberately does not copy from live, because the data file's values are this site's own: the vendored `logo.*` / `badges[].file` paths (it checks the artwork behind them instead and says when it needs re-vendoring), the social labels (which are the glyph keys in `footer/row-3.html`), the column title casing, and the `Capablities` typo, which it corrects on the way in and reports.
### pdf/ — the single-file PDF edition

Renders the whole documentation set as one PDF: cover page, table of contents
with page numbers, running heads, and internal links that jump inside the PDF
instead of opening a browser.

```bash
themes/docsy-axoflow/scripts/pdf/build.sh              # → <product_name>-<version_tag>.pdf
themes/docsy-axoflow/scripts/pdf/build.sh -e chrome    # fallback engine, faster
themes/docsy-axoflow/scripts/pdf/build.sh -s content/deploy/appliance-install.md
```

**One section or page.** `-s/--section` builds just that part with the same
layout, for local use; CI never sets it. It takes a site path or a content file
path, and reaches Hugo as `HUGO_PARAMS_PDF_ROOT`. `layouts/_partials/pdf/root.html`
resolves it (the build fails on a path that matches no page), and every PDF
partial reads the root from there. A section prints its own landing page as an
unnumbered introduction, then its children numbered from 1; a single page gets
no contents and no number. The cover shows the page title under the site title,
and the file name gets the path appended (`axoflow-0.90.0-deploy-appliance-install.pdf`).
Links out of the section stay web links, so `--strict` is ignored.

**File name and download link.** `layouts/_partials/pdf/file.html` is the only
place the name is decided: `product_name` lowercased, whitespace to hyphens,
then `-<version_tag>.pdf` (`axoflow-0.90.0.pdf`). It reaches everything else
through `<meta name="docs-pdf-file">` — in `_pdf/index.html`, where `build.sh`
names its output after it and reports it to GitHub Actions as
`steps.<id>.outputs.file`/`path`, and on the site's home page, where a publish
workflow can read it to keep the separately uploaded PDF out of its `--delete`
sync. With `params.pdf.download = true`, `pdf/download-link.html` adds
"Download guide as PDF" to the page actions, linking `relURL` of the same name —
so the PDF has to be uploaded next to that version's pages. The link does not
check that the file exists.

Three parts, each usable on its own:

- `build.sh` — the local driver: Hugo build → prepare → serve → render.
- `prepare.py` — rewrites the generated HTML for print. This is where link
  correctness lives: concatenating 300+ pages collides their heading ids and
  leaves every internal link pointing at the website, and both failures are
  silent. Also flattens `srcset`, drops `loading="lazy"`, expands tab panes.
- `render.mjs` — headless Chrome via puppeteer. Default engine is Paged.js
  (page numbers in the TOC, running heads); `--engine chrome` is the fallback
  if Paged.js runs out of memory on a very large document.
- `metadata.py` — copies the author and the build provenance from the HTML's
  `<meta>` tags into the PDF's Author/Subject properties. Incremental, so it
  rewrites only the trailer of an 80 MB file. Optional: without pypdf the step
  warns and the PDF is unchanged.

Pages excluded from the PDF: `draft: true`, `no_print: true`, and
`manuallink` (sidebar-only entries that redirect elsewhere and carry no
content of their own).

**Images.** PDF has no WebP filter, so Chrome decodes a `.webp` and stores it
losslessly — measured here at ~40 MB of a ~60 MB file. When
`params.pdf.image_format` is set, `_markup/render-image.html` emits a single
JPEG at print resolution instead (no srcset — there is no viewport on paper),
which Chrome embeds as-is. `metadata.py` prints the filter mix of every build,
so a regression to `FlateDecode` shows up immediately. The knobs live in
`config/pdf/config.toml`; unset, the hook behaves exactly as it does for the
web.

Requires in the consuming project:

- `config/pdf/config.toml` declaring the `pdf` output format and enabling it
  for `home` (see axoflow-docs for the canonical copy),
- `puppeteer` and `pagedjs` in devDependencies, `beautifulsoup4` (and
  optionally `pypdf`) for Python.

**Every site using the theme has to declare the `pdf` output format**, even with
the PDF edition off: without it Hugo does not read `.pdf.` in
`layouts/docs/{baseof,list}.pdf.html` as an output format, and renders the
site's HTML section pages with the PDF layout (measured on axosyslog-core-docs:
493 of 543 pages). Declare `[outputFormats.pdf]` in `config/_default/` and leave
it out of every `outputs` list; axosyslog-core-docs has the canonical copy.

**`layouts/docs/baseof.404.html` is a byte-identical copy of
`layouts/docs/baseof.html`; edit both, or copy one over the other.** Hugo
renders `404.html` with its own `404` output format, and on a site whose home
cascade sets `type: docs` the docs/ base templates for `html`, `pdf` and
`print` all tie for it, so each build picked one at random (a third of builds
shipped a 404 with the PDF layout). The twin is the exact match that ends the
tie. Check with `cmp layouts/docs/baseof.html layouts/docs/baseof.404.html`.

Theme-side pieces: `layouts/docs/{baseof,list}.pdf.html`,
`layouts/_partials/pdf/*`, `assets/scss/pdf.scss`. A project can override the
cover logo by adding its own `assets/icons/pdf-logo.svg`.

### CI building blocks for the publish workflows

Shared pieces of the sites' `publish-docs.yaml`, so the logic lives here once
instead of in every repository and release branch. axosyslog-core-docs is the
reference user.

- `.github/actions/r2-deploy/` — composite action: the multi-pass R2 sync
  (Cache-Control per file type, charsets for `*.md` and `llms*.txt`, `--delete`
  that leaves `protect`ed version dirs and the PDF edition alone).
- `scripts/ci/versions.py` — all `data/versions.yaml` handling: `plan` (target
  URL and bucket prefix, dirs to protect and to pull into the unified search
  index, the version list to overlay onto an archived ref), `matrix`, and
  `branch-version`. Supports `hidden` (preview) versions, and a `ref` on the
  `latest` entry, which also publishes the current release at `/<version>/`
  (so links to that path work before it is archived). The templates treat that
  copy as the current release: no banner, one switcher entry, the root search
  index. It is left out of `search_dirs`, since the root already indexes it. A site with no
  `data/versions.yaml` yet gets the root deploy with nothing to protect and
  empty lists, so it can run the full pipeline before its first archived version.

**Load both from the theme commit the workflow file pins, not from the
submodule of the ref being built.** "Publish versions" runs main's workflow on a
release branch whose theme predates them. axosyslog-core-docs does it with a
`plan` job that checks out the workflow's own commit (no `ref`), runs
`versions.py plan`, and outputs the theme commit; the build job checks that
commit out into `.pipeline-theme/` for the action. Its `pdf.yaml` takes the
plan's results as inputs (`ref`, `destination`, `versions_yaml`, `publish`),
the interface every site's `pdf.yaml` should share.

### hugo_to_markdown.py

Converts the built Hugo site to Markdown for LLM consumption. Run after a full build:

```bash
pip install -r themes/docsy-axoflow/scripts/requirements-markdown.txt
python3 themes/docsy-axoflow/scripts/hugo_to_markdown.py --input public --output public
```

Each `index.md` starts with a YAML header (title, product, URL, description, last modified date), then a one-line blockquote pointing to `llms.txt`. Underscores are not backslash-escaped, so identifiers such as metric names stay copyable. All links are absolute, and internal ones point at the target's `index.md`, following alias redirects. The site URL comes from the home page's `og:url`, so versioned sub-sites work without `--base-url`. Code fences keep their Chroma language, tab panes are written out one after another under their tab titles, and alerts become blockquotes. Taxonomy pages and alias redirects are skipped.

**Product and version.** `layouts/_partials/docs-version.html` is the one place that decides which documentation version a build is: its id in `data/versions.yaml` ("4.29", not the release number in `params.version_tag`), detected from the baseURL the same way as the version switcher, else the build's `buildVersion` unless that is `latest`. `index.llms.txt`, `structured-data.html` and `hooks/head-end.html` all call it, so they always agree. `head-end.html` writes `<meta name="docs-product">` (`params.product_name`, else the site title) and `<meta name="docs-version">`, and the converter joins them into the header's single `product:` line ("AxoSyslog Commercial Version 4.29"); pages from an older theme fall back to `og:site_name`. A root build of a site without `data/versions.yaml` gets `latest` from CI, so it has no version.

The header's `description` is only written when the page sets one in its front matter: Hugo's fallback to the page summary is detected and dropped, because it only repeats the opening of the body.

`layouts/_default/index.llms.txt` writes `/llms.txt`, a short index of the top-level sections, and publishes one `<section>/llms.txt` per top-level section (through `resources.FromString`) that lists that section's Markdown copies. The split keeps every file well under the ~100K characters agents read of a fetch; a single index of every page had grown past it. A site turns it on by adding `LLMS` to `outputs.home`. The root file also lists the home page under "Start here", so that every page in the sitemap is reachable from it. Under the summary it names the version it covers (current, archived or preview, and where the current release's index is), and each section file says the same in its "Part of the … documentation, version …" line. With `data/versions.yaml`, an `## Other versions` list links every other version's `llms.txt`, leaving out `hidden` previews as the switcher does; the converter skips that heading, because those are other sites, not sections.

`layouts/sitemap.xml` is Hugo's embedded sitemap with taxonomy and term pages left out, because neither the converter nor `llms.txt` covers them. Leave other non-content pages (a search page, say) out with `sitemap: {disable: true}` in their front matter.

`layouts/_partials/hooks/body-top.html` puts a visually hidden pointer to the page's Markdown copy and to `llms.txt` first in `<body>` on every page that has a copy (when `params.markdownAlternateLink` is set). It has to come before the sidebar and navbar, which are over 500K characters, or agents truncate it away; the `<link rel="alternate">` in `<head>` alone is dropped by HTML to Markdown converters.

With the same setting, `layouts/_partials/page-meta-links.html` adds two page actions that point at the same `index.md` URL as the `<link rel="alternate">`: "Copy page as Markdown" (`assets/js/axo-copy-markdown.js` fetches the copy onto the clipboard; without JavaScript the link opens it) and "Open in Claude" (`claude.ai/new?q=` with a prompt naming the URL). Under `hugo server` there are no Markdown copies, so the copy reports "Copy failed".

When `llms.txt` exists, the script also writes `llms-full.txt` files: one at the site root with every page, and one in each top-level section's directory with just that section. Pages follow the `llms.txt` order (the script follows the root's links into the section files), each page's YAML header becomes a `Source:` line under its title (the product and version are said once, in the file's own header), and the script prints each file's size and token estimate. A page that `llms.txt` lists but that has no Markdown copy is a warning. `llms.txt` links all of these files.

## Page weight and agents

Agents read a fetched page as text, cut it off at about 100K characters, and run
no scripts. Before these changes a page was ~555K and the article started ~537K
in, after the navbar (171K) and the sidebar tree (348K). What keeps it down:

- **Content first.** `layouts/docs/baseof.html` puts `<main id="main-content">`
  before the two navigation columns; `order-first` on the sidebar and Docsy's
  `order: 2` on the page ToC put them back in place, so nothing moves on screen.
  Two skip links at the top of `<body>` ("Skip to content", "Skip to
  documentation menu", `.axo-skip-link` in `_axo-frame.scss`) cover the
  changed keyboard order.
- **Menu glyphs as a sprite.** `navbar-glyphs.html` emits the three glyphs of
  `data/nav-menu.yaml` once as `<symbol>`s; `navbar-glyph.html` references
  them. They paint with `currentColor`, so the stylesheet still colours them.
- **Menu panels loaded separately.** `navbar-panels.html` renders every panel's
  contents (bar, compact and drawer) once into a fingerprinted
  `js/nav-panels.*.html`; the page keeps empty `.axo-nav-panel`s, and
  `axo-navbar.js` fills them in when the browser is idle or at the first
  hover, focus or tap. The panel bodies are `navbar-panel-body.html` and
  `navbar-drawer-panel-body.html`.
- **UTM on use.** `navbar-href.html` strips `?utm_source=docs&utm_medium=menu`
  from menu links, and `axo-navbar.js` puts it back on `pointerdown` and
  `focusin` (`data-axo-utm` on the bar). It has to match `UTM_SUFFIX` in
  `scripts/check_main_menu.py`.
- **Compact sidebar.** With `ui.sidebar_menu_compact`, branches off the current
  path are empty `<ul data-axo-branch>` lists in the page. Their rows are in one
  fingerprinted `js/sidebar/<chapter>.*.html` per chapter
  (`sidebar-branches.html`), which `axo-sidebar-branches.js` loads and fills in
  when a branch is unfolded. The row template is `sidebar-tree-section.html`.
  Branch files assume the home page is the tree root (no `sidebar_root_enabled`).

Result on axosyslog-core-docs: the bar is 14K, a page is ~220K, and the article
starts ~24K in.

`scripts/chunk_sections.py <file.md>` splits one page at its h2 and h3
headings, the way retrieval pipelines chunk it, and prints each section's word
count (flagging those over 300), plus h4–h6 headings and bold lines used as
headings. It exits 1 when it flags anything. `/review-page` runs it for its
agent-readiness check.

`scripts/check_agent_docs.sh` builds the site as deployed, serves it on
localhost and scores it with [afdocs](https://afdocs.dev); it exits 1 when a
check fails, so CI can gate on it. It skips the checks a local static server
cannot answer (content negotiation, cache headers) and `page-size-html`, which
the navigation keeps failing. Pin the package with `AFDOCS_PACKAGE`.

## Canonical links and structured data

`layouts/_partials/head.html` emits a self-referencing `<link rel="canonical">` on every page except `redirect` pages. Archived versions point at themselves too: they are `noindex`, and a canonical pointing at the latest release would contradict that.

**Copied pages.** A site that mounts another site's content (AxoLocker mounts the Axoflow Platform docs, AxoSyslog CV mounts the AxoSyslog docs) can point the canonical of the copies at the original, so search engines rank one page instead of choosing between two near-duplicates. `layouts/_partials/canonical-url.html` decides the URL; `head.html`, `structured-data.html` (`url`, `mainEntityOfPage`) and `sitemap.xml` call it. A page qualifies when it sets `canonical_site: <key>` (usually through a `cascade` with a `target` path on the site's home page), `<key>` is in `params.canonical_sites` (a map of key to base URL), and its source file is under `params.canonical_source_dir`, so a page the site overrides with its own file keeps its own canonical. `canonical_site: self`, archived builds (`dontIndexSite`), and `manuallink` stubs keep their own canonical. Pages pointing elsewhere are left out of the sitemap but stay indexable. `og:url` stays the page's own URL, because `hugo_to_markdown.py` resolves links against it; the converter writes a `canonical:` field into the Markdown header when the canonical differs.

`scripts/check_canonicals.py public/` reads the built site, fetches the sitemap of every target doc set, and warns about canonical targets the other site doesn't publish (moved, renamed, or hidden pages). It always exits 0, so work in progress on either side doesn't block a build; on GitHub Actions the warnings are also annotations.

`layouts/_partials/structured-data.html` adds JSON-LD: a `TechArticle` per content page (`WebSite` on the home page) and a `BreadcrumbList` from the site home down to the current page. Taxonomy pages get neither. `description` is only set from front matter, and `version` comes from `_partials/docs-version.html`, the same id that `llms.txt` and the Markdown copies name. `params.publisher_name` overrides the publisher (default: Axoflow).

## Social preview image

Off until a site sets it, per site (the image differs between products):

```toml
[params]
  images = ["images/social-card.png"]   # 1200x630; under assets/ for og:image:width/height
  socialImageAlt = "Axoflow documentation"
```

`params.images` is Hugo's own: its embedded `opengraph.html` and `twitter_cards.html` then emit `og:image` and `twitter:image` and switch `twitter:card` from `summary` to `summary_large_image`. A page's front matter `images`, or a page resource named `*feature*`, `*cover*` or `*thumbnail*`, overrides it. `layouts/_partials/social-image.html` adds what those templates leave out, only while the page shows the site-wide image: `og:image:width`/`height` (only when the path resolves under `assets/`, not `static/`) and `og:image:alt`/`twitter:image:alt` from `socialImageAlt`.

## Glossary

A filterable glossary page plus an inline tooltip shortcode, shared by every site using this theme. Descended from `kubernetes/website`'s glossary by way of `falcosecurity/falco-website`, and rewritten to carry **no JavaScript** — Docsy drops jQuery in 0.18, and all four behaviours the original needed a script for are things the platform now does on its own.

### What the theme provides

| File | Job |
| --- | --- |
| `layouts/docs/glossary.html` | The page. Reached by `layout: glossary`. |
| `layouts/_partials/docs/glossary-path.html` | Returns `params.glossary.path`. One place, three readers. |
| `layouts/_partials/docs/glossary-terms.html` | Returns the term pages as a resource slice. |
| `layouts/_partials/docs/glossary-validate-link.html` | Checks each term's `full_link` at the site's own `errorLevel`. |
| `layouts/_shortcodes/glossary_tooltip.html` | Inline term link with a hover definition. |
| `layouts/_shortcodes/glossary_definition.html` | Inlines a definition into another page. |
| `assets/scss/_glossary.scss` | Imported from `_styles_project.scss` here, so a site needs no stylesheet of its own. |
| `i18n/en.toml` | The six UI strings. |
| `config/_default/config.toml` | `params.glossary.path`, default `/reference/glossary`. |

A site supplies the content and the tags. Nothing in the theme touches the bundle until a page asks for a term, so a site with no glossary pays nothing and needs no opt-out.

### Setting one up

1. Create the leaf bundle. **`index.md`, not `_index.md`** — that is what keeps the terms off the sidebar and out of the URL space while still letting each one be a page with front matter.

   ```yaml
   # content/reference/glossary/index.md
   ---
   title: Glossary
   description: A standardized list of Axoflow terminology.
   layout: glossary
   body_class: glossary
   weight: 10
   ---
   ```

   Elsewhere than `content/reference/glossary/`? Set `params.glossary.path` in the site's config to match.

2. Write the tags, one file each, in the site's own `data/canonical-tags/`. They are per-site: the terms a product needs grouping by are not the terms another one does.

   ```yaml
   # data/canonical-tags/fundamental.yaml
   id: fundamental
   name: Fundamental
   description: Terms you meet in the first hour with the Axoflow Platform.
   ```

   `id` has to be a valid CSS identifier: it becomes both an element id and a class. `description` is the chip's `title` attribute. Adding a tag needs this file and nothing else — the layout generates the CSS rule that reveals it.

3. Write the terms, one file per term, beside `index.md`. **The filename is the lookup key, not the `id` field** — keep them equal or the shortcodes error.

   ```yaml
   ---
   title: AxoRouter
   id: axorouter
   full_link: /architecture/#router
   short_description: >
     The router and data curation engine of the Axoflow Platform.
   aka:
   - Router
   tags:
   - architecture
   - fundamental
   ---
   One or two sentences. Renders as the preview, and may itself use tooltips.

   <!--more-->
   The rest. Renders inside a <details> that the page only draws when this part
   is non-empty.
   ```

   | Field | Notes |
   | --- | --- |
   | `title` | Required. Sorts the list, and is the tooltip's default link text. |
   | `id` | Required. Must equal the filename stem. |
   | `short_description` | Required. The hover text. **Front matter, so no shortcodes** — write product names out literally. Wrap anything containing `--` in backticks (`` `--feature-gates` ``), or it renders incorrectly. |
   | `full_link` | Optional. Where the tooltip links instead of the glossary entry. Use it wherever a real concept page exists. Site-relative, and validated — see below. |
   | `aka` | Optional list. Renders as "Also known as". |
   | `tags` | Required. Must match ids in `data/canonical-tags/`. A term with no matching checked tag is invisible. |

4. Use it. `{{< glossary_tooltip term_id="axorouter" >}}`, or with `text="the router"` to inflect it. An unknown `term_id` **fails the build** rather than shipping a dead link.

   `{{< glossary_definition term_id="axorouter" length="short" >}}` inlines the definition into a concept page, so the two cannot drift. `length` is `short` (first paragraph) or `long`/`all`; `prepend="Here,"` splices your own opening onto the first sentence.

### `full_link` is checked, unlike other front matter

`full_link` is the one internal link on the site that `_markup/render-link.html` cannot see, because front matter is not markdown. Left alone, a renamed target page points every tooltip for that term at a 404, silently — on the page a reader opens precisely when they are already unsure.

`glossary-validate-link.html` closes that. It reports three things at whatever `params.render_hooks.link.errorLevel` the site already sets for its markdown links (`ignore` disables it entirely):

```text
WARN  glossary term "reference/glossary/flow.md" has an unresolvable full_link "/data-management/moved-away/"
WARN  glossary term "reference/glossary/siem.md" sets an absolute full_link "https://…"; use a site-relative path
WARN  The "glossary_tooltip" render hook was unable to find heading ID "no-such-heading" in architecture/_index.md. Linked from reference/glossary/axorouter.md (full_link)
```

Fragments go to the render hook's own `inline/h-rh-l/validate-fragment.html`, which is reuse worth being deliberate about: that validator carries three fallbacks a plain `.Fragments.Identifiers` check does not — hand-placed `<a name="x">` anchors, anchors arriving through an `include-headless` snippet, and the `skip_fragment_validation` opt-out for pages whose anchors a shortcode generates at render time. A second implementation would report false breakage on all three.

Both the layout and the tooltip shortcode call it through `partialCached`, keyed by term id, so each term is checked once per build no matter how many tooltips point at it. The layout's call is what covers terms that no page happens to link to.

### How the filter works without a script

`_glossary.scss` hides **every** term, and the layout generates one rule per tag that reveals its own:

```css
#glossary:has(#glossary-filter-architecture:checked) .glossary-terms > li.tag-architecture { display: list-item; }
```

Showing beats hiding, so a term carrying three tags stays visible while any one of them is ticked and vanishes when the last is unticked — the OR semantics the Kubernetes original emulates in JavaScript with a `data-show-count` reference counter on every `<li>`. The weight works out because `:has()` takes the specificity of its most specific argument: the `#glossary-filter-*` inside it is an ID.

The other three behaviours:

- **Expand/collapse** is `<details>`, which also inherits the chevron treatment `_axo-content.scss` gives every hand-written `<details>` under `content/`.
- **Select all** is `<input type="reset">`: the defaults are all-checked, so reset *is* select-all. There is deliberately no "deselect all", which is the one thing that would need script.
- **Deep links** are `li:target`, which outranks the filter. That is the entire job that `?all=true` does on every Kubernetes tooltip link, and why ours carry no query string.

Tooltips themselves need no init either: Docsy's `base.js` initializes every `[data-bs-toggle="tooltip"]` on the page, in 0.15 through jQuery and in 0.18 through vanilla `bootstrap.Tooltip.getOrCreateInstance`. Same markup contract on both sides of the jQuery drop. The Bootstrap 4 spelling `data-toggle` is inert — that is what the Falco copy still ships.

### Traps

- **`layouts/docs/glossary.html` resolves through the page's type.** On both current sites everything resolves under `docs/`, which is why the file sits there beside `docs/baseof.html`. Confirm with `hugo --templateMetrics | grep docs/` before assuming it on a new site; if the type differs, the file moves to `layouts/<type>/glossary.html`.
- **`trim` takes the cutset last.** `{{ $s | trim " \n" }}` trims the *cutset* using the string and returns garbage; it shipped every tooltip empty until it was caught. Write `{{ trim $s " \n" }}`.
- **`.glossary-tooltip` needs the long selector.** `_axo-content.scss` states `.td-main .td-content a { color: … }`, so a bare `.glossary-tooltip` loses to it wherever the file is imported and every tooltip renders orange instead of body-coloured.
- **Vale reads front matter.** `id: axorouter` trips `Vale.Terms`, and product-name slugs trip `Vale.Spelling`. Expect a few unavoidable alerts per term file, or scope the two rules off the glossary directory in the site's `.vale.ini`.
- **PurgeCSS**: every class is written in this theme's layouts, which `postcss.config.js` scans, so nothing here needs a safelist entry. Verify after adding classes.

## Shared Claude config

The `.claude/` directory here contains commands and reference docs shared across all projects using this submodule. Each project symlinks these into its own `.claude/` directory alongside project-specific files (style guide, etc.).

### Skills

- `.claude/skills/chrome-parity/` — review whether the chrome still *looks* like axoflow.com's, and decide what to change when it does not. The visual half the four checkers deliberately do not cover: it carries `measure.js`, a console snippet that measures rendered geometry and type on either site, plus the tolerances for judging the diff. Needs a browser the user drives — Chrome cannot start under Claude Code's sandbox.
- `.claude/skills/check-prerequisites/` — reads a how-to page cold in a subagent and lists the accounts, roles, credentials, resources, and earlier steps it needs but never sets up, as stated, linked, late, or missing. `/review-page` runs it on task pages. Adapted from GitBook's `prerequisite-gap-checker` (MIT).
- `.claude/skills/docs-ia/` — information-architecture audit: Diátaxis classification, mixed pages, reader-journey gaps, and sidebar structure (weights, duplicate titles, orphans, dead ends, unused snippets). `scripts/ia_inventory.py` does the deterministic part (front matter, Hugo-style link and include resolution, per-page type signals); the skill decides what to change and hands moves to `/move-page`.
- `.claude/skills/upstream-sync/` — for a site that mounts an upstream doc set from `upstream/` (AxoSyslog CV, AxoLocker): review the upstream changes since the pinned submodule commit (default: a preview up to upstream `origin/main`), check the local override pages against them, and decide for the rest whether they apply, need an `only-in` block upstream, an override, or a stub. `scripts/upstream_changes.py` reads the `[module]` mounts and sorts the changed files into buckets (overridden, orphaned override, shared snippet/layout, new, changed, deleted); the skill writes the report and edits nothing until approved.

### Agents

- `.claude/agents/review-agent.md` — runs `/review-page` in a fresh context, read-only, on Sonnet. A fresh context reviews what's on the page, not what the conversation meant to write, and several can run in parallel (for example, before a release). It follows `review-page.md` instead of carrying its own checklist, so the two can't drift.

- `.claude/agents/visual-storyteller.md` — draws documentation figures (architecture, data flow, process) as hand-written SVG in the Axoflow palette and font, with `role="img"`, a `<title>` and `<desc>`, alt text, and the text description the page needs after the figure. Adapted from agency-agents' Visual Storyteller (MIT), with the marketing and social-media parts replaced by documentation-figure rules.

There is deliberately no writer agent: writing depends on the conversation's context (decisions, product facts, corrections), which a subagent gets only through its brief.

`scripts/setup-claude.sh` links the shared commands, docs, skills, and agents into a project. It skips a skill that the project has as a real directory, so remove a local copy before re-running it.

### Commands

- `.claude/commands/sync-chrome.md` — run the four chrome checkers and update the data files that drifted
- `.claude/commands/move-page.md` — workflow for moving/renaming pages
- `.claude/commands/review-page.md` — page review against the style guide
- `.claude/commands/new-page.md` — new page creation workflow

### Reference docs

- `.claude/docs/shortcodes.md` — available Hugo/Docsy shortcodes
- `.claude/docs/frontmatter.md` — front matter fields and rules
- `.claude/docs/new-section.md` — adding pages and sections
