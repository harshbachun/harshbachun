# Project write-ups: draft

Drafted 2026-12-15 from each repo's README, commit history and notes. These replace the demo projects (see the 2026-12-15 lineup entry in `PORTFOLIO_PLAN.md`). The fields match the existing project pages: card line, Problem, Role, Key decisions, What broke, What's next, and the spec rows.

**Gaps** are marked `[Harsh: …]`: the repos can't tell me these, and only you know them. Everything else is taken from the repos. Rewrite anything that doesn't sound like you.

When the vault becomes a checkout of the build branch, this text moves into `site/content/*.json`, and then this file is deleted.

---

## 01 Mizu

- **Slug:** `mizu`
- **Card:** SHIPPED · Automotive · 2026
- **Summary:** A driving-smoothness trainer: drive without spilling a virtual cup of water. Based on the water-cup trick from *Initial D*.
- **Tags:** Kotlin · Android · Web
- **Code:** https://github.com/harshbachun/mizu

**Problem**
Smooth driving is hard to judge from the driver's seat. You only notice harsh braking or a fast corner when a passenger complains. *Initial D*'s answer is a paper cup of water in the cup holder: if it spills, you drove badly. Mizu puts that cup on your phone.

**Role**
Solo project: concept, water simulation, Android app, web version and release. Built with AI coding tools, mainly Claude Code, as a pair: I set the direction, made the design calls and tested on real devices, and the AI wrote much of the code. [Harsh: confirm the split.]

**Key decisions**
- A real simulation, not a G-force bar. 265 ml of water in a paper cup runs on a shallow-water model driven by the phone's accelerometer, so the spills behave like real ones.
- Drives start and stop on their own: one starts above 10 km/h and ends after a minute stopped. You never have to touch the phone while driving, and the controls dim and ignore taps during a drive.
- Two Android versions from one idea: a native Kotlin app with Material 3, and the web app packaged with Capacitor. The web version also runs in a browser with a simulated car, keyboard and Xbox-controller driving, so it can be tried without a car.
- History is kept for every drive: distance, duration, peak G-force and spills, with log export.
- 56 automated tests cover the physics, sensors, controller input and UI.

**What broke**
[Harsh: one or two real problems. For example, sensor noise and calibration: it now recalibrates at the next stop or when you tap the cup. Or what went wrong between native versions 2.0 and 3.0.]

**What's next**
An iPhone version (research done, in `docs/research/iPhone build.md`). A drive recap after each trip (feasibility study written).

**Spec**
Status: Shipped (v3.0.2) · Type: Automotive · Year: 2026 · Built with: Kotlin · Material 3 · Capacitor · Web · Code: Repository ↗

---

## 02 Deskmate

- **Slug:** `deskmate`
- **Card:** SHIPPED · Tool · 2026
- **Summary:** Turns an old Android phone into a desk panel for a Windows PC: live stats, AI usage limits, Discord, VALORANT and media controls.
- **Tags:** C# · .NET · Kotlin · Android
- **Code:** https://github.com/harshbachun/DeskMate

**Problem**
An old phone in a drawer still makes a good second screen. Most PC monitoring tools want a whole monitor, and the things I check while working or gaming are spread across apps: CPU temperature, how much Claude and Codex usage I have left, who's talking in Discord, my VALORANT party.

**Role**
I forked PhoneBox, an open-source phone panel by Ersin Koç (MIT), and turned it into Deskmate. I cut it down to what one Windows PC and one phone need, and built new pages and a one-file installer for friends. Built with AI coding tools, mainly Claude Code, as a pair: I set the direction, made the design calls and tested on real devices, and the AI wrote much of the code. [Harsh: confirm, and add anything else that was yours.]

**Key decisions**
- One download. `DeskmateAgent.exe` installs itself, starts with Windows, sits in the tray and pushes the matching app to the phone. Nothing else to install on either side.
- USB first: no account, no server, no pairing codes. The phone only talks to the PC. Wi-Fi pairing by QR code is there once it's set up.
- Pages for what I actually use: Home, AI quotas (Claude, Codex), System, Processes, Shortcuts, Discord, VALORANT, Music and Sessions (Claude Code, Codex, GitHub).
- Removed what I didn't need from the fork, such as translations, packaging, release tooling and the Unix agent. This kept it small enough to maintain alone.
- Written for friends, not developers: a three-step install and an FAQ for each snag (SmartScreen warning, USB debugging, Wi-Fi, updates, uninstall).

**What broke**
- The phone's ADB connection dropped now and then. The agent now restarts ADB on its own after two failed rounds.
- The exe isn't code-signed, so Windows SmartScreen warns on first run. The README explains how to get past it.
- [Harsh: anything else, such as CPU temperature needing the PawnIO driver and an admin prompt.]

**What's next**
[Harsh: for example, signing the exe, more pages, or a Wi-Fi-only setup.]

**Spec**
Status: Shipped (v1.0.2) · Type: Tool · Year: 2026 · Built with: C# · .NET · Kotlin · ADB · Code: Repository ↗

**Credit (for `PORTFOLIO.md`, not the page):** Deskmate is based on PhoneBox by Ersin Koç, MIT.

---

## 03 CodeDeck

- **Slug:** `codedeck`
- **Card:** PROTOTYPE · Dev tool · 2026
- **Summary:** A touch-first tablet companion for VS Code: see your code live, build Python structures from forms, and run programs from the tablet.
- **Tags:** TypeScript · VS Code · Android · Python
- **Code:** https://github.com/harshbachun/codedeck-vscode

**Problem**
Learning Python on a laptop means a lot of typing the same structures (functions, ifs, loops) and switching windows to run things. I have a Galaxy Tab A9+ sitting next to the laptop that could hold the controls instead.

**Role**
Solo project: idea, VS Code extension, Android app and pairing. Built with AI coding tools, mainly Claude Code, as a pair: I set the direction, made the design calls and tested on real devices, and the AI wrote much of the code. [Harsh: confirm.]

**Key decisions**
- A companion, not a replacement. VS Code on the computer still does the editing, file handling and running. The tablet is a second interface onto the same session.
- Forms for code structure. Functions, conditionals and loops are built from simple forms. These are based on the topics in my ICDT1201Y introductory programming module.
- Touch controls for the fiddly parts: cursor movement, indentation, insert, undo and redo.
- Two ways in: the Android app, or the same dashboard in a browser.

**What broke**
- Connections run over plain HTTP, so traffic isn't encrypted. Until that's fixed, the README says to use it only on a trusted home network, never on public or university Wi-Fi.
- [Harsh: what made you redesign pairing in v0.1.1? Something about connecting or reconnecting?]

**What's next**
Multiple files (switching between open files came in v0.1.2), debugging, offline use and HTTPS.

**Spec**
Status: Prototype (v0.1.2) · Type: Dev tool · Year: 2026 · Built with: TypeScript · Kotlin · Python · Code: Repository ↗

---

## 04 Car Interfaces

- **Slug:** `car-interfaces`
- **Card:** IN PROGRESS · Automotive · 2026
- **Summary:** Custom launchers and dashboards built for two specific cars: a 2012 Nissan March and a 2016 Toyota Corolla Fielder.
- **Tags:** Kotlin · Android · HTML/CSS/JS
- **Code:** none (private repo). The spec row reads "Code: Private".

**Problem**
Cheap Android head units and tablets come with generic launchers that ignore the car they're in. I wanted home screens built for one car each: its own look, its own tools, and the music controls within thumb reach.

**Role**
Solo project: design, Android apps, dashboards, and testing on real devices. Built with AI coding tools, mainly Claude Code, as a pair: I set the direction, made the design calls and tested on real devices, and the AI wrote much of the code. [Harsh: confirm. Who are the March's instructor and learners: a family driving school, or someone else? One line of context would help.]

**Key decisions**
- One codebase, one car each. The Nissan March's **DriveWell** launcher came first. The Fielder's launcher was made from it as a template, and later improvements were ported back to the March.
- For the March: a **Parking Intercom** (instructor's phone talking to the learner's car screen) and a **Learners module**. The Learners module keeps learner records, lessons and 35 driving skills, and syncs with a Google Sheet.
- For the Fielder: a personal look, with the owner's car images, a sunset wallpaper, underglow and movable emblems. It also has a live spectrum, DJ-mixer-style meters and a 5/10/15-band EQ that only touches the sound while it's actually shaping it.
- A rule for testing: only record what was seen or measured on a device, and label anything simulated.

**What broke**
- The Fielder's head unit wasn't what it claimed. Its About screen said Android 12, but diagnosis showed Android 8.1 with a very old Chrome. The EQ needs Android 9, and the music keys did nothing. Version 0.23.12 adds an Android 8 EQ path.
- The March launcher hasn't run on the car's screen yet, because the screen isn't available to test on. Everything so far has been tested on phones and a tablet.

**What's next**
Finish the Fielder head-unit rollout: diagnose, fix, debloat, final install. Install the latest DriveWell build and test the intercom and Music with real users.

**Spec**
Status: In progress · Type: Automotive · Year: 2026 · Built with: Kotlin · Android · HTML · CSS · JavaScript · Code: Private

---

## Lab (card lines only)

- **AuxLink** · Experiment · Automotive · 2026: Turns an Android phone into a Bluetooth audio receiver for AUX-equipped car stereos. Kotlin. Needs a README before the card links to the repo.
- **BPM Finder** · Shipped · Web · 2026: Tap along to a track to find its BPM, with a built-in metronome. HTML, CSS and JavaScript. Needs a README before the card links to the repo. [Harsh: was this your first complete web app, as the demo said?]

## Questions for you
(Decided 2026-12-15: Role lines say plainly that the projects were built with AI coding tools.)
1. **"What broke" for Mizu.** This is the biggest gap, and it's the most-read part of a project page.
2. **Car Interfaces.** Can the page show screenshots of the March and Fielder home screens? They're in the private repo's `Attachments/`.
