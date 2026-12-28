# Vault and repo structure

This Obsidian vault is also the working copy of `harshbachun/harshbachun`. Its layout mirrors the repo, so it can become a git checkout without moving anything.

```
harshbachun/                  vault root = repo root
├─ site/                      published to GitHub Pages (only this folder)
│  ├─ index.html, work/<slug>/index.html
│  ├─ assets/{css,js,fonts,img,art}/
│  ├─ content/*.json          source content (from the repo)
│  └─ templates/*.html        build templates (from the repo)
├─ tools/                     build_site.py, ascii_downsample.py, make_badges.py
├─ planning/                  PORTFOLIO_PLAN.md, IMPLEMENTATION_SPEC.md, notes for the repo
│  └─ attachments/            images pasted into notes
├─ docs/images/               README badges (from the repo)
├─ archive/original-prototype/  first single-file particle prototype, kept for reference
├─ private/                   gitignored: scratch notes, never pushed
├─ .claude/launch.json        local preview server (serves site/ on :8781)
├─ .github/workflows/pages.yml  added only at launch (milestone 7)
├─ PORTFOLIO.md               portfolio README: build notes and credits (not deployed)
└─ README.md                  GitHub profile README (from the repo; don't overwrite)
```

## Rules
- Only `site/` is deployed. The Pages workflow uploads `site/` as the artifact, so nothing else in the vault goes public on the website. Everything not gitignored is still public in the repo.
- New Obsidian notes land in `private/` by default. Move a note to `planning/` when it should be in the repo.
- Obsidian hides `site/`, `tools/`, `docs/` and `archive/` from search and the graph view.
- `.obsidian/` is gitignored, so vault settings stay local.
- Pages URL: `https://harshbachun.github.io/harshbachun/`. All site paths are relative, so it also works from a custom domain later.

## Current state (2026-12-17)
- The vault is a git checkout of `claude/intelligent-bell-vb7mtz`. Edit here, then commit and push to that branch. Never push to `main` (see `HANDOFF_PROMPT.md`).
- `site/` is build output. Edit `site/content/*.json`, `site/templates/*.html` or `site/assets/`, then run `python tools/build_site.py`. Preview with `python tools/serve.py` on http://127.0.0.1:8781/, or start "portfolio" from `.claude/launch.json`.
- Every decision up to 2026-12-15 is in `planning/PORTFOLIO_PLAN.md`, and its code is in the build. `DECISIONS-PENDING.md` has been folded in and deleted.
- The real projects are in `site/content/projects.json` (2026-12-28), with placeholder pictures. Pictures still needed are listed in `planning/PROJECT-NOTES.md`.
- Restore point from before the sync: `private/restore-points/` (gitignored, local only).
