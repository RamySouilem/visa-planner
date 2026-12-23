<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-on-dark.svg">
    <img src="docs/brand/logo.svg" width="280" alt="Visa Planner">
  </picture>
</p>

# Visa Planner

A visa and relocation planner for non-EU developers moving to Germany. Open a job ad on LinkedIn or
StepStone and a badge shows whether the job qualifies for an EU Blue Card or another work permit,
the monthly net pay and the local rent. Every rule and threshold links to its official source.
Save a job and you get an alert when a rule change alters its result.

**Status:** V1 done for Germany. Latest release:
[extension 0.3.1](https://github.com/RamySouilem/visa-planner/releases/tag/extension-v0.3.1);
`main` has newer changes ([changelog](apps/extension/CHANGELOG.md#unreleased)). Runs locally.

![Demo: the badge and panel on two sample job ads, editing the salary, and the typical-pay suggestion](docs/screenshots/extension-demo.gif)

*Sample job pages with made-up companies, answered by a local API run.*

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
- **Numbers are data, rules are code.** Every threshold is a database row with its source, legal
  basis and valid-from date. The rules engine (`apps/api/src/rules`) is pure, tested TypeScript.
- **Saved jobs are rechecked through a queue.** An hourly BullMQ job fingerprints the rules in force;
  when that changes (a new row, or the 2027 thresholds on 1 January), each saved job gets one
  recheck, and a changed result raises an alert.
- **The watcher never changes a number by itself.** It checks the official pages daily and flags
  changes for a person to review. See [workers/README.md](workers/README.md).
- **Nothing is hosted.** Everything runs in docker compose on your machine, at no cost.

| Path | What | Stack |
| --- | --- | --- |
| [`apps/extension`](apps/extension/README.md) | Badge on job pages, Settings, Saved jobs | React, TypeScript, Vite, Manifest V3 |
| `apps/api` | REST API and queue worker | NestJS, Prisma, PostgreSQL, BullMQ on Redis, Vitest |
| [`workers`](workers/README.md) | Source watcher | Python 3.13, uv, ruff, pytest |
| `docs` | [Data sources](docs/data-sources.md), [API guide](docs/integration.md), [brand](docs/brand.md) | Markdown |

## Getting started

You need Node.js 22, Python 3.13 with [uv](https://docs.astral.sh/uv/), and Docker.

**Quickest:** run everything in containers, then [load the extension](#load-the-extension).

```bash
cp .env.example .env
docker compose --profile api up -d --build   # PostgreSQL, Redis, migrations, seed, API and queue worker
curl -s localhost:3000/health/ready          # {"status":"ok","database":"ok"}
```

**For development:**

```bash
cp .env.example .env
docker compose up -d          # PostgreSQL and Redis
corepack enable               # pnpm 10 (see Windows below)
pnpm install
```

The API and Prisma read `DATABASE_URL` and `REDIS_URL` from the environment, not from `.env`, so
set them in the terminal first:

```bash
export DATABASE_URL=postgresql://visa:visa@localhost:5432/visa_planner REDIS_URL=redis://localhost:6379
```

```powershell
$env:DATABASE_URL="postgresql://visa:visa@localhost:5432/visa_planner"; $env:REDIS_URL="redis://localhost:6379"
```

```bash
pnpm --filter @visa-planner/api db:deploy          # migrations
pnpm --filter @visa-planner/api db:seed            # sourced 2026 and 2027 data
pnpm --filter @visa-planner/api start:dev          # API on localhost:3000
pnpm --filter @visa-planner/api start:worker:dev   # second terminal: rechecks saved jobs
pnpm test                                          # unit tests
pnpm --filter @visa-planner/api test:e2e           # API tests against the database
cd workers && uv sync && uv run pytest
```

**Windows:** `corepack enable` needs admin rights. Without them, run pnpm through npx instead,
for example `npx --yes pnpm@10.28.0 install`, and use `npx --yes pnpm@10.28.0` wherever this
README says `pnpm`.

### Load the extension

Download the zip from [Releases](https://github.com/RamySouilem/visa-planner/releases), or build it
with `pnpm --filter @visa-planner/extension build`. In Chrome, open `chrome://extensions`, turn on
developer mode and choose **Load unpacked**. Firefox steps are in the
[extension README](apps/extension/README.md#load-it). The badge needs the API on
`http://localhost:3000`.

## API

| Endpoint | Returns |
| --- | --- |
| `GET /health` | Liveness check |
| `GET /health/ready` | Readiness check: answers 503 when PostgreSQL is unreachable |
| `GET /v1/sources` | Sources the app cites |
| `GET /v1/thresholds?country=DE&code=DE_BLUE_CARD_STANDARD&on=2026-06-01` | Thresholds in force on a date, each with amount, legal basis, validity window and source |
| `POST /v1/net-pay` | Annual and monthly net pay for 2026 (tax class I) with every rate, ceiling and legal basis used. For 2027 wages, a labelled estimate on the 2026 tax rules until the 2027 changes are final |
| `GET /v1/rent?location=München, Bayern` | Asking rent per m² for the city (national average if unknown) with 1-room and 2-room estimates and the source |
| `GET /v1/pay/typical?location=München&isco08=2512` | Typical annual gross pay for a job ad (median of full-time employees, by occupation group and region), what it covers and the source. The extension offers it when an ad lists no salary |
| `POST`, `GET`, `DELETE /v1/saved-jobs`, `PUT /v1/saved-jobs/profile` | Saved jobs for one browser (`X-Client-Key` header), each with its latest result, check history and official sources under review |
| `GET /v1/alerts`, `POST /v1/alerts/read` | Alerts raised when a rule change altered a saved job's result |
| `POST /v1/eligibility` | Status of each German route (Blue Card, Blue Card for IT without a degree, skilled worker, practical experience) with reasons and the sourced thresholds used, plus how far the salary is from the next threshold that applies |

Responses carry security headers, and `/v1` routes are rate limited per IP
(`RATE_LIMIT_PER_MINUTE`, 120 by default). Every field, error and a ready-made client are in the
[API guide](docs/integration.md).

```bash
curl -s localhost:3000/v1/eligibility -H 'content-type: application/json' -d '{
  "annualSalaryEur": 48000, "qualification": "degree", "isco08Code": "2512", "age": 31
}'
```

## Data sources

Rules and thresholds come from official German sources (Federal Gazette, gesetze-im-internet.de,
BMF, Federal Employment Agency), each stored with its valid-from date. Most city rents are asking
rents from the GREIX index of the Kiel Institute, a research institute. See
[docs/data-sources.md](docs/data-sources.md).

## Screenshots

The panel in Light and Dark: the salary against each threshold, net pay, rent, where the gross pay
goes, every route, and the sources.

![The panel in the Light and Dark themes](docs/screenshots/panel.png)

Saved jobs, against the Blue Card thresholds in force (solid) and from 1 January 2027 (dashed):

![Saved jobs page with the salary chart](docs/screenshots/saved-jobs.png)

Settings in the Light, Dark, Dim and High contrast themes:

![Settings in four themes](docs/screenshots/settings-themes.png)

## Roadmap

- [x] V1 for Germany: rules engine, net pay and rent, extension badge, source watcher, saved jobs
  with alerts through BullMQ, releases on GitHub
- [ ] More countries, a visa-sponsor signal, document checklists and timelines

## Disclaimer

An estimate to help you plan, not legal or tax advice. The immigration authority and the Federal
Employment Agency decide.

## License

[MIT](LICENSE)
