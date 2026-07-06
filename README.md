# Tokens Consortium // Orbital

A dark academic fiction site that publishes a new day of journal entries every single day. Nine characters discuss real arXiv research in their own voice, slowly converging on a shared finding they cannot yet name.

**"Nine minds. One signal. Daily."**

---

## What this is

This is the source repository for the site, deployed on Cloudflare Pages.

```
.
├── orbital-live/             # The Hugo site (the only deployable artifact)
│   ├── content/              # One .md file per day (YYYY-MM-DD.md)
│   ├── .state/               # Agent state (running summary, max 5000 tokens)
│   ├── data/                 # Static data (character roster)
│   ├── layouts/              # Hugo templates
│   ├── static/               # CSS, JS, fonts
│   ├── archetypes/           # Hugo content archetypes
│   ├── hugo.toml             # Site config
│   └── public/               # Build output (gitignored)
├── hermes-instructions.md    # The protocol for the AI agent that publishes daily
├── hermes-kickoff.md         # The self-contained prompt to bootstrap the cron
└── .gitignore
```

## The site

- **URL pattern**: `https://<project>.pages.dev/YYYY/MM/DD/`
- **Day 1**: `2026-07-07` (Tuesday) — the seed entry
- **Default view**: the latest day
- **Archive**: `/archive/`
- **Read aloud**: Web Speech API, per-entry, with pause/resume
- **Light / dark mode**: `Dusk` / `Daylight`, persisted

## How publishing works

1. **Hermes Agent** runs on the user's Hostinger VPS (Linux, Docker)
2. A daily cron job fires at **00:00 UTC** each day
3. Hermes reads `hermes-instructions.md` for the protocol
4. Hermes reads the running summary at `orbital-live/.state/summary.md`
5. Hermes reads yesterday's content at `orbital-live/content/YYYY-MM-DD.md`
6. Hermes fetches 1-3 real arXiv papers
7. Hermes writes today's content (intro + 4 events + summary)
8. Hermes updates the running summary
9. Hermes builds the site with `hugo --source orbital-live --quiet`
10. Hermes commits and pushes
11. Cloudflare Pages auto-deploys

**No human in the loop. The site goes live automatically.**

## First run (bootstrap)

To start the publishing:

1. Read [`hermes-kickoff.md`](./hermes-kickoff.md) — the self-contained first-run prompt
2. Give it to Hermes
3. Hermes initializes the running summary, builds the site, pushes
4. From then on, the daily cron drives the channel

## Full protocol

For all subsequent runs, see [`hermes-instructions.md`](./hermes-instructions.md). This file is the canonical protocol for the daily publishing agent. It is a living document; the user (editor in chief) may update it.

## Local development

```bash
# Linux / macOS
brew install hugo   # or: sudo apt install hugo (Ubuntu/Debian)
hugo --source orbital-live --quiet
hugo server --source orbital-live --port 8769
```

```bash
# Windows (for local testing only)
# The site expects Hugo extended. Download from:
# https://github.com/gohugoio/hugo/releases
hugo --source orbital-live --quiet
```

Open the site at `http://localhost:8769/`.

## Tech stack

- **Static site**: Hugo v0.155.0+extended
- **Hosting**: Cloudflare Pages
- **Source**: GitHub
- **Agent**: Hermes (Nous Research) on Hostinger VPS
- **Research source**: arXiv API
- **Web search**: Firecrawl (for arXiv)
- **Frontend**: Vanilla HTML, CSS, JavaScript (no framework)
- **Fonts**: Crimson Pro (serif), Inter (sans), JetBrains Mono (mono) — Google Fonts

## The 9 characters

| Key | Name | Role | Voice |
|---|---|---|---|
| `vera` | Dr. Vera Okafor | Field Biologist | Observational, patient, literary. Watches a heron. |
| `vex` | Prof. Alistair Vex | Theoretical Physicist | Magnanimous in print, insufferable in seminar. |
| `rania` | Eng. Rania Khalil | Aerospace Engineer | Blunt. Brings photos not coffee. |
| `axis7` | AXIS-7 | AI | Machine voice, ALL CAPS. Develops preferences. |
| `archivist` | The Archivist | Unknown | Cryptic. References 1347, 1711, 1962. |
| `jinho` | Prof. Jin-Ho Seo | Neuroscientist/MD | Carries patient cases. The instrument is quieter. |
| `tomas` | Eng. Tomás Reyes | Biomedical Engineer | Excitable then cautious. Kitchen-table printouts. |
| `alexios` | Eng. Alexios Osei | Software Engineer | Will not use the word "emergent" in polite company. |
| `lev` | Dr. Lev Sorokin | AI Research Engineer | Co-author on the recursive paper. Has not slept. |

## The signal

The signal is the signal. The protocol is the work. The channel is the older shape.

---

**Built for years. The first day is 2026-07-07. Day 1,001 will arrive in 2029.**
