# Project notes

Working notes that aren't on the site. The write-ups themselves live in `site/content/projects.json`; the draft they came from is in git history and `private/restore-points/2026-12-28-before-real-projects/`.

## Pictures
They live in `site/assets/img/work/` as 1600 × 1000 WebP on a plain `#121213` background. A project shows a placeholder until `image` and `image_alt` are set in `projects.json`.
- **Corolla Fielder:** decided 2026-12-28 to show the screens as they are, with the number plate and emblem, and Harsh's friend has agreed (2026-12-28). The site uses Harsh's own photo of the console in the car, with the background removed; the full-size cutout is in `private/pictures/`. Harsh set its position in `private/pictures/place-picture.html`: x 84, y 140, width 1432 on the 1600×1000 canvas, running off the bottom edge on purpose. If more screens are added, lead with the home screen, then the equaliser and music screens. Recapture those two with a song playing.
- **Mizu:** `android-main-night-v2.png` and `android-spill-v2.png` from its repo.
- **Deskmate:** `hero.png` from its repo.
- **AuxLink:** `auxlink-first-launch.png` from its vault folder.
- **CodeDeck:** captured 2026-12-28 from its PC simulator, not the tablet, after the app was renamed from Tablet Companion to CodeDeck (that rename is not committed or released yet). A lecture PDF file name is visible.
- **BPM Finder:** captured 2026-12-28 after tapping at 124 BPM.
- **my.t Box:** `docs/home.jpg` from its repo, shown inside the TV frame from the project's own browser preview.
- **Color Page:** v1.1.3 captured in its own tablet preview on the PC, with a frame Resolve sent on 2026-12-18 and the grade pushed to that clip. The clip is `HAWAIIAN_LANDING.mov`; who owns the footage isn't recorded, so confirm before launch.
- **Virtual DDJ-FLX4:** `docs/showcase.png` from its repo, already public in its README. It shows Pioneer DJ's artwork and logos, two song titles and their artists; the README says to get permission before publishing the artwork. Harsh chose this picture on 2026-12-28.

## Lab links
- **AuxLink:** no link until its repo has a README.
- **BPM Finder:** links to the live app. Its README is only a title.

## Credits (in the Portfolio branch's `README.md`)
- Deskmate is based on PhoneBox by Ersin Koç, MIT.
- my.t Box picture: wallpaper photo of Le Morne by Xavier Coiffic on Unsplash.

## Deskmate candidate pages
Researched 2026-12-28 from Deskmate's source and the official docs. Nothing is built or tested.

*AI Agent Activity: feasible, Claude Code first*
- Today `SessionMonitor` reads whole sessions only, and `ClaudeTranscript` skips sub-agent records. `ClaudeHook` already installs a permission hook in Claude Code, so there is a pattern to extend.
- Working / completed: the `SubagentStart` and `SubagentStop` hooks give each agent's ID and type. Tool hooks carry the same ID, so the page can show what each agent is doing.
- Name: Claude Code 2.1.330 saves a short task description per sub-agent (`subagents/agent-<id>.meta.json`). That file isn't covered by the hooks docs, so it may change.
- Waiting: probably from permission prompts. To test.
- Failed: the docs show no success/failure field on `SubagentStop`. It would have to be inferred, so test before promising it.
- Avatars: Deskmate draws them, picked from the agent's ID so each keeps its look.
- Privacy: task descriptions can reveal private work. Follow the existing "share session titles" setting.
- Codex and Cursor sub-agents: not researched.

*Currently Playing: feasible, but needs a new Discord source*
- Deskmate's local Discord connection can set an activity but has no command or event for reading your own. The `activities.read` login scope isn't available to apps.
- **Chosen 2026-12-28: option A.**
- Option A: a private Discord bot in a server you're in, with the Presence intent on. Gives live updates. Its token must never ship in the exe, so friends would each need their own bot or a small relay.
- Option B: Lanyard, an existing service. Least work, but anyone with your Discord ID can read your status.
- Option C: detect the game on the PC. No Discord needed, but no Discord activity details, and it's new code.
- Game name is always sent. Details, timer and artwork are optional, so the page needs a fallback image.
