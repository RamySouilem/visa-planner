# Extension

The browser extension (Chrome and Firefox, Manifest V3, React and TypeScript). It reads the job ad,
asks the local API and shows a badge with a panel. It holds no rules or numbers of its own.

## How it works

1. **Read the ad.** On a LinkedIn or StepStone job ad, the content script reads the schema.org
   `JobPosting` JSON-LD (title, city, salary). Without it, it falls back to page selectors in
   `src/content/sites.ts`, which need updating when the sites change their markup. A salary that
   appears only in the description is read from there.
2. **Guess the job.** An ISCO-08 occupation group comes from the job title (keyword rules in
   `src/shared/isco.ts`). If the guess is wrong, pick the category in the panel. The salary and
   category you set on an ad are remembered for that ad, in the browser only.
3. **Ask the API.** The service worker calls `POST /v1/eligibility`, `POST /v1/net-pay` and
   `GET /v1/rent` with your profile from Settings (`chrome.storage.sync`). With no salary in the ad,
   it calls `GET /v1/pay/typical` instead and offers that as a suggestion: Tab fills it in. Nothing
   is checked until you accept or type a salary. Answers are cached for 10 minutes.
4. **Show it.** The badge shows the best route and the monthly net pay. The panel adds the salary
   against each threshold, where the gross pay goes (tax, insurance, rent), every route with its
   reasons, and the sources. The pencil edits the salary.
5. **Saved jobs.** Save keeps the ad with its result. The Saved jobs page shows each job against the
   thresholds in force and the next published ones. Every 30 minutes the extension asks the API for
   alerts and shows them on the toolbar icon. The API knows your browser only by a random key in
   `chrome.storage.local`; there is no account.

On first install, Settings opens so checks use your background. It also has the theme (System,
Light, Dark, Dim, High contrast) and, folded under API, the API address (`http://localhost:3000` by default).

## Build and test

```bash
pnpm --filter @visa-planner/extension build   # writes dist (Chrome) and dist-firefox
pnpm --filter @visa-planner/extension test
```

## Load it

**Chrome:** open `chrome://extensions`, turn on developer mode, choose **Load unpacked** and pick
`dist` (or the unzipped release).

**Firefox 128 or later:** open `about:debugging#/runtime/this-firefox`, choose
**Load Temporary Add-on…** and pick `manifest.json` in `dist-firefox` (or the unzipped `-firefox`
release). Firefox removes it when it closes, so load it again after a restart. To keep it, sign it
for free as an unlisted add-on on
[addons.mozilla.org](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/),
or use Firefox Developer Edition with `xpinstall.signatures.required` set to `false`.

No badge in Firefox? Open `about:addons`, choose Visa Planner, then **Permissions**, and allow
`localhost`, `www.linkedin.com` and `www.stepstone.de`. Settings warns about this too.

## Release

Set the version in `public/manifest.json` and `package.json`, move the **Unreleased** notes in the
[changelog](CHANGELOG.md) under a heading for that version, merge, and push a tag
`extension-v<version>`. The [release workflow](../../.github/workflows/release-extension.yml)
tests, builds and attaches both zips, with that changelog section as the release notes.
