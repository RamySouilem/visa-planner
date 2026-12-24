# Extension changelog

Each release's section below becomes the notes of its GitHub Release. The
[release workflow](../../.github/workflows/release-extension.yml) copies the section whose heading
matches the tag's version.

## Unreleased

### Changed

- While a job is checked, the panel shows the shape of the result and the lookups running
  (visa routes, net pay, rent in the ad's city) instead of a blank panel.
- Changing the salary, category or profile keeps the last result on screen. It dims only if the
  new one takes longer than 0.1 s, and a typed salary shows at once.
- Save shows as saved at once and says so if the API refuses. On Saved jobs, Remove and Mark all
  read update the list at once and put it back if the API refuses.
- The salary field accepts `60k`, `60.000`, `€60,000` and the like, and says what works when it
  can't read a figure. The API address accepts `localhost:3000` without `http://`.
- The salary line says how close it is to the next threshold, for example "95% there".
- Sources fold under a count. In Settings, the API address folds away unless the API is down, and
  "Degree earned in the last 3 years" only shows for a degree.
- Saved jobs shows placeholder cards while it loads.

## 0.4.0

Chrome: `visa-planner-extension-0.4.0.zip`. Firefox 128 or later:
`visa-planner-extension-firefox-0.4.0.zip`. The README has the install steps for both.

Upgrading from 0.3.x: the API has new salary and rent data, so pull `main` and rebuild the
backend with `docker compose --profile api up -d --build`, which applies the migrations and seed.

### New

- Typical pay: when an ad lists no salary, the field offers the median pay for that job in that
  region (Federal Employment Agency statistics). Tab fills it in.
- Edit the salary of any ad, or go back to the ad's figure. A salary written only in the
  description is read from there.
- The salary and job category you enter on an ad are remembered when you come back to it. They
  stay in the browser.
- Better job category guesses, including .NET, C#, Node.js and many German titles.
- Rent is the asking rent for new lettings (GREIX, Kiel Institute), not the 2022 census. The
  panel's list of where figures come from is now called Sources, because not every source is an
  official body.
- A new look, Threshold: icons, palette and the Atkinson Hyperlegible Next typeface, which ships
  inside the extension. Shorter wording throughout.

### Accessibility

- Keyboard: Tab goes from the badge into the panel, and focus and open sections are kept when the
  panel refreshes.
- Screen readers hear each result once, "Job saved" after saving, and the chart's thresholds as
  text.
- Every theme meets WCAG 2.2 AA contrast (AAA for text in High contrast), checked by tests.
- On LinkedIn the badge no longer covers the messaging bar.

### Tested

The 0.3.1 build was tried on one live LinkedIn ad in Firefox. This release hasn't been tried on
live LinkedIn or StepStone ads yet.

## 0.3.1

This release adds Firefox and fixes the badge on LinkedIn's new job search. There are two zips:
`visa-planner-extension-0.3.1.zip` for Chrome and `visa-planner-extension-firefox-0.3.1.zip` for
Firefox 128 or later.

- **Chrome:** unzip, open `chrome://extensions`, turn on developer mode and choose
  **Load unpacked** with the unzipped folder.
- **Firefox:** unzip, open `about:debugging#/runtime/this-firefox`, choose
  **Load Temporary Add-on…** and pick `manifest.json` in the unzipped folder. Firefox removes a
  temporary add-on when it closes; the README has the details.

The extension talks to the API on `http://localhost:3000`; see the README for how to run it.
Nothing changes in the API since 0.3.0.

### Tested

Tried on one live LinkedIn ad in Firefox, where the badge showed a result. Live StepStone ads and
the Chrome build on live sites haven't been tried yet, so please open an issue with the ad's URL if
the badge doesn't show or misreads an ad.

### New

- Firefox support. The build writes `dist-firefox` beside `dist`, the same code with a manifest
  that runs the background as an event page and has a fixed add-on id. Releases attach it as a
  second zip. See the README for loading it in Firefox.
- A "Germany only for now" badge on ads in other countries, instead of a German result.
- Settings warns when the browser hasn't given access to LinkedIn, StepStone or the API, and
  offers to allow it.
- The salary and job category you enter on an ad are remembered for that ad, in the browser only,
  so they are still there after opening another ad and coming back, or reloading the page.

### Fixed

- ".NET Developer", "C# Developer" and "C++ Developer" matched no job category, so you had to
  pick one by hand. The guess now also knows many more developer titles in English and German,
  such as "Anwendungsentwickler", "Informatiker", "Tech Lead" and "PHP Developer", and leaves
  titles like "Business Developer" or "Mechanical Engineer" out.
- "Can't read this job ad" on LinkedIn's new job search. LinkedIn ads are now read by the ad's
  id from the address and the link to the ad, not by class names, so a redesign is less likely to
  break the badge. A location like "Germany (Remote)" counts as Germany, with national average
  rent.
- Firefox: "No answer from http://localhost:3000" while the API was running. Firefox shows a host
  permission with a port as granted but never matches it, so the API calls failed CORS. The
  Firefox manifest now asks for `http://localhost/*`.
- No badge on LinkedIn when you opened Jobs from another LinkedIn page, because LinkedIn changes
  pages without a reload. Chrome asks no new permission for this.
- A job page the extension can't read now shows "Can't read this job ad" instead of nothing.

## 0.3.0

To install, unzip the file, open `chrome://extensions`, turn on developer mode and choose
**Load unpacked** with the unzipped folder. The extension talks to the API on
`http://localhost:3000`; see the README for how to run it.

Upgrading from 0.2.0: pull `main`, then run `pnpm --filter @visa-planner/api db:deploy` for the
saved jobs tables and `pnpm --filter @visa-planner/api db:seed` for the 2027 thresholds (the seed
only adds and updates rows). Saved jobs need Redis and the queue worker running beside the API:
`pnpm --filter @visa-planner/api start:worker:dev`, or `docker compose --profile api up -d --build`,
which starts both and applies the migrations and seed.

Chrome asks for one new permission when it updates, **Display notifications**. The extension also
uses the `alarms` permission, which Chrome doesn't show, to check for alerts every 30 minutes.

### New

- Saved jobs with change alerts. Save a job from the panel, and the queue worker rechecks it
  whenever the rules in force change, such as the 2027 thresholds on 1 January. If the best route,
  a route's status, a threshold or net pay changes, you get an alert: a count on the toolbar icon
  and a Chrome notification. The new Saved jobs page, linked from the popup, lists your jobs and
  their alerts, plots every salary against the Blue Card thresholds now and the next published
  ones, and shows each job's check history.
- How far the salary is from the next visa threshold, for example "€2,400 a year short of the
  standard Blue Card threshold (€50,700)", with a number line of every threshold that applies to
  you and a folded table of the amounts.
- A bar that splits the monthly gross pay into income tax, social insurance, rent and what's left.
- A job category picker under "How this ad was read". If the ad was read as the wrong category,
  pick the right one (or "None of these") and the ad is checked again. The choice lasts while the
  ad is open.
- Redesigned badge, panel and popup. The badge names the best route and the monthly net pay. The
  panel's header shows only that route and its status, then come net pay and rent, every route
  checked with its reasons and legal basis in folded rows, how the ad was read and the official
  sources. Legal references read "Section 19c(2) AufenthG" instead of using the section sign.
- First-run setup: Settings opens on install so checks use your own background. The panel shows
  which profile a result is for, with an Edit link, and saving the profile rechecks the open ad.
- Settings shows whether the API answers, and how to start it if it doesn't.
- Theme picker: System, Light, Dark, Dim and High contrast. High contrast keeps text at 7:1 or more.
- Answers are cached for 10 minutes, so reopening an ad doesn't call the API again. A new day or a
  profile change does.
- From 1 January 2027 the checks use the 2027 Blue Card and work-permit thresholds, and net pay is
  shown as a labelled estimate because the 2027 tax rules aren't final yet.

### Fixed

- A slow answer for an earlier ad could overwrite the badge of the current one.
- A hung API kept the badge loading forever. Calls now stop after 10 seconds and show an error.
- On busy LinkedIn pages the scan could be put off indefinitely. It now runs within 1.5 seconds.
- API errors were listed under "How we read this ad".
- Rechecking after typing a salary showed no loading state.

### Not yet tested

The extension has been tested on sample job pages, not on live LinkedIn or StepStone ads. Those
sites change their markup often, so if the badge doesn't show or misreads an ad, please open an
issue with the ad's URL.

## 0.2.0

First release: Blue Card and work-permit checks, net pay and rent for Germany, with a badge on
LinkedIn and StepStone job pages.
