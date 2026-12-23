<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-on-dark.svg">
    <img src="docs/brand/logo.svg" width="280" alt="Visa Planner">
  </picture>
</p>

# Visa Planner

A visa and relocation planner for non-EU developers moving to Europe. Open a job ad on LinkedIn or
StepStone and a browser badge tells you whether the job qualifies for an EU Blue Card or a German
work permit, what you would take home each month after tax, and what rent costs in that city.
Every rule and threshold links to the official source it comes from. Save a job and you get a
notification when a rule change alters its result.

**Status:** V1 done for Germany ([extension 0.3.1](https://github.com/RamySouilem/visa-planner/releases/tag/extension-v0.3.1)). Runs locally.

![Visa Planner demo: badge, detail panel and typed salary](docs/screenshots/extension-demo.gif)

*The badge on two sample job pages, with answers from a local API run: an ad with a salary and its
panel, then an ad without a salary where you type one in. More [screenshots](#screenshots) below.
The demo predates the brand identity; the logo, colours and type are described in
[docs/brand.md](docs/brand.md).*

## Architecture

```mermaid
flowchart LR
    ext["Browser extension (Chrome, Firefox)<br/>React + TypeScript, Manifest V3"]
    src["Official German sources<br/>Federal Gazette, gesetze-im-internet.de,<br/>BMF, Destatis"]
    gha["GitHub Actions<br/>CI on every pull request"]

    subgraph local["Your machine (docker compose)"]
        api["NestJS API<br/>localhost:3000"]
        db[("PostgreSQL<br/>thresholds with sources<br/>and valid-from dates,<br/>saved jobs and alerts")]
        redis[("Redis<br/>BullMQ queue")]
        qworker["Queue worker (NestJS)<br/>hourly rules check,<br/>recheck saved jobs"]
        worker["Python watcher<br/>daily: fetch, snapshot, diff"]
    end

    ext -- HTTP JSON --> api
    ext -. "polls alerts every 30 min" .-> api
    api --> db
    api -- "profile changed: add rechecks" --> redis
    redis --> qworker
    qworker -- "rules changed: add rechecks" --> redis
    qworker --> db
    worker -- fetch --> src
    worker --> db
```

- **The API owns all logic and data.** The extension is a thin client.
- **Numbers are data, rules are code.** Every threshold is a database row with its source URL, legal
  basis and valid-from date; the rules engine is a tested TypeScript module that reads them.
- **It runs locally and costs nothing.** The database, the API and the watcher all run in docker
  compose; for development the API also runs with Node and hot reload. Nothing is hosted: there is
  no cloud deployment.
- **Saved jobs are rechecked through a queue.** A separate worker process
  (`src/worker.ts`, same code base as the API) runs an hourly rules check on BullMQ's job
  scheduler. It fingerprints every sourced value in force today; a new row, or a stored row coming
  into force (such as the 2027 thresholds on 1 January), changes the fingerprint, and each saved
  job checked under another fingerprint gets one recheck job. A recheck that changes the result
  raises an alert. Job ids carry the fingerprint, so nothing is queued twice and a worker that was
  stopped catches up when it starts.
- **The watcher never changes a number by itself.** `docker compose --profile watcher up -d` starts
  it; once a day it checks every official page and logs an alert when one changed. A person reviews
  the change and adds the new row. See [workers/README.md](workers/README.md).

## Repository layout

| Path | What | Stack |
| --- | --- | --- |
| `apps/extension` | Browser extension: badge on job pages, popup | React, TypeScript, Vite, Manifest V3 |
| `apps/api` | REST API: eligibility, net pay, sources, saved jobs; queue worker | NestJS, Prisma, PostgreSQL, BullMQ on Redis, Vitest |
| `workers` | Source watcher and future parsers | Python 3.13, uv, ruff, pytest |
| `docs` | Data sources and design notes | Markdown |

## Getting started

Requirements: Node.js 22, pnpm 10 (`corepack enable`), Python 3.13 with [uv](https://docs.astral.sh/uv/),
and Docker.

```bash
cp .env.example .env
docker compose up -d          # PostgreSQL and Redis
pnpm install                  # also generates the Prisma client
pnpm --filter @visa-planner/api db:deploy   # apply migrations
pnpm --filter @visa-planner/api db:seed     # load the sourced 2026 and 2027 thresholds
pnpm test                     # unit tests (API and extension)
pnpm --filter @visa-planner/api test:e2e    # API tests against the local database
pnpm --filter @visa-planner/api start:dev
pnpm --filter @visa-planner/api start:worker:dev   # in a second terminal: rechecks saved jobs

cd workers && uv sync && uv run pytest
docker compose --profile watcher up -d --build   # the source watcher, daily
```

To run the API in a container instead of `start:dev`, with migrations and the seed applied first:

```bash
docker compose --profile api up -d --build   # API on localhost:3000 and the queue worker
```

Load the extension: download the zip from
[Releases](https://github.com/RamySouilem/visa-planner/releases) and unzip it, or build it with
`pnpm --filter @visa-planner/extension build`. Then open `chrome://extensions`, enable developer
mode and choose **Load unpacked** with the unzipped folder (or `apps/extension/dist`). The badge
needs the API running on `http://localhost:3000`.

#### Firefox

The build also writes `apps/extension/dist-firefox`, the same code with a Firefox manifest
(Firefox 128 or later; it runs the background as an event page, because Firefox doesn't support
background service workers).

1. Build it with `pnpm --filter @visa-planner/extension build`, or unzip the `-firefox` zip from
   [Releases](https://github.com/RamySouilem/visa-planner/releases).
2. In Firefox, open `about:debugging#/runtime/this-firefox` and choose **Load Temporary Add-on…**.
3. Pick `manifest.json` inside `apps\extension\dist-firefox` (or inside the unzipped folder).
4. Settings opens in a new tab. Fill it in and save, then open a job ad on LinkedIn or StepStone.

Firefox removes a temporary add-on when it closes, so repeat steps 2 and 3 after a restart, and
use **Reload** on the same page after a rebuild. Release Firefox only installs signed add-ons for
good; to keep it installed, sign it for free as an unlisted add-on on
[addons.mozilla.org](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/),
or use Firefox Developer Edition with `xpinstall.signatures.required` set to `false` in
`about:config`.

If no badge appears, Firefox may not have granted the site access. Open `about:addons`, choose
Visa Planner, then **Permissions**, and turn on access to `localhost`, `www.linkedin.com` and
`www.stepstone.de`. Settings also warns when this access is missing and offers to allow it.

To publish a release, set the version in `apps/extension/public/manifest.json` and
`apps/extension/package.json`, add a section for it to the
[changelog](apps/extension/CHANGELOG.md), merge, and push a tag `extension-v<version>`; the
[release workflow](.github/workflows/release-extension.yml) tests, builds and attaches the
zip, with that changelog section as the release notes.

### How the extension works

1. On a LinkedIn or StepStone job ad, the content script reads the schema.org `JobPosting`
   JSON-LD (title, city, salary). Without JSON-LD it falls back to page selectors in
   `src/content/sites.ts`, which need updating when the sites change their markup.
2. It guesses an ISCO-08 occupation group from the job title (keyword rules in
   `src/shared/isco.ts`) and uses the lower end of the salary range. When the title is misread,
   you pick the right job category in the panel and the ad is checked again.
3. The background service worker calls `POST /v1/eligibility`, `POST /v1/net-pay` and
   `GET /v1/rent` with your profile from the popup (stored in `chrome.storage.sync`). When an ad
   lists no salary, it calls `GET /v1/rent` and `GET /v1/pay/typical` instead, and the panel offers
   the typical pay for the job's region as a suggestion: Tab in the empty field fills it in, or
   "Use €…" accepts it and checks. Nothing is checked until you accept or type a salary.
   Answers are cached in the service worker for 10 minutes, so reopening an ad doesn't call the API
   again. On LinkedIn, which swaps job ads without a page load, the badge updates within 1.5 s.
4. The badge shows the most favourable route and the monthly net pay. Clicking it opens a panel
   with that route's reasons, net pay and rent, the other routes, and the official sources. If the
   ad has no salary, you can type one. Settings has a theme picker (System, Light, Dark, Dim and
   High contrast); System, the default, follows the operating system's light or dark mode.

5. **Saved jobs.** In the panel, Save job stores the ad with its salary, occupation and your
   background. The Saved jobs page (linked from the popup) shows every saved job against the
   Blue Card thresholds in force and the next published ones, what changed and each job's check
   history. Every 30 minutes the service worker asks the API for unread alerts, shows the count on
   the toolbar icon and a notification for each new one. Changing your background in Settings
   rechecks your saved jobs with it. The extension identifies your browser to the API with a
   random key kept in `chrome.storage.local`; there is no account.

On first install the extension opens Settings (the same form as the popup) so checks use your own
background, and the panel shows which profile each result is for, with a link back to Settings.
Saving rechecks the job ad that is open. Settings also shows whether the API answers. The API
address defaults to `http://localhost:3000`; another address asks for that host's permission when
you save it.

## API

| Endpoint | Returns |
| --- | --- |
| `GET /health` | Liveness check |
| `GET /health/ready` | Readiness check: answers 503 when PostgreSQL is unreachable |
| `GET /v1/sources` | Official sources the app cites |
| `GET /v1/thresholds?country=DE&code=DE_BLUE_CARD_STANDARD&on=2026-06-01` | Thresholds in force on a date, each with amount, legal basis, validity window and source |
| `POST /v1/net-pay` | Annual and monthly net pay for 2026 (tax class I) with every rate, ceiling and legal basis used. For 2027 wages, a labelled estimate on the 2026 tax rules until the 2027 changes are final |
| `GET /v1/rent?location=München, Bayern` | Average rent per m² for the city (national average if unknown) with 1-room and 2-room estimates and the source |
| `GET /v1/pay/typical?location=München&isco08=2512` | Typical annual gross pay for a job ad (median of full-time employees, by occupation group and region), what it covers and the source. The extension offers it when an ad lists no salary |
| `POST`, `GET`, `DELETE /v1/saved-jobs`, `PUT /v1/saved-jobs/profile` | Saved jobs for one browser (`X-Client-Key` header), each with its latest result, check history and official sources under review |
| `GET /v1/alerts`, `POST /v1/alerts/read` | Alerts raised when a rule change altered a saved job's result |
| `POST /v1/eligibility` | Status of each German route (Blue Card, Blue Card for IT without a degree, skilled worker, practical experience) with reasons and the sourced thresholds used, plus how far the salary is from the next threshold that applies |

Every response carries security headers ([helmet](https://helmetjs.github.io/)). `/v1` routes are rate
limited per client IP to `RATE_LIMIT_PER_MINUTE` requests a minute (120 by default) and answer 429
above it; the health routes are not limited.

Example:

```bash
curl -s localhost:3000/v1/eligibility -H 'content-type: application/json' -d '{
  "annualSalaryEur": 48000, "qualification": "degree", "isco08Code": "2512", "age": 31
}'
```

**Using the API from another app:** see [docs/integration.md](docs/integration.md) for every
request and response field, the error cases, the rate limit, the CORS limits for browser apps
and a brief to paste into the other app.

The rules live in `apps/api/src/rules` as pure functions with no I/O. Euro amounts always come from
the database rows in force on the evaluation date; the only numbers in code are the percentages and
year counts written in the law, each next to its citation.

## Data sources

Every number used by the app comes from an official German source and is stored with its
valid-from date. See [docs/data-sources.md](docs/data-sources.md).

## Roadmap (V1, Germany)

- [x] M0 Monorepo skeleton and CI
- [x] M1 Data model, migrations and sourced seed data
- [x] M2 Rules engine: Blue Card, skilled worker, IT specialist route
- [x] M3 Net pay (wage tax class I) and rent per city
- [x] M4 Extension badge on LinkedIn and StepStone
- [x] M5 Python watcher with change alerts
- [x] M6 Run everything locally: the watcher on a daily schedule in docker compose
- [x] M7 Screenshots, demo and extension zip on GitHub Releases
- [x] M8 Saved jobs with change alerts, rechecked through BullMQ on Redis

Later: more countries, a visa-sponsor signal, document checklists and timelines.

## Screenshots

The panel leads with the most favourable route, then net pay, rent, every route checked (with its
reasons and legal basis folded inside) and the official sources. This screenshot predates the
salary charts and the brand identity shown further down:

![Visa Planner badge and panel on a sample job ad](docs/screenshots/extension-badge.png)

Settings, with the same form as the popup: your background, the theme and the API address. Shown
in the Light, Dark, Dim and High contrast themes:

![Settings in the four themes](docs/screenshots/settings-themes.png)

The lower half of the panel in Light, Dark, Dim and High contrast: every route checked, Save, how
the ad was read, the official sources and the profile used:

![The panel in each theme](docs/screenshots/panel-themes.png)

The current panel, in Light, Dark, Dim and High contrast: how far the salary is from the next visa
threshold, where it sits against each one, and where the monthly gross pay goes (tax, social
insurance, rent and what's left):

![Salary against the thresholds and the pay breakdown in each theme](docs/screenshots/panel-charts.png)

Saved jobs, with two of them rechecked on the 2027 rules (the worker was run for 1 January 2027
to show the alerts). Each dot is a job's salary; solid lines are the Blue Card thresholds in force,
dashed lines the 2027 ones. This screenshot and the two after it predate the brand identity:

![Saved jobs page with alerts and the salary chart](docs/screenshots/saved-jobs.png)

A saved job's routes and check history, and the panel after saving a job:

![A saved job's history](docs/screenshots/saved-job-history.png)

![The panel with the saved state](docs/screenshots/panel-save.png)

## Disclaimer

This tool gives an estimate to help you plan. It is not legal or tax advice; the immigration
authority and the Federal Employment Agency make the decision.

## License

[MIT](LICENSE)
