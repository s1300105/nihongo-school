# Local demo

A complete local copy of the app with fake data, for trying screens. Nothing here talks to production:
the gateway stands in for Supabase, and every key is a demo key signed with a demo secret.

| File | What it is |
|---|---|
| `setup.sh` | Builds the demo database (every migration, then `data.sql` and `game.sql`) at `.tmp/demo-pg`, port 54330, and writes `web.env` |
| `load-syllabus.sh` | Loads N5 and N4 as they are in `content/syllabus` now (`data.sql` has an older N5 only); takes a few minutes, and `load-syllabus.sh n4` loads one rank |
| `gateway.sh`, `gateway/` | The stand-in for Supabase (REST, auth, storage) on port 54321 |
| `data.sql` | The demo rows: accounts (Emma, Leo, Ken, Sofia, Mia, Noah … students; Aoi Tanaka an admin), the N5 syllabus, some lessons played |
| `game.sql` | The game history (XP over the past days, this week's league, achievements), made fresh relative to today by `setup.sh` |
| `dump.sh` | Saves the demo database back to `data.sql` after you change the demo data |
| `keys.mjs` | The demo token signer |

Needs PostgreSQL 16 server binaries and pgTAP (as for `scripts/db-test.sh`), Node, and Playwright importable
from `tools/demo` (`npm i --no-save playwright` there, or a link to an installed copy at `tools/demo/node_modules`)
for screenshot scripts.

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
hangs. Open http://localhost:3000 and pick an account; the pill in the corner switches accounts. Aoi Tanaka
is the admin: the 管理 item in the menu opens the admin pages.
