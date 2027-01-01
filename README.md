# AI Meeting Notes Summarizer

![CI](https://github.com/Taje-P-A-Thomas/meeting-notes/actions/workflows/ci.yml/badge.svg)

Turns a meeting into notes people actually use: a short summary, the decisions, action items with owners, due dates and priority, open questions, risks and the next meeting. Paste a transcript, upload a Zoom, Teams or Google Meet export (.vtt, .srt or .txt), or dictate in the browser. Then tick off actions, export Markdown, draft the follow-up email, or ask questions about what was said.

Part of Tajé Thomas's AI portfolio. Designed and Developed by Tajé Pierre André Thomas. Powered by Claude.

**Live demo:** https://taje-meeting-notes.vercel.app  
**Portfolio pillar:** AI & Software Systems  
**More of my work:** [all projects](https://github.com/Taje-P-A-Thomas?tab=repositories)

## Screenshots

![A summarised meeting with its people and the short summary](docs/screenshots/home.jpg)
_A summarised meeting with its people and the short summary._

![Action items with owners, deadlines and priority, plus the decisions](docs/screenshots/actions.jpg)
_Action items with owners, deadlines and priority, plus the decisions._

![The account panel for the shared demo account](docs/screenshots/account.jpg)
_The account panel for the shared demo account._

## How it works

- Caption files (.vtt and .srt) are cleaned up on the server: timestamps go, speaker names stay, and lines by the same speaker are merged.
- One Claude call with structured output returns the notes. The prompt keeps decisions separate from suggestions, never invents owners or dates, and keeps conditions attached ("a third van if it costs under $40,000").
- Action items can be ticked off; the list keeps count of what's still open.
- "Draft email" writes a plain-text follow-up from the notes. "Ask" answers questions from the transcript only and says when something wasn't discussed.
- Two fictional samples: a florist's Valentine's planning meeting and a client kickoff exported from Teams as .vtt.
- Transcripts up to 60,000 characters (about an hour of talk).
- No duplicates: the same transcript again returns the saved notes (no second AI call), double clicks share one call, and a live run of a sample replaces the built-in copy. Visitors' meetings clear at midnight; the samples stay.

## About audio

The Claude API reads text, PDFs and images, not audio files. This demo covers audio two ways: dictation in the browser (Web Speech API, Chrome and Edge), and caption files that Zoom, Teams and Meet already produce. To accept recordings directly, add a speech-to-text step before `/api/summarize` (for example a transcription API that returns speaker labels) and pass its text in.

## Demo mode and shared interface

- **Works without a key.** `GET /api/ai-status` tells the page whether `ANTHROPIC_API_KEY` is set. Without it, the header shows "Demo mode", a short note explains that the AI steps are paused, and any AI button opens a friendly explanation instead of a bare error.
- **All 11 apps menu** in the header links every live demo in the portfolio.
- **Look and feel:** a slow-moving light in the hero, cards that fade in and light up under the pointer, phone-safe layouts, and a footer linking the other apps. The shared files are `public/ui.js` and the stylesheets `public/base.css`, `controls.css`, `visuals.css`, `status.css` and `footer-and-access.css`, loaded in that order.

## Quality pass (December 22, 2026)

Every page scores 99 to 100 in Google Lighthouse for performance, accessibility, best practices and SEO on phone and desktop. The font is self-hosted, each page has a description, share preview and its own icon, the app menu works by keyboard with a "Skip to the app" link, unknown addresses get a friendly 404 page, and `vercel.json` adds security headers.

## Accounts

The **Sign in** button in the header opens a small dialog: sign in, create an account with an email and password, or **Try the demo account** in one tap.

- **Signed out** works as before: the shared demo data, cleared at midnight Jamaica time.
- **With your own account** the app saves their meetings, action items and follow-ups (with their own copy of the two samples) to your account, with no daily reset. Only you can see or change it. You can delete the account and everything in it from the account panel.
- **The demo account** is shared by every visitor who taps it and uses the live demo data. It can look at owner views but not change them.
- AI limits don't change when you sign in: the same per-visitor rate limits and sample mode apply to everyone.

Passwords are hashed with scrypt and a salt per user; a session is a random token sent as `Authorization: Bearer …`, of which only a SHA-256 hash is stored (30 days, 1 day for the demo). Sign-in attempts are limited per visitor and per email (10 per 10 minutes) in Postgres. Accounts live in tables `aip_users` and `aip_auth_sessions`; a member's saved work is filed under their own workspace key, so no account can read another's.

| Route | What it does |
|-------|--------------|
| `POST /api/account/signup` | `{ email, password, name? }` → `{ token, account }` |
| `POST /api/account/signin` | `{ email, password }` → `{ token, account }` |
| `POST /api/account/demo` | signs in to the shared demo account |
| `POST /api/account/signout`, `GET /api/account/me` | sign out; who is signed in |
| `DELETE /api/account` | `{ password }` → deletes the account and its saved work |
| `GET /api/account/members` | owner only: how many accounts, and the newest |

Settings: `OWNER_EMAILS` (comma-separated, also read as `ADMIN_EMAILS`) names the owner's sign-in emails; `SIGN_IN_LIMIT_MAX` changes the sign-in limit. Without a database the account routes answer 503 and the app carries on signed out.

## Colours (December 30, 2026)

The main colour moved from rose red (`#be123c`) to a calm cyan (`#0e7490`), so red now only ever means a problem or deleting, and the app reads as clear and focused. Buttons and labels meet WCAG AA contrast.

## Run it locally

```bash
npm install
cp .env.example .env   # then add your ANTHROPIC_API_KEY
export $(grep -v '^#' .env | xargs)
npm start
```

Open http://localhost:3010

## Settings

See `.env.example`. `ANTHROPIC_API_KEY` and `DATABASE_URL` are required.

## API

- `GET /api/meta`, `GET /api/samples/:id`
- `POST /api/summarize` JSON {transcript, title} or multipart (field `file`, plus optional `title`)
- `GET /api/meetings`, `GET /api/meetings/:id`, `GET /api/meetings/:id.md`, `DELETE /api/meetings/:id`
- `PATCH /api/meetings/:id/actions/:index` {done, owner, due}
- `POST /api/meetings/:id/followup` {sender}
- `POST /api/meetings/:id/ask` {question}
- `GET /health`

## Deploy

Import this repository into Vercel as a new project and leave **Root Directory** empty. Add `ANTHROPIC_API_KEY` (your Claude key) and `DATABASE_URL` (a Neon pooled connection string), then deploy. The app creates its own tables on the first visit. Optional: `CLAUDE_MODEL`, `RATE_LIMIT_MAX` and `RATE_LIMIT_WINDOW_MIN`.

## Rebuild or extend it with Claude Code

`CLAUDE_CODE_PROMPT.md` has the prompt that describes this app, ready to paste into Claude Code.

## Built with

| | |
|---|---|
| **Languages** | JavaScript, HTML, CSS, SQL |
| **Tools** | Node.js 24, Express 5, Anthropic SDK (Claude API), Neon Postgres (pg), Vercel Functions, Multer uploads, VTT and SRT parsing, Web Speech API dictation, Claude structured outputs |
| **Architecture** | Paste, upload (Multer: .txt, .vtt, .srt) or dictate (Web Speech API) → transcript cleaned → Express 5 API on Vercel Functions → Claude returns decisions, actions and owners as JSON → follow-up email draft → Neon Postgres |

## Checks

- `npm run lint`, `npm run typecheck` and `npm run format:check`: ESLint, the JSDoc type check (TypeScript) and Prettier
- `npm test`: unit tests, plus the end-to-end smoke test when `TEST_DATABASE_URL` points at an empty Postgres database (CI runs it on Postgres 16)

## Licence

All rights reserved. Copyright (c) 2026 Tajé Pierre André Thomas. The code is published so people can read it; copying, modifying, distributing or using it needs his written permission. See [LICENSE](LICENSE).
