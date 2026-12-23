# Using the Visa Planner API from another app

This guide is for any app that wants the Visa Planner backend's answers: German visa routes,
net pay and rent, each with its official source. The API is plain JSON over HTTP, so any
language works. The last section is a short brief you can paste into the other app's
repository or give to its coding assistant.

The examples below are real answers from a local run on the seeded data, shortened where marked.

## 1. Where the API runs

There is no hosted API yet. The API runs on the machine where you start it, on port 3000.

```bash
git clone https://github.com/RamySouilem/visa-planner && cd visa-planner
cp .env.example .env
docker compose --profile api up -d --build   # PostgreSQL, migrations, seed and the API
curl -s localhost:3000/health/ready          # {"status":"ok","database":"ok"}
```

For development with hot reload, see [Getting started](../README.md#getting-started) in the README.

The API is for **this machine only**. docker compose publishes it on `127.0.0.1:3000`, so other
devices can't reach it. It has no authentication, so keep it that way. Your other app
needs to run on the same machine:

| Your app runs | Base URL |
| --- | --- |
| Directly on the same machine | `http://localhost:3000` |
| In a container in the same compose project (add it to this `docker-compose.yml` or join its network) | `http://api:3000` |

Read the base URL from configuration (for example `VISA_PLANNER_API_URL`). Don't hard-code it. A container in
another compose project can't reach `127.0.0.1` on the host, so attach it to this project's
network (`visa-planner_default` when the folder is named `visa-planner`, see `docker network ls`)
and use `http://api:3000`.

## 2. Calling it from a browser app: CORS

**The API sends no CORS headers today.** A web page on another origin (for example a React app on
`http://localhost:5173`) can't call it directly: the browser's preflight `OPTIONS` request gets a
404 and the call fails. Requests from a server, a CLI, a mobile app or a Chrome extension with
`host_permissions` for the API aren't affected, because CORS only applies inside a web page.

Use one of these, without changing the API:

- **Call it from your app's own backend.** Your server calls Visa Planner and returns the result
  to your frontend. This is the best choice once your app has a backend.
- **Use a dev-server proxy.** The browser then sees one origin. For Vite:

  ```ts
  // vite.config.ts
  export default defineConfig({
    server: {
      proxy: { '/visa-api': { target: 'http://localhost:3000', rewrite: (p) => p.replace(/^\/visa-api/, '') } },
    },
  });
  // fetch('/visa-api/v1/eligibility', ...)
  ```

  In Next.js, add a `rewrites()` entry from `/visa-api/:path*` to `http://localhost:3000/:path*`.

The API could also let named origins in with an opt-in `CORS_ORIGINS` allowlist, off by default.
That isn't built. Changing it would also change the security model, so it needs its own decision.

## 3. Conventions

- **Versioned paths.** Every data route is under `/v1`. The health routes aren't versioned.
- **JSON in and out.** Send `content-type: application/json` with POST bodies.
- **Strict input.** Unknown fields are rejected with 400 (`"property foo should not exist"`), so
  send only the fields listed below.
- **Money.** Request amounts are euros as numbers (`52000` or `48500.50`). In responses,
  `/v1/eligibility` and `/v1/net-pay` give **integer cents** (`monthlyNetCents: 334088` is
  €3,340.88), while `/v1/thresholds` and `/v1/rent` give **decimal strings in euros** (`"50700.00"`).
- **Dates.** `YYYY-MM-DD`, in UTC. `on` is optional and defaults to today. It picks the
  thresholds and rates in force on that date.
- **Sources.** Every answer carries the legal basis and an official source URL for each number it
  used. Show them, or at least link to them, next to the result.
- **Disclaimer.** `/v1/eligibility` and `/v1/net-pay` return a `disclaimer` string. Show it
  wherever you show the result.

## 4. Endpoints

### `GET /health` and `GET /health/ready`

`/health` says the process is up: `{"status":"ok","uptimeSeconds":4}`. `/health/ready` also checks
PostgreSQL: `{"status":"ok","database":"ok"}`, or **503** when the database is unreachable. Use
`/health/ready` to show whether the API is available. Neither route is rate limited.

### `POST /v1/eligibility`

Checks every German work route for one job and one person.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `annualSalaryEur` | number | yes | Gross per year, greater than 0, at most 10,000,000, two decimals |
| `qualification` | `"degree"` \| `"vocational"` \| `"none"` | yes | Highest qualification recognised (or recognisable) in Germany |
| `isco08Code` | string | no | ISCO-08 occupation, 1 to 4 digits, e.g. `"2512"` software developers. Some routes answer `UNKNOWN` without it |
| `degreeWithinLastThreeYears` | boolean | no | Recent graduates get the reduced Blue Card threshold |
| `experienceYearsInLastFive` | number 0–5 | no | For the practical experience route |
| `itExperienceYearsInLastSeven` | number 0–7 | no | For the Blue Card for IT without a degree |
| `age` | integer 16–100 | no | Applicants aged 45 or older have a salary rule |
| `hasAdequatePensionProvision` | boolean | no | Waives the age-45 salary rule |
| `employerHasCollectiveAgreement` | boolean | no | Affects the practical experience route |
| `on` | `YYYY-MM-DD` | no | Evaluation date |

```bash
curl -s localhost:3000/v1/eligibility -H 'content-type: application/json' -d '{
  "annualSalaryEur": 52000, "qualification": "degree", "isco08Code": "2512", "age": 31, "on": "2026-06-01"
}'
```

```json
{
  "country": "DE",
  "evaluatedOn": "2026-06-01",
  "routes": [
    {
      "route": "DE_BLUE_CARD",
      "legalBasis": "§ 18g Abs. 1 AufenthG",
      "status": "ELIGIBLE",
      "requiresAgencyApproval": false,
      "reasons": [
        { "code": "SALARY_MEETS_THRESHOLD", "message": "Salary meets the standard Blue Card threshold of €50,700" }
      ],
      "thresholds": [
        {
          "code": "DE_BLUE_CARD_STANDARD",
          "amountCents": 5070000,
          "legalBasis": "§ 18g Abs. 1 Satz 1 AufenthG",
          "sourceUrl": "https://www.bundesanzeiger.de/pub/publication/REViP4bN6jVdpGxPaiQ/content/REViP4bN6jVdpGxPaiQ/BAnz%20AT%2018.12.2025%20B3.pdf"
        }
      ]
    },
    { "route": "DE_BLUE_CARD_IT_NO_DEGREE", "status": "NOT_ELIGIBLE", "...": "..." },
    { "route": "DE_SKILLED_WORKER", "status": "LIKELY", "requiresAgencyApproval": true, "...": "..." },
    { "route": "DE_PRACTICAL_EXPERIENCE", "status": "UNKNOWN", "requiresAgencyApproval": true, "...": "..." }
  ],
  "salary": {
    "annualSalaryCents": 6500000,
    "milestones": [
      {
        "code": "DE_BLUE_CARD_REDUCED",
        "route": "DE_BLUE_CARD",
        "label": "EU Blue Card, with agency approval",
        "amountCents": 4593420,
        "met": true,
        "gapCents": 0,
        "legalBasis": "§ 18g Abs. 1 Satz 2 und Abs. 2 AufenthG",
        "sourceUrl": "https://www.bundesanzeiger.de/..."
      },
      { "code": "DE_BLUE_CARD_STANDARD", "met": true, "gapCents": 0, "...": "..." }
    ],
    "next": null
  },
  "disclaimer": "An estimate to help you plan, not legal advice. The immigration authority and the Federal Employment Agency decide."
}
```

The four routes always come back, in this order:

| `route` | Route |
| --- | --- |
| `DE_BLUE_CARD` | EU Blue Card, § 18g Abs. 1 AufenthG |
| `DE_BLUE_CARD_IT_NO_DEGREE` | EU Blue Card for IT specialists without a degree, § 18g Abs. 2 AufenthG |
| `DE_SKILLED_WORKER` | Skilled worker with a recognised qualification, § 18b AufenthG |
| `DE_PRACTICAL_EXPERIENCE` | Practical professional experience, § 19c Abs. 2 AufenthG with § 6 BeschV |

`status` is one of these:

| `status` | Meaning |
| --- | --- |
| `ELIGIBLE` | Every condition the API can check is met |
| `LIKELY` | The checkable conditions are met, but an authority assesses something the API can't |
| `NOT_ELIGIBLE` | A condition isn't met |
| `UNKNOWN` | An input needed to decide is missing. The `reasons` say which |

To pick a headline the way the extension does, rank `ELIGIBLE` > `LIKELY` > `UNKNOWN` >
`NOT_ELIGIBLE` and keep the route order for ties. Show each `reasons[].message` as it is.
Treat the `reasons[].code` values as stable identifiers.

`salary` lists the salary thresholds that apply to this person, lowest first, and whether each is
met. A threshold is left out when its route is closed by something a raise can't fix, such as no
degree for the Blue Card, so `next` (the lowest one not met, or `null`) is always reachable by
salary alone. Use `next.gapCents` for a line like "€2,400 short of the Blue Card". The codes are
`DE_BESCHV_6_EXPERIENCE`, `DE_BLUE_CARD_REDUCED`, `DE_BLUE_CARD_STANDARD` and
`DE_AGE_45_MINIMUM` (55% of the pension contribution ceiling, for a first permit from age 45).

### `POST /v1/net-pay`

Annual and monthly net pay in Germany: tax class I, statutory health insurance, no church tax.

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `annualSalaryEur` | number | yes | As above |
| `hasChildren` | boolean | no | Default `false`. Childless people aged 23 or older pay the care insurance surcharge |
| `age` | integer 16–100 | no | Default 30 |
| `healthSupplementRatePercent` | number 0–10 | no | The health insurer's own supplementary rate. Default is the official average |
| `on` | `YYYY-MM-DD` | no | Must be in 2026 or 2027 |

```bash
curl -s localhost:3000/v1/net-pay -H 'content-type: application/json' -d '{"annualSalaryEur": 65000, "age": 31, "on": "2026-06-01"}'
```

```json
{
  "country": "DE",
  "evaluatedOn": "2026-06-01",
  "taxRulesYear": 2026,
  "provisional": false,
  "provisionalNote": null,
  "annualGrossCents": 6500000,
  "contributions": { "pensionCents": 604500, "unemploymentCents": 84500, "healthCents": 568750, "careCents": 156000, "totalCents": 1413750 },
  "tax": { "vorsorgepauschaleEur": 13098, "taxableIncomeEur": 50636, "incomeTaxCents": 1077200, "solidaritySurchargeCents": 0, "totalCents": 1077200 },
  "annualNetCents": 4009050,
  "monthlyNetCents": 334088,
  "assumptions": ["Tax class I (single), no church tax, no other income or allowances", "..."],
  "sources": [
    { "code": "DE_PENSION", "value": "18.6%", "legalBasis": "Beitragssatz allgemeine Rentenversicherung", "sourceUrl": "https://www.deutsche-rentenversicherung.de/..." },
    { "code": "DE_PENSION_CEILING", "value": "101400.00 EUR", "legalBasis": "§ 4 Sozialversicherungsrechengrößen-Verordnung 2026", "sourceUrl": "https://www.gesetze-im-internet.de/svbezgrv_2026/BJNR1160A0025.html" }
  ],
  "disclaimer": "An estimate to help you plan, not tax advice. Your payslip depends on your tax class, health insurer and other details."
}
```

**The 2027 estimate.** For wages paid in 2027, the API uses the 2027 contribution ceilings and
rates with the 2026 income tax rules, because the 2027 tax changes aren't final yet. The answer
says so:

```json
{
  "evaluatedOn": "2027-01-15",
  "taxRulesYear": 2026,
  "provisional": true,
  "provisionalNote": "Estimate on 2026 income tax and care insurance rules: the 2027 changes are not final yet. Contribution ceilings and rates are 2027 values."
}
```

When `provisional` is `true`, show `provisionalNote` next to the figure, or at least mark it as an
estimate. From 1 January 2027 this is the default answer when you leave out `on`. Dates outside
2026 and 2027 return **422**.

### `GET /v1/rent?location=…`

Average net cold rent per m² for a German city, with 1-room (40 m²) and 2-room (60 m²) estimates.
`location` is free text up to 200 characters. A job ad's location string works
(`München, Bayern, Deutschland`). An unknown place falls back to the national average with
`matched: false`.

```bash
curl -s -G localhost:3000/v1/rent --data-urlencode 'location=Berlin'
```

```json
{
  "query": "Berlin",
  "matched": true,
  "region": { "slug": "berlin", "name": "Berlin", "nameEn": "Berlin", "kind": "CITY" },
  "eurPerM2": "7.67",
  "estimates": [
    { "rooms": 1, "sizeM2": 40, "monthlyColdRentEur": "306.80" },
    { "rooms": 2, "sizeM2": 60, "monthlyColdRentEur": "460.20" }
  ],
  "referenceDate": "2022-05-15",
  "note": "Average net cold rent of existing tenancies on census day; new contracts are usually higher",
  "source": { "key": "de-destatis-census-2022-rents", "url": "https://www.destatis.de/...", "title": "Zensus 2022: ...", "publisher": "Federal Statistical Office (Destatis)" },
  "assumptions": [
    "Flat sizes of 40 m² (1 room) and 60 m² (2 rooms) are our assumption",
    "Net cold rent only: heating, water and other service charges come on top"
  ]
}
```

Show `note` and `assumptions`: census rents are lower than what new tenants pay.

### `GET /v1/thresholds?country=&code=&on=`

The raw sourced numbers in force on a date. All parameters are optional. `country` is ISO 3166-1
alpha-2 (`DE`) and `code` is, for example, `DE_BLUE_CARD_STANDARD`, `DE_BLUE_CARD_REDUCED`,
`DE_PENSION_CEILING` or `DE_HEALTH_CEILING`.

```json
[
  {
    "country": "DE",
    "code": "DE_BLUE_CARD_STANDARD",
    "amountEur": "50700.00",
    "period": "YEAR",
    "validFrom": "2026-01-01",
    "validTo": "2027-01-01",
    "legalBasis": "§ 18g Abs. 1 Satz 1 AufenthG",
    "note": "50% of the 2026 pension contribution ceiling, as published by the Federal Ministry of the Interior",
    "source": { "key": "de-bmi-blue-card-2026", "url": "https://www.bundesanzeiger.de/...", "title": "...", "publisher": "Federal Ministry of the Interior (Bundesanzeiger)" }
  }
]
```

`validTo` is exclusive. A code with no row in force returns `[]`.

### `GET /v1/sources`

Every official source the API cites: `[{ "key", "url", "publisher", "title", "kind", "language" }]`,
where `kind` is `LAW`, `NOTICE`, `GUIDANCE` or `STATISTIC`.

### Saved jobs and alerts

These routes keep a list of jobs per browser and recheck them when the rules change. Each request
needs an `X-Client-Key` header: 32 random bytes in base64url (43 characters), made once by the
client and kept secret, like a password. The API stores only its SHA-256. Without a valid key the
answer is 401; another key sees nothing.

| Route | Body | Answer |
| --- | --- | --- |
| `POST /v1/saved-jobs` | `{ url, site, title, location?, annualSalaryEur, isco08Code?, profile }` | 201, the saved job. `url` must be https; `site` is `linkedin` or `stepstone`; saving the same `url` again updates it. 409 above 200 jobs |
| `GET /v1/saved-jobs[?url=]` | | `{ evaluatedOn, jobs, thresholds: { inForce, upcoming } }` |
| `GET /v1/saved-jobs/:id` | | One saved job, 404 if it is not yours |
| `DELETE /v1/saved-jobs/:id` | | 204 |
| `PUT /v1/saved-jobs/profile` | `{ profile }` | 202 `{ queued }`: stores the new background on every job and queues a recheck of each. 503 if Redis is unreachable |
| `GET /v1/alerts[?unread=true]` | | The latest 50 alerts, newest first: `{ id, createdAt, readAt, changes, job }` |
| `POST /v1/alerts/read` | `{ ids? }` | `{ updated }`; all unread alerts when `ids` is left out |

`profile` is `{ qualification, degreeWithinLastThreeYears, experienceYearsInLastFive,
itExperienceYearsInLastSeven, age, hasChildren }`, as in `/v1/eligibility` and `/v1/net-pay`.
A saved job has `latest` and `history` (up to 20 checks, oldest first), each
`{ checkedAt, trigger, summary }` where `trigger` is `SAVED`, `RULES_CHANGED` or
`PROFILE_CHANGED` and `summary` is `{ evaluatedOn, routes, best, monthlyNetCents,
netPayProvisional, thresholds }`. `sourcesUnderReview` lists official pages behind the result
that the watcher saw change and nobody has reviewed yet. An alert's `changes` are
`{ kind, code, before, after, message }` with `kind` one of `BEST_ROUTE`, `ROUTE_STATUS`,
`THRESHOLD` and `NET_PAY`; show `message`.

Alerts are raised by the queue worker (`pnpm --filter @visa-planner/api start:worker`), not by
the API process: without it, saved jobs work but are never rechecked.

## 5. Errors and limits

Errors use the NestJS shape: `{ "statusCode": 400, "error": "Bad Request", "message": ... }`.
`message` is a string or an array of strings.

| Status | When | What to do |
| --- | --- | --- |
| 400 | Invalid or unknown field, bad date format, missing `location` | Fix the request. Show `message` in development, not to end users |
| 401 | Saved-jobs or alerts route without a valid `X-Client-Key` | Send the client's key |
| 404 | `/v1/rent` with no rent data loaded | Run the seed |
| 422 | No sourced values in force on `on` (eligibility before 2026), or net pay outside 2026–2027 | Use another date, or show "not available for that date" |
| 429 | More than `RATE_LIMIT_PER_MINUTE` `/v1` requests a minute from one IP (120 by default) | Wait `Retry-After` seconds (60). Cache answers |
| 503 | `/health/ready` when PostgreSQL is down | Show "API unavailable" |

Every `/v1` answer has `X-RateLimit-Limit`, `X-RateLimit-Remaining` and `X-RateLimit-Reset` headers.
The limit counts per client IP. If your backend calls the API for all your users, they share
one budget. Answers only change when the date or the seeded data changes, so cache them for
minutes (the extension caches for 10). Rent depends only on `location`, so cache it by that.
For heavy local use, raise `RATE_LIMIT_PER_MINUTE` in the API's `.env`.

## 6. A minimal TypeScript client

```ts
const BASE = process.env.VISA_PLANNER_API_URL ?? 'http://localhost:3000';

type RouteStatus = 'ELIGIBLE' | 'LIKELY' | 'NOT_ELIGIBLE' | 'UNKNOWN';

export interface EligibilityResponse {
  country: 'DE';
  evaluatedOn: string;
  routes: {
    route: 'DE_BLUE_CARD' | 'DE_BLUE_CARD_IT_NO_DEGREE' | 'DE_SKILLED_WORKER' | 'DE_PRACTICAL_EXPERIENCE';
    legalBasis: string;
    status: RouteStatus;
    requiresAgencyApproval: boolean;
    reasons: { code: string; message: string }[];
    thresholds: { code: string; amountCents: number; legalBasis: string; sourceUrl: string }[];
  }[];
  salary: {
    annualSalaryCents: number;
    milestones: SalaryMilestone[];
    next: SalaryMilestone | null;
  };
  disclaimer: string;
}

export interface SalaryMilestone {
  code: 'DE_BESCHV_6_EXPERIENCE' | 'DE_BLUE_CARD_REDUCED' | 'DE_BLUE_CARD_STANDARD' | 'DE_AGE_45_MINIMUM';
  route: string;
  label: string;
  amountCents: number;
  met: boolean;
  gapCents: number;
  legalBasis: string;
  sourceUrl: string;
}

export interface NetPayResponse {
  evaluatedOn: string;
  taxRulesYear: number;
  provisional: boolean;
  provisionalNote: string | null;
  annualNetCents: number;
  monthlyNetCents: number;
  assumptions: string[];
  sources: { code: string; value: string; legalBasis: string; sourceUrl: string }[];
  disclaimer: string;
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`Visa Planner ${res.status}: ${[body.message].flat().join('; ')}`);
  }
  return res.json() as Promise<T>;
}

export const visaPlanner = {
  eligibility: (body: { annualSalaryEur: number; qualification: 'degree' | 'vocational' | 'none'; isco08Code?: string; age?: number }) =>
    call<EligibilityResponse>('/v1/eligibility', { method: 'POST', body: JSON.stringify(body) }),
  netPay: (body: { annualSalaryEur: number; age?: number; hasChildren?: boolean }) =>
    call<NetPayResponse>('/v1/net-pay', { method: 'POST', body: JSON.stringify(body) }),
  rent: (location: string) => call<unknown>(`/v1/rent?location=${encodeURIComponent(location)}`),
  ready: () => call<{ status: 'ok'; database: 'ok' }>('/health/ready'),
};
```

Format cents with `new Intl.NumberFormat('en-DE', { style: 'currency', currency: 'EUR' }).format(cents / 100)`.

## 7. Brief to paste into the other app

> **Integrate the Visa Planner API.** It is a JSON API with no auth that runs on this machine only, at the URL in
> `VISA_PLANNER_API_URL`, default `http://localhost:3000`. The reference is
> https://github.com/RamySouilem/visa-planner/blob/main/docs/integration.md.
>
> - Endpoints: `POST /v1/eligibility`, `POST /v1/net-pay`, `GET /v1/rent?location=`,
>   `GET /v1/thresholds`, `GET /v1/sources`, and `GET /health/ready` for availability.
> - The API has no CORS headers. Never call it from browser code on another origin: call it from
>   our backend, or through a dev-server proxy in development.
> - Send only the documented fields (unknown fields give 400). Amounts in requests are euros,
>   eligibility and net-pay answers are integer cents, and rent and thresholds are decimal strings.
> - Always show the `disclaimer` and link the `sourceUrl`s next to results. When net pay has
>   `provisional: true`, show `provisionalNote` and label the figure as an estimate.
> - Handle 400, 422, 429 (honour `Retry-After`) and network errors with a clear "Visa Planner
>   unavailable" state. Cache answers for about 10 minutes. The limit is 120 requests a minute per IP.
> - Don't copy thresholds or rates into this app. Always read them from the API so they keep
>   their source and valid-from date.
