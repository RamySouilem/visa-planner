# Extension changelog

Each release's section below becomes the notes of its GitHub Release. The
[release workflow](../../.github/workflows/release-extension.yml) copies the section whose heading
matches the tag's version.

## 0.3.0

To install, unzip the file, open `chrome://extensions`, turn on developer mode and choose
**Load unpacked** with the unzipped folder. The extension talks to the API on
`http://localhost:3000`; see the README for how to run it.

Upgrading from 0.2.0: pull `main` and run `pnpm --filter @visa-planner/api db:seed` again (or
rebuild the API container) so the API has the 2027 thresholds. The seed only adds and updates rows.

### New

- Redesigned badge, panel and popup. The badge names the best route and the monthly net pay. The
  panel leads with that route and its reasons, then shows net pay and rent, the other routes
  folded into expandable rows, how the ad was read and the official sources.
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
