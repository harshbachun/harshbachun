# Implementation Spec — "Signal Acquisition"

Status: **Draft for approval.** Design decisions D1–D13 are in `PORTFOLIO_PLAN.md`; this file turns them into a build plan.

## 1. Pages and sections

| Route | Contents |
|---|---|
| `/` | Hero → `01 Work` → `02 Lab` → `03 About` → `04 Open channel` |
| `/work/<slug>/` | Project page (one per project, generated from data) |
| `/404.html` | "No signal" page with route back home |

Home section anchors: `#work`, `#lab`, `#about`, `#contact`.

Project page template: title + status + year → summary → hero media → **Problem · Role · Decisions · What broke · What's next** → spec panel (type, stack, status, links) → next-project link.

## 2. Components

| Component | Behaviour |
|---|---|
| **Hero portrait** (`portrait.js`) | Canvas renderer for the ASCII art. Boot: scan line sweeps down, rows lock after brief glyph flicker (~1.5 s, once). Desktop: focus lens (cells near pointer → denser glyph + signal blue). No scattering physics. Reduced motion / no JS: static `<pre>` rendering. Desktop art ~148 cols; mobile art ~70 cols (derived by script from the original). Pauses when off-screen. |
| **Name block** | `HARSH BACHUN` in Archivo wide, overlapping portrait base; one-line intro. |
| **Telemetry bar** (`telemetry.js`) | `MRU <local time> · LAST COMMIT <age> · LEARNING <x> · BUILDING <y>`. Time via `Intl` (`Indian/Mauritius`); last commit from GitHub's public events API, fallback to build-time value; failures fail silently. |
| **Status bar nav** (`statusbar.js`) | Telemetry docks to top once hero scrolls out (IntersectionObserver). Shows `0N / SECTION`, section links, 1px blue progress line. Updates instantly (no animation). Mobile: slim bar + menu button → full-screen index (`<dialog>`, focus-trapped, Esc closes). |
| **Readout panel** | Featured project: large image, title, status label, one-liner, stack, "Open log →". |
| **Lab index** | Table-like rows: `NN · title · type · year · STATUS`. Desktop hover/focus shows preview image beside list; whole row is a link. |
| **Status label** | `SHIPPED` `PROTOTYPE` `IN PROGRESS` `EXPERIMENT` `ARCHIVED` — mono, outlined, colour-coded subtly (blue only for SHIPPED). |
| **About** | Paragraph + spec-sheet `<dl>` readout. |
| **Open channel** | Invitation line; email + copy button (Clipboard API, falls back to `mailto:`); LinkedIn; GitHub; CV PDF. |

## 3. Visual tokens (`tokens.css`)
- Colour: `--bg #0B0B0C`, `--surface #121212`, `--line #26272B`, `--text #EDEBE6` (warm off-white), `--text-dim #9A9893`, `--signal #0066FF` (large/UI only), `--signal-text #3385FF` (links/small text, ≥5.3:1), `--signal-soft #99C2FF`, `--navy #000E24` (rare surfaces).
- Type: Archivo variable (wdth 62–125, wght 100–900), JetBrains Mono variable. Fluid scale via `clamp()`. Headline wdth ~125, body wdth 100.
- Spacing: 4px base, scale 4/8/12/16/24/32/48/64/96/128. Max content width ~1200px; 12-col grid desktop, 4-col mobile.
- Shapes: square/2px radius, 1px hairlines. No shadows, glows, gradients or blur.

## 4. Technology

- **Plain HTML, CSS, JavaScript (ES modules). No framework, no runtime dependencies.** Nothing here needs one; this keeps the site small and maintainable.
- **Content data:** `site/content/projects.json` (demo data now) + `site/content/profile.json` (telemetry, about, contact, CV path).
- **Build step: one small Python script** (`tools/build_site.py`, standard library only, in the spirit of `tools/make_badges.py`). It reads the JSON and writes the Work/Lab markup into `index.html` and generates each `/work/<slug>/` page, `sitemap.xml`. Why: project content ends up in real HTML (good for SEO and no-JS visitors) while adding a project stays "edit one JSON entry".
- **Fonts:** self-hosted, latin-subset woff2, `font-display: swap`, hero headline font preloaded. Sourced once from the open-source releases (SIL OFL); licence files kept alongside.
- **Dev-only tooling (not shipped):** Playwright smoke script for screenshots at 375/768/1440 + console-error check; axe-core accessibility scan.

## 5. File organisation

```
/README.md                      (unchanged — profile README)
/docs/images/                   (unchanged — README badges)
/tools/make_badges.py           (unchanged)
/tools/build_site.py            NEW  JSON → HTML generator
/tools/ascii_downsample.py      NEW  makes mobile portrait from original art
/planning/                      planning docs
/site/                          ← everything published
  index.html                    (template regions filled by build)
  404.html
  robots.txt  sitemap.xml  .nojekyll
  content/projects.json  content/profile.json
  templates/project.html
  work/<slug>/index.html        (generated)
  assets/css/{tokens,base,layout,components}.css
  assets/js/{main,portrait,telemetry,statusbar,clipboard}.js
  assets/art/{portrait-148.txt,portrait-70.txt}
  assets/fonts/  assets/img/  assets/cv/harsh-bachun-cv.pdf (placeholder)
/.github/workflows/pages.yml    NEW  build + deploy
```

Publishing only `site/` keeps planning files and tools off the public website, and the repo root uncluttered.

## 6. Deployment (GitHub Pages)
- Official Pages workflow: on push to `main` → run `tools/build_site.py` → upload `site/` → deploy. No secrets needed.
- One manual step for you: repo **Settings → Pages → Source: GitHub Actions**.
- URL: `https://harshbachun.github.io/harshbachun/` (option a). All paths relative, so moving to a custom domain later = add `CNAME` + DNS, no code changes.
- The profile README continues to render normally on github.com/harshbachun.

## 7. Responsive behaviour
- Breakpoints: ~600px and ~1024px, content-driven.
- Mobile: hero stacks (portrait-70 → name → intro → telemetry wraps to 2 lines); no focus lens; boot animation still plays once. Readout panels stack image-over-text. Lab rows collapse to title + status (type/year beneath); no hover previews. Status bar = slim bar + menu.
- Touch targets ≥44px. Tested on iOS Safari and Android Chrome sizes.

## 8. Accessibility, SEO, performance
- Semantic landmarks, skip link, visible focus rings (signal blue), logical heading order, `lang="en"`.
- Portrait canvas `role="img"` with descriptive label; text alternative present.
- Contrast ≥4.5:1 for all body text (verified tokens above).
- `prefers-reduced-motion`: hero renders static. Site fully usable without JS (static portrait, telemetry shows build-time values, nav = plain anchors).
- Meta description, canonical, Open Graph/Twitter card (static OG image of the hero, generated once), JSON-LD `Person`, sitemap, robots.
- Budget: HTML+CSS+JS < 60 KB gzipped (excl. fonts/images); fonts < 120 KB; images AVIF/WebP with explicit sizes, lazy below fold. Target Lighthouse ≥ 95 in all four categories on mobile.

## 9. Milestones (each ends with screenshots for your review)
1. **Foundation** — folders, tokens, fonts, base layout, data files (demo), build script, Pages workflow (not yet live).
2. **Hero** — portrait engine (boot + focus lens), mobile portrait, name block, telemetry.
3. **Navigation** — status bar docking, section tracking, mobile menu.
4. **Work + Lab + project pages** — readout panels, Lab index, project template, demo projects.
5. **About + Open channel + 404.**
6. **Quality pass** — accessibility, SEO metadata, OG image, performance budget, cross-device QA.
7. **Launch** — PR to `main`, you enable Pages, verify live URL; then (with your OK) add a site link to the profile README.

All work happens on the development branch; nothing reaches `main` without a PR you approve.

## 10. Still open (not blocking the build)
- Real projects, copy, AI-assisted authorship framing, DriveWell permission.
- Real email + CV.
- Source photo for the portrait (only if the downsampled mobile art looks poor).
- Custom domain (later).
