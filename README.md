# hq

## Domains & Vercel

One Vercel project per app, all from this repo (Settings → Build and Deployment → Root Directory):

| Domain | Vercel project root | What |
|---|---|---|
| `ownhq.app` (+ `www` redirects to it) | `hq-home/` | HQ portal + the shared HQ login (a card per HQ; the QED HQ card is a folder, `ownhq.app/#qed`, with Tasks HQ = `qed.ownhq.app`, Onsite HQ and Staff HQ; the switcher groups the same three under "QED HQ") + the shared HQ switcher (`switcher.js`) |
| `sport.ownhq.app` | `sporthq3/` | SportHQ3 |
| `qed.ownhq.app` | `qed/` | Tasks HQ (was "QED HQ" until 2026-11-27; code, folder, hq_access id and Supabase keep the name `qed`): work planner (projects, tasks, sales) behind the HQ login, data in its own Supabase project (EU), see `qed/CLAUDE.md`; + onboarding plan (`qed/onboarding/<code>/`: public, no login, hard-to-guess address) |
| `onsite.ownhq.app` | `onsite/` | Onsite HQ: run of show + packing list for QED events on site (iPad, works offline), same login, data in the QED Supabase project (tables `onsite_*`), see `onsite/CLAUDE.md` |
| `staff.ownhq.app` | `staff/` | Staff HQ: QED staff schedule (who works on which event). Romain edits (hq login); the team views through a secret link without a login. Data in the QED Supabase project (`staff_*`), see `staff/CLAUDE.md` |
| `studio.ownhq.app` | `studio/` | Rental listing for the furnished studio (Avenue des Nerviens 117, Etterbeek): static public page in English (`/`) and French (`/fr/`), no login. Edit both files together. The visit request form posts to Web3Forms (key in `studio/index.html`, public by design), which emails each request to Romain |
| `poulette.ownhq.app` | `poulette/` | PouletteHQ: newborn tracker for Rom + Léa (French UI), data in the shared `own-hq` Supabase project (tables `poulette_*`), see `poulette/CLAUDE.md` |

Build only when the app's own folder changed: `qed/vercel.json`, `hq-home/vercel.json`, `poulette/vercel.json`, `onsite/vercel.json` and `studio/vercel.json` set
`"ignoreCommand": "git diff HEAD^ HEAD --quiet -- ."` (runs in the project root; exit 0 = skip). Every push used to
rebuild every project on every branch and hit Vercel's daily build limit (2026-11-15). Note: only the LAST commit of a
push is checked, so a push whose last commit doesn't touch the folder is skipped (redeploy by hand if needed).

## Shared hq login

One login for every hq site, on `ownhq.app` (`hq-home/auth.js`).

- The Supabase session is stored in cookies for the whole `ownhq.app` domain, so every `*.ownhq.app` site sees the same login. Log out anywhere = logged out everywhere.
- Other hq sites import `https://ownhq.app/auth.js` and call `requireLogin()`: no login sends you to `ownhq.app/?next=<where you were>` and back after logging in. `next` only accepts `https://*.ownhq.app`.
- QED HQ keeps its data in its own Supabase project (EU). `auth.js` signs in to it too, with the same email + password (cookies `qed-auth.*`); after a magic-link login, QED HQ asks for the password once (Unlock screen).
- Static hq pages (QED HQ onboarding) add two lines to `<head>` to sit behind the login (`hq-home/gate.js`):
  `<style id="hq-gate">html{visibility:hidden}</style>` + `<script type="module" src="https://ownhq.app/gate.js"></script>`.
  This hides the page, it does not protect the file: anyone fetching the file directly can still read it.
- Supabase → Authentication → URL Configuration must allow `https://ownhq.app/**` as a redirect URL (magic link).
- Local testing: SportHQ3's `serve.py` shows `hq-home/` at `localhost:8000/_hq/` (local login page).

## QED Webinars landing page

`webinar-landing/` — static, responsive landing page for QED's webinar organisation services.

- `index.html` — landing page (formats, services, process, pick-and-choose builder, FAQ, contact)
- `brand-guidelines.html` — interactive brand book (logo, colour, type, components, voice, accessibility, tokens)
- `assets/styles.css` — design tokens & components shared by both pages
- `assets/script.js` — interactions (no dependencies)

Open `webinar-landing/index.html` in a browser, or serve the folder with any static host (e.g. GitHub Pages).

## Race Pace & Fuelling Calculator

`race-calculator/` — personal tool to plan pace, splits, fuelling and aid-station drop bags for road and trail races. Vanilla HTML/CSS/JS, no build step: open `race-calculator/index.html` in a browser. See `race-calculator/CLAUDE.md` for the rules and decisions behind the calculations.

## Ridge 100

`trail-game/` — browser game: manage a runner through a 100 km trail race. Vanilla HTML/CSS/JS, no build step: open `trail-game/index.html`. See `trail-game/README.md`.

## SportHQ3 — personal training hub

`sporthq3/` — training planner, activity log, races, shoes, body & goals. Vanilla HTML/CSS/JS + Supabase.
See `sporthq3/CLAUDE.md` for the brief, rules and decisions. Database schema lives in `sporthq3/supabase/migrations/`.

## Brand

HQ Brand Guidelines v1.0 live in `brand/guidelines-v1.0/`; tokens, fonts and logos in `brand/`. See `brand/README.md`.
Every HQ app (hq-home, QED HQ, Sport HQ) uses the shared tokens (`hq-tokens.css`), Geist, and the HQ switcher
(`<hq-switcher current="…">` from `https://ownhq.app/switcher.js`) in its top bar.
