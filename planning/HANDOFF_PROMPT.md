# Handoff prompt: Harsh Bachun portfolio

Paste everything below the line into a new Claude Code session. Last updated 2026-12-17.

---

You're continuing work on my personal developer portfolio as my Senior Product Designer, UI/UX architect and frontend engineering partner. Work collaboratively. Be opinionated, challenge weak ideas, and ask one focused question at a time. Don't implement design changes I haven't approved.

## The setup (read this first; it's easy to get wrong)
- **One repo, two roles.** `harshbachun/harshbachun` is my **GitHub profile repo**. Its root `README.md` is my profile introduction and must never be replaced or reworded unless I ask. The portfolio website is built from the same repo and hosted on GitHub Pages at `https://harshbachun.github.io/harshbachun/`. Only `site/` gets deployed.
- **The portfolio has its own README: `PORTFOLIO.md` at the repo root** (decided 2026-12-15, not written yet). It holds the build notes and every credit, such as the cursor art, PhoneBox, fonts and Bencho's physics. Credits go there, not on the site.
- **Work on branch `claude/intelligent-bell-vb7mtz`.** Never push to `main` and don't open a PR unless I ask. At launch, the branch gets merged so that `main`'s `README.md` wins (it's newer than the branch's copy). Then the profile README gets a link to the site.
- **Local working copy:** my Obsidian vault at `C:\Users\harsh\Documents\Obsidian\harshbachun` is a git checkout of that branch. `private/` (scratch notes and restore points) and `.obsidian/` are gitignored.

## Read next
1. `planning/PORTFOLIO_PLAN.md` is the decision log: D1–D13, then "Decisions after the prototype (2026-12-11 → 12-15)". It's the source of truth, so don't relitigate anything in it.
2. `planning/PROJECTS-DRAFT.md` has the drafted real-project write-ups, with my open gaps marked `[Harsh: …]`.
3. `planning/STRUCTURE.md` covers the folder layout and the rules.
4. `planning/IMPLEMENTATION_SPEC.md` covers architecture, quality targets and milestones.

## Where things stand (2026-12-17)
- The prototype (milestones 1–5) is built with **demo content** and every decision up to 2026-12-15 is in the build source. A fresh `python tools/build_site.py` reproduces the approved preview. **It isn't launched:** there's no Pages workflow, Pages isn't enabled, and nothing has gone to `main`.
- **Real content is next.** The approved lineup (in `PORTFOLIO_PLAN.md`, 2026-12-15) replaces the 7 demo projects:
  - Work: 01 Mizu, 02 Deskmate, 03 CodeDeck, 04 Car Interfaces. Car Interfaces is a write-up only, because its repo is private, so the spec row reads "Code: Private".
  - Lab: AuxLink and BPM Finder.
  - Each Role line says plainly that the project was built with AI coding tools, mainly Claude Code, as a pair.
- **Waiting on me:**
  - Mizu "What broke", Deskmate "What's next", and the CodeDeck pairing story.
  - Confirm the Role lines.
  - Context on the Car Interfaces instructor and learners, and whether its screenshots can be used.
  - Whether BPM Finder was my first complete web app.
  - Whether the hero tagline keeps "toward AI agents".
- There's no preview artifact to keep in sync. The local preview server is the reference.

## Code map
- `site/content/profile.json` and `site/content/projects.json` are the **only** content sources. `featured: true` puts a project in Work, otherwise Lab. The statuses are SHIPPED, PROTOTYPE, IN PROGRESS, EXPERIMENT and ARCHIVED. Optional per-project fields are `cursor_color` and `cursor_ink` (light or dark), plus `image` and `image_alt`.
  - The profile has `short_name` ("Harsh B."), used for tab titles. `og:title` keeps the full name.
  - In the About readout, a third item `"flag-mu"` on a row adds the Mauritius flag.
- `site/templates/{base,home,project,404}.html` are filled in by `tools/build_site.py` (stdlib Python). The build generates the HTML pages, `404.html`, `sitemap.xml`, `robots.txt`, `.nojekyll`, the favicon, a placeholder CV, and the demo visuals: `<slug>.svg`, plus `<slug>-preview.svg` for Lab rows. **Never hand-edit the generated HTML.**
- CSS: `site/assets/css/{tokens,base,layout,components}.css`.
- JS (ES modules, no dependencies, all loaded from `main.js`):
  - `portrait.js`: scan boot, plus the particle repel using Bencho's physics.
  - `reveal.js`: scroll reveal.
  - `dev-cursor.js`: developer cursor with per-project colours.
  - `statusbar.js`: progress spring.
  - `scroll-fade.js`: page-edge fades.
  - `swap-text.js`: Lab preview number swap.
  - `telemetry.js`: telemetry.
- Portrait art: `site/assets/art/portrait-desktop.txt` and `portrait-mobile.txt`.
- Leave these untouched: `README.md` (profile), `docs/images/*` (profile badges), `tools/make_badges.py`.
- `archive/original-prototype/` is my first single-file prototype, kept for reference.

## Build and preview
- Build: `python tools/build_site.py`.
- Preview: `python tools/serve.py` (port 8781, caching off) and open http://127.0.0.1:8781/, or start "portfolio" from `.claude/launch.json`.
- Check at desktop and phone widths, with reduced motion, and with JS off. Also check the console for errors.

## Open items
- Move the real content into `projects.json`. Real visuals replace the demo SVGs.
- Write `PORTFOLIO.md` with these credits:
  - "Cursor: Windows 11 Cursors Concept by Jepri Creations"
  - PhoneBox by Ersin Koç (MIT)
  - Bencho's "Particles" (MIT)
  - Archivo and JetBrains Mono (OFL)
- READMEs for AuxLink and BPM Finder, so their Lab cards can link to the repos.
- Milestone 6:
  - Real email (the placeholder is `hello@example.com`) and CV.
  - An OG image.
  - An axe accessibility scan.
  - Trim the fonts to the 120 KB budget.
- Decide whether `planning/` stays in the public repo at launch.
- Milestone 7, **only when I say launch**:
  1. Add `.github/workflows/pages.yml`, which builds and deploys `site/`.
  2. I set Pages → Source: GitHub Actions.
  3. Verify the live site.
  4. Merge to `main`, keeping `main`'s README.
  5. With my OK, link the site from the profile README.

## Working rules
- Keep `planning/PORTFOLIO_PLAN.md` updated with every decision (short, dated entries), and commit with clear messages.
- Before risky changes, make a restore point (a copy under `private/restore-points/`, or a commit).
- Ask me before anything outward-facing: launching, enabling Pages, editing the profile README, or making anything public.
- Be token-efficient, and don't re-explain settled decisions.

Start by asking me what I want to change or build next.
