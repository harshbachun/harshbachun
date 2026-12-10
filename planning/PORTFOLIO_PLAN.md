# Portfolio — Planning Log

Living record of decisions for the Harsh Bachun portfolio (harshbachun/harshbachun).
Status: **Working prototype built (milestones 1–5, demo content). Not launched** — no Pages workflow, nothing on `main`.

Preview locally: `python3 tools/build_site.py`, then serve the repo's parent folder so the site sits at `/harshbachun/` (e.g. symlink `site` → `serve/harshbachun`, `python3 -m http.server` in `serve`). Edit content in `site/content/*.json`, never the generated HTML.

## Fixed constraints
- Static site, GitHub Pages, no backend. HTML/CSS/JS first; any library must justify itself.
- Site lives in this repo. `README.md`, `docs/images/*`, `tools/make_badges.py` are preserved untouched.
- Honest skill framing: learner (Python, HTML, CSS, SQL). No mastery claims, no skill bars.
- Avoid: template look, badge walls, heavy gradients/glass, gratuitous motion.

## Repository audit (2026-12-10)
- Contents: `README.md` (profile README), `docs/images/` (7 SVG 3D "keycap" buttons: Python/HTML/CSS/SQL, DJing, Gaming, LinkedIn — JetBrains Mono, embedded font), `tools/make_badges.py` (generator).
- Default branch `main`, public, Pages not enabled.
- **URL conflict (open decision):** only a repo named `harshbachun.github.io` is served at `https://harshbachun.github.io/`. Pages from `harshbachun/harshbachun` is served at `https://harshbachun.github.io/harshbachun/`. Options:
  1. Accept the `/harshbachun/` path (zero cost, slightly odd URL).
  2. Custom domain (e.g. a `.dev`/`.me`) pointed at this repo — serves at root, most professional, ~yearly fee.
  3. A tiny `harshbachun.github.io` repo containing only a redirect (conflicts with "no new repo" — needs explicit OK).
- Pages notes: root `index.html` takes precedence over `README.md`; add `.nojekyll`; use relative asset paths so any of the options above works.
- Candidate project repos seen: `codedeck-vscode`, `Car-Interfaces` (private), `DeskMate`, `bpm-finder`. No repo found for Academic Knowledge Engine. Project evaluation pending.

## Reference analysis — gazijarin.com (summary)
- Stack: React + Vite SPA, Bootstrap + MUI (~850 KB JS/CSS). Fonts: NTR (body/headings), Libre Baskerville (long-form logs).
- Palette is the well-known "Brittany Chiang v4" navy/mint (`#0a192f`, `#112240`, `#ccd6f6`, `#64ffda`) — conventional, widely reused.
- Memorable parts are **personal, self-built interactions**, not the styling:
  - Hero: photo sampled into ASCII characters on a 2D canvas; particles fly in, cursor repels them. Typewriter "hi, gazi here."
  - Opt-in "game mode": canvas overlay platformer; a robot jumps across the page collecting "brain cells". Disabled ≤800px.
- Structure: fixed `/home /about /experience /software /hardware /art` slash-nav; tabbed experience; project carousel; hardware cards → long-form "project log" pages; masonry art gallery; staggered fade-in via IntersectionObserver; reduced-motion respected.
- Lesson: conventional, readable base + one or two signature interactions that express the person.

## Project evaluation (2026-12-10, draft — awaiting user confirmation)
| Project | Repo | State | Evidence | Verdict (proposed) |
|---|---|---|---|---|
| DeskMate — old Android phone → desk panel for Windows PC (PC stats, AI quota, Discord, VALORANT page, shortcuts) | `DeskMate` public, MIT | Released .exe, polished README, ~23k LOC C# + app | Strong screenshots (hero.png etc.) | **Feature** — most complete, shippable |
| CodeDeck — tablet companion for VS Code (Python) | `codedeck-vscode` public | v0.1.1 early prototype, active, ~21k LOC TS, unit/integration tests | No screenshots yet | **Feature** — needs screenshots/short video; strong origin story (built around own uni module ICDT1201Y) |
| DriveWell (Nissan March K13) — in-car launcher, parking intercom, learner records w/ Google Sheet sync | `Car-Interfaces` private (Obsidian vault) | Launcher on tablet; **not yet run on car screen**; Kotlin/Compose + web preview | Polished dashboard renders | **Feature as case study, no code link** — pending: permission from driving school, redact learner data, careful use of Nissan marks |
| BPM Finder — tap-tempo web app | `bpm-finder` public | Small (Jul 2026), HTML/CSS/JS | — | **Lab/archive** entry — shows growth |
| Academic Knowledge Engine | not found | ? | ? | Need location/state from user |
- Honesty issue to settle: codebases are large and multi-language (C#, Kotlin, TS) vs stated learning stack → likely built with AI coding agents. Framing of the user's role must be explicit and truthful.

## Decisions
- **D1 Personality (2026-12-10):** Lead with *ambition and craft* — "an early-career engineer who's clearly going places." Craft is shown through the site's own execution and honest project write-ups, never through claims or adjectives. Interests (agents, automotive, DJ) are supporting texture, not the headline.
- **D2 Visual mood (2026-12-10):** Dark & technical (instrument panel / editor feel). Guard rails: must not read as the generic navy+glow dev template — restraint, no neon glows, precise type does the work.
- **D3 Colour (2026-12-10, from user's "Digital Blue" reference):** Blue scale 50–950, signal blue `#0066FF` (500).
  - Base: neutral near-black graphite (~`#0B0B0C`/`#121212`), not navy. Navy shades (800–950: `#002966` `#001433` `#000E24`) only for occasional surfaces/emphasis.
  - Blue used sparingly as the signal colour. Contrast on near-black: 500 `#0066FF` ≈3.9–4.1:1 → large text, UI, fills only; 400 `#3385FF` ≈5.3:1 → minimum for links/small text; 200 `#99C2FF` for highlighted text.
  - Take the colours, not the reference's SaaS component style (pill buttons, icon circles, rounded fintech cards).
- **D4 Typography (2026-12-10):** Clean modern sans + mono (option A). Provisional pair: **Geist** (UI/body/headlines) + **Geist Mono** (labels, dates, data). Self-hosted variable woff2, subset. Distinctiveness comes from scale and weight contrast, tight tracking on large headlines, and the mono detail layer — not from a novelty face. Fallback pair if Geist feels too "startup": IBM Plex Sans + Plex Mono.
- **D4 Typography (2026-12-10):** Display + neutral body + mono layer. Headlines: Archivo (wide/expanded cuts, variable width axis). Body: Archivo at normal width. Labels/data/technical detail: JetBrains Mono (continuity with README badges). Self-hosted, subset woff2 files.
- **D5 Hero signature — "signal acquisition" (2026-12-10):** User's own ASCII self-portrait (at his DJ decks) is the hero. Original treatment, not the reference's scatter physics:
  - Boot: blue scan line sweeps down; rows lock in after brief glyph flicker; ~1.5 s, once.
  - Desktop hover "focus lens": cells near cursor swap to denser glyphs and shift to signal blue. No scattering.
  - **Revised 2026-12-10 (user decision):** focus lens removed; user's original particle repel restored (characters scatter from pointer, drift back; original physics constants). Mouse/pen only. Scan-line boot kept. Noted to user: this repel is close to the reference site's signature effect.
  - Mobile: slow scan pass tied to scroll; no touch-drag. Separate lower-res (~70 col) portrait for small screens.
  - Keep reduced-motion static render + accessible label. Render in JetBrains Mono.
- **D6 Hero composition — "instrument stack" (2026-12-10):** Portrait large & centred (main display) → full-width wide-Archivo HARSH BACHUN overlapping its lower edge → one-line intro → telemetry bar (JetBrains Mono). Telemetry is purely engineering (e.g. Mauritius local time, last public commit, currently learning, currently building) — no music items. Boot scan line continues through name + telemetry so the hero powers on as one unit. Stacks naturally on mobile.
- **D7 Navigation — telemetry becomes the nav (2026-12-10):** After the hero, the telemetry bar docks to the top as a status bar: current section (`02 / WORK`), section links, thin blue scroll-progress line. Mobile: slim top bar + menu button → full-screen section index. Assumed structure: one-page home (hero → work → about → contact) + per-project pages (to confirm at architecture stage).
- **D8 Project content (2026-12-10):** Build with **demo/placeholder project data** for now. Real projects (including personal, non-academic ones) are added later, so the project system must be data-driven and easy to extend. The evaluation table above is reference only, not the final selection. Deferred: final shortlist, AI-assisted authorship framing, DriveWell permission, Academic Knowledge Engine.
- **D9 Project presentation — hybrid (2026-12-10):** Top 2–3 projects as large "readout" panels; all others in a spec-sheet **Lab** index (number, title, type, year, status; hover preview on desktop; row → project page). Status labels (default set): `SHIPPED`, `PROTOTYPE`, `IN PROGRESS`, `EXPERIMENT` (+ optional `ARCHIVED`). Data-driven from one project data file.
- **D10 About section (2026-12-10):** Short first-person paragraph (3–4 honest sentences, no clichés) beside a mono spec-sheet readout (BASED IN / STUDYING / LEARNING / DRAWN TO / OFF-SCREEN). No second photo. Personal interests (DJ, motorsport, gaming) live here as texture. Journey timeline = possible later addition.
- **D11 Motion budget — minimal (2026-12-10):** Only the hero animates (signal acquisition boot + focus lens). Everything else is static apart from small hover/focus feedback and functional state changes (status bar section readout + progress line update instantly, no flicker). No scroll reveals, no page-transition effects, no custom cursor, no easter eggs (for now). Reduced-motion: hero renders static.
- **D12 Contact — "open channel" panel (2026-12-10):** Final section in telemetry style: one-line invitation, email with copy-to-clipboard (demo address for now), LinkedIn (`linkedin.com/in/harshbachun`), GitHub (`github.com/harshbachun`), CV download (placeholder PDF). No contact form / no third-party form service.

- **D13 Direction approved + URL (2026-12-10):** "Signal Acquisition" approved as below. URL option (a) `harshbachun.github.io/harshbachun/` for now; custom domain later. Relative paths throughout.

## Consolidated direction — "Signal Acquisition" (approved)
- **Idea:** the site is one precise instrument that powers on. Ambition and craft are shown by execution, not claimed.
- **Look:** graphite near-black, warm off-white text, Digital Blue as a rare signal colour; Archivo wide headlines, Archivo body, JetBrains Mono for data/labels; hairline rules, no glows, no SaaS cards.
- **Home flow:** Hero (ASCII portrait at DJ decks → HARSH BACHUN → intro → telemetry) → Work (2–3 readout panels) → Lab (spec-sheet index) → About (story + spec sheet) → Open channel.
- **Nav:** telemetry docks as status bar (`02 / WORK`, links, progress line); mobile slim bar + full-screen index.
- **Motion:** hero only (scan boot + focus lens); everything else still.
- **Project pages:** problem · role · decisions · what broke · next + spec panel.

## Open questions
- Q14 Prototype review feedback — asked 2026-12-10.
- Prototype deviations from spec: copy-to-clipboard + Lab preview live in `main.js` (no separate files); scroll-linked mobile scan pass dropped (D11 minimal motion); OG image, Pages workflow, axe scan deferred to milestones 6–7. Fonts total ~130 KB (spec budget 120 KB) — subset further in milestone 6.
- Pending fact: source photo / generator for portrait available? (determines how the mobile version is made)
