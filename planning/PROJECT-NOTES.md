# Project notes

Working notes that aren't on the site. The write-ups themselves live in `site/content/projects.json`; the draft they came from is in git history and `private/restore-points/2026-12-28-before-real-projects/`.

## Pictures needed
Each project shows a placeholder until `image` and `image_alt` are set in `projects.json`.
- **Corolla Fielder:** decided 2026-12-28 to show the screens as they are, with the number plate and emblem, once Harsh's friend agrees. **Don't publish them before that.** Lead with the home screen, then the equaliser and music screens. Recapture those two with a song playing.
- **Mizu, Deskmate, CodeDeck, AuxLink, BPM Finder:** not chosen yet.

## Lab links
- **AuxLink:** no link until its repo has a README.
- **BPM Finder:** links to the live app. Its README is only a title.

## Credits for `PORTFOLIO.md`
- Deskmate is based on PhoneBox by Ersin Koç, MIT.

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
