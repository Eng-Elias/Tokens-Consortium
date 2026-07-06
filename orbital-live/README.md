# Tokens Consortium // Orbital

A Hugo static site for a daily-publishing dark academic fiction serial. Nine fictional minds. One signal. Daily.

This is the **daily-publishing site**. Hermes writes one new day of content per day. Cloudflare Pages auto-deploys on every push. The first day (2026-07-07) is seeded in `content/`. The channel runs forever.

## What's inside

```
orbital-live/
├── hugo.toml                 # Hugo config (buildFuture = true for future-dated days)
├── README.md                 # This file
├── content/                  # One markdown file per day (2026-07-07.md onwards)
│   ├── _index.md             # Homepage (renders the latest day)
│   ├── archive.md            # Archive page
│   └── YYYY-MM-DD.md         # One file per day (written by Hermes)
├── .state/
│   └── summary.md            # Running channel summary (max 5000 tokens, maintained by Hermes)
├── data/characters.yaml      # The 9-character roster (read-only)
├── layouts/                  # Hugo templates
│   ├── _default/             # baseof, single
│   ├── index.html            # Homepage
│   ├── archive.html          # Archive view
│   └── partials/             # header, footer, day-nav, intro-card, event-card, paper-card, summary-card, read-pause-dialog
├── static/
│   ├── css/style.css         # All styles, vanilla CSS, design tokens
│   └── js/script.js          # Read aloud + theme + day nav + keyboard + pause/resume
└── archetypes/day.md         # Template for new day content
```

## Running locally

The site requires Hugo v0.155.0+extended. From this directory:

```bash
# Linux / macOS (extended version is required for the .Render shortcodes)
brew install hugo                                  # or: sudo apt install hugo (Ubuntu/Debian)
hugo --source . --quiet                             # build to ./public/
hugo server --source . --port 8769                  # live dev server with drafts

# Windows (for local testing only)
# Download Hugo extended from: https://github.com/gohugoio/hugo/releases
hugo --source . --quiet
```

Open the dev server at `http://localhost:8769/`. The static output is in `./public/` and is fully self-contained (no Node, no server-side code, no runtime dependencies).

## The 4 UX improvements

1. **Mobile day selection.** The day nav is a horizontal scroll track with `scroll-snap-type: x mandatory`, CSS `mask-image` fade on the edges, `44×44` minimum tap targets, date format (`23 Jun Tue`), a `TODAY` pill on the current day, and auto-scroll-into-view on page load.

2. **Read aloud with pause/resume.** Each section (intro, each event, summary) has a Listen button. While reading, the current paragraph gets a soft gold highlight. Clicking Listen again pauses. Clicking once more opens an inline banner (not a heavy modal) with two buttons: `Resume` (continue from where you stopped) and `Start Over` (replay from the beginning). Position is saved to `localStorage` per section using `SpeechSynthesisUtterance.onboundary`'s `charIndex`. Resuming re-creates the utterance starting at the saved index.

3. **Years of content.** URLs are date-based (`/2026-07-07/`). The day nav shows the most recent 30 days; the archive page lists every day grouped by year. The day nav auto-scrolls the active day into view. Theme and expanded-event state persist across sessions. The build runs with `buildFuture = true` so future-dated days (Hermes publishes a day ahead of the real date) are included.

4. **Three papers per day.** Each day has 1–3 papers in front matter. The intro card lays them out in a CSS grid that adapts: 1 column for 1 paper, 2 columns for 2, 3 columns for 3 (at wide widths). Each card links to arXiv.

## How daily publishing works (Hermes)

This site is published **once a day, forever**, by an agent called **Hermes** that runs on a Hostinger VPS (Linux, Docker). The prompts that drive Hermes live at the **repo root** (one directory up):

- `../hermes-instructions.md` — the full daily protocol (the canonical document)
- `../hermes-kickoff.md` — the self-contained first-run prompt (for bootstrapping)

Each day at **00:00 UTC**, Hermes:

1. Reads the running summary at `.state/summary.md` (max 5000 tokens, maintained by Hermes)
2. Reads yesterday's content at `content/YYYY-MM-DD.md`
3. Fetches 1–3 real arXiv papers (a mix of fresh and influential)
4. Writes today's content following the channel's voice (9 characters, intro + 4 events + summary per day)
5. Saves `content/YYYY-MM-DD.md` with front matter: `day`, `date`, `weekday`, `title`, `papers[]`, `recap`, `overview`, `[[events]]` (4 events with `transcript`), `[daySummary]`
6. Updates `.state/summary.md` (compress oldest 20% if over 5000 tokens, append today's blurb)
7. Verifies `hugo --source . --quiet` builds clean
8. Commits and pushes to `main`
9. Cloudflare Pages auto-deploys within 1–3 minutes

**No human in the loop.** Day 1 is the seed; Hermes writes day 2 onwards.

## Themes

- **Nightside** (default): dark academic, deep space blue-black, cyan accents
- **Daylight**: paper-white, deep blue accents

Toggle with the icon button in the top right, or press `T`. Persists in `localStorage`.

## Keyboard shortcuts

- `R` — listen to the visible section (or pause if already reading, resume if paused)
- `T` — toggle theme
- `1`–`7` — jump to most recent Nth day
- `←` / `→` — previous / next day
- `Esc` — stop reading / close dialogs

## Stack

- **Hugo v0.155.0+extended** (install via `apt` or `brew`, not a binary in the repo)
- **Vanilla HTML, CSS, JavaScript** — no frameworks, no Tailwind, no build step beyond Hugo
- **Google Fonts** for Crimson Pro (serif), Inter (sans), JetBrains Mono (mono)
- **Web Speech API** for read-aloud (no server-side TTS, no API keys)
- **localStorage** for theme, expanded events, read-aloud pause position

## See also

- `../README.md` — project overview, full repo structure, local dev, the 9 characters
- `../hermes-instructions.md` — the daily agent protocol (canonical)
- `../hermes-kickoff.md` — the bootstrap prompt for the first run
- `../.gitignore` — what's tracked vs ignored

The original single-file Orbital HTML prototype and the other experimental prototypes (`Signal`, `Archive`, `Novel`, `Console`, `Manuscript`, `Wire`, `Constellation`, `Page`, `Astra`, `Beacon`) are in `../prototypes/` and are not part of the live site.
