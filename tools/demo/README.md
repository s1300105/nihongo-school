# Local demo and design canvas

A complete local copy of the app with fake data, for trying screens and for capturing them onto the
design canvas. Nothing here talks to production: the gateway stands in for Supabase and the Claude API,
and every key is a demo key signed with a demo secret.

| File | What it is |
|---|---|
| `setup.sh` | Builds the demo database (every migration, then `data.sql`) at `.tmp/demo-pg`, port 54330, and writes `web.env` |
| `gateway.sh`, `gateway/` | The stand-in for Supabase (REST, auth, storage) and the Claude API, on port 54321 |
| `data.sql` | The demo rows: accounts (Emma, Leo, Ken, Sofia, Mia … students; Aoi an admin), sets, units, review cards |
| `game.sql` | The game history (XP over the past days, lesson parts, this week's league, achievements), made fresh relative to today by `setup.sh` |
| `dump.sh` | Saves the demo database back to `data.sql` after you change the demo data |
| `storage/` | Demo files (recording transcripts, a set PDF and audio) |
| `users.json`, `keys.mjs` | Demo account ids and the demo token signer |
| `capture.mjs`, `canvas/` | Capture the screens and build the design canvas boards |
| `reset-mia.sql` | Puts Mia back before her rank test (run after a capture) |
| `t-devsw.mjs` | Checks the account switcher (screenshots in `.tmp/devsw`) |

Needs PostgreSQL 16 server binaries and pgTAP (as for `scripts/db-test.sh`), Node, and Playwright importable
from `tools/demo` (`npm i --no-save playwright` there, or a link to an installed copy at `tools/demo/node_modules`).

## Run it

```bash
tools/demo/setup.sh
```

```bash
tools/demo/gateway.sh
```

```bash
cd apps/web && set -a && . ../../tools/demo/web.env && set +a && npm run build && DEV_SWITCH=1 npx next start -p 3000
```

Build with `web.env` loaded: the `NEXT_PUBLIC_` values are fixed at build time, and without them sign-in
hangs. Open http://localhost:3000 and pick an account; the pill in the corner switches between the
student and admin pages.

## Capture the canvas

Start the web app without `DEV_SWITCH` (the capture includes the sign-in screens), then:

```bash
cd tools/demo && node capture.mjs
```

```bash
runuser -u postgres -- psql -h "$PWD/../../.tmp/demo-pg" -p 54330 -d postgres < reset-mia.sql
```

```bash
cd .tmp/canvas && python3 ../../tools/demo/canvas/css.py && python3 ../../tools/demo/canvas/build.py
```

`ONLY=home,teach node capture.mjs` captures only those screens. The boards land in
`.tmp/canvas/root/project`; publish them to the canvas artifact from there.
