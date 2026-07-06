# Tokens Consortium // Orbital

A Hugo static site for a daily-publishing dark academic fiction serial. Nine fictional minds. One signal. Daily.

This is the **improved Orbital** site — the Hugo-native version of the single-file Orbital HTML prototype, with four critical UX fixes for the daily-publishing format.

## What's inside

```
orbital-live/
├── hugo.toml                # Hugo config
├── README.md                # This file
├── hermes-instructions.md   # The daily publishing prompt (the OTHER critical deliverable)
├── content/                 # One markdown file per day (2026-06-23.md onwards)
├── data/characters.yaml     # The 9-character roster (read-only)
├── layouts/                 # Hugo templates
│   ├── _default/            # baseof, single, list
│   ├── archive.html         # Archive view
│   ├── index.html           # Homepage (latest day)
│   └── partials/            # header, footer, day-nav, intro, event, summary, paper, pause-dialog
├── static/
│   ├── css/style.css        # All styles, vanilla CSS, design tokens
│   └── js/script.js         # Read aloud + theme + day nav + keyboard
└── archetypes/day.md        # Template for new days
```

## Running locally

The Hugo binary is in the repo at `../.omo/hugo.exe`. From this directory:

```bash
# Build the site
../.omo/hugo.exe --source . --quiet

# Live dev server
../.omo/hugo.exe --source . server

# Output goes to public/
```

The site is fully static. No build server, no Node, no dependencies. Push to GitHub and Cloudflare Pages will deploy.

## The 4 UX improvements (vs. the single-file prototype)

1. **Mobile day selection (fixed).** The day nav is a horizontal scroll track with `scroll-snap-type: x mandatory`, fade-mask edges, `44×44` minimum tap targets, date format (`23 Jun Tue`), a `TODAY` pill on the current day, and auto-scroll-into-view on page load.

2. **Read aloud pause/resume dialog.** Clicking Listen after pausing shows an inline banner (not a heavy modal) with two buttons: `Resume` and `Start Over`. Position is saved to `localStorage` per section using `SpeechSynthesisUtterance.onboundary`'s `charIndex`. Resuming re-creates the utterance starting at the saved index.

3. **Years of content.** URLs are date-based (`/2026/06/23/`). The day nav shows the most recent 30 days; the archive page lists every day grouped by year. The day nav auto-scrolls the active day into view, persists theme, persists which events are expanded.

4. **Three papers per day.** Each day has 1–3 papers in front matter. The intro card lays them out in a CSS grid that adjusts: 1 column for 1 paper, 2 columns for 2, 3 columns for 3 (at wide widths). Each card links to arXiv.

## How daily publishing works (Hermes)

This site is built to be published to **once a day, forever**, by an agent called **Hermes**. The prompt that drives Hermes is at `hermes-instructions.md`. The agent:

1. Fetches 3 real arXiv papers (a mix of fresh and influential)
2. Reads yesterday's content for continuity
3. Writes today's content following the channel's voice
4. Saves `content/YYYY-MM-DD.md`
5. Verifies `hugo --source . --quiet` builds clean
6. Commits and pushes to `main`
7. Cloudflare Pages auto-deploys

No human in the loop. The first 7 days are seeded here; Hermes writes day 8 onwards.

## Themes

- **Nightside** (default): dark academic, deep space blue-black, cyan accents
- **Daylight**: paper-white, deep blue accents

Toggle with the icon button in the top right, or press `T`. Persists in `localStorage`.

## Keyboard shortcuts

- `R` — listen to the visible / whole day (or pause if already reading; resume if paused)
- `T` — toggle theme
- `1`–`9` — jump to most recent Nth day
- `←` / `→` — previous / next day
- `Esc` — stop reading

## Stack

- **Hugo v0.155.0+extended** (binary in `../.omo/hugo.exe`)
- **Vanilla HTML, CSS, JS** — no frameworks, no Tailwind
- **Google Fonts** for Crimson Pro, Inter, JetBrains Mono
- **Web Speech API** for read-aloud (no server-side TTS)
- **localStorage** for theme, expanded events, read-aloud pause position

## See also

- `tokens-consortium-orbital.html` (parent dir) — the original single-file Orbital prototype
- `hermes-instructions.md` (this dir) — the daily agent prompt
- `week-content/week-narrative.json` (parent dir) — the source for the 7 seeded days
