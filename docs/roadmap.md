# Roadmap

The one list of planned work. Ramy sets the order; the order below is a recommendation.
Last reviewed: 2026-12-23.

Scope today: Germany, run locally (nothing is hosted, so no sign-in), Chrome and Firefox.
AWS and Terraform are on hold.

## Upkeep (recurring)

| When | Task |
| --- | --- |
| By 31 Dec each year | Replace the derived Blue Card amounts with the Interior Ministry's Federal Gazette notice. 2027 is still derived (50% and 45.3% of the 106,200 EUR ceiling). |
| Each January | Add the year's tax rules. 2027 net pay is a labelled estimate on 2026 rules until the reform clears the Bundesrat (on its agenda for 29 January 2027). |
| Each quarter | Import the new GREIX rents after the watcher flags a release (about mid-January, April, July and October). Today this is by hand. |
| On a watcher alert | Review the change, update the seed with source and valid-from date, release. |
| When a badge goes missing | Fix the LinkedIn or StepStone reader. Their layouts change without notice. |
| Monthly | Merge dependency updates once CI passes. |

## Now

1. **Sign the Firefox add-on.** Mozilla signs unlisted add-ons for free, so it stays after a
   restart. Ramy chooses the data-collection declaration first.
2. **Test on live ads.** StepStone has never been tried live, nor Chrome on a real ad. 0.4.0 is
   untested on live LinkedIn too. Note the results in the changelog.
3. **Check net pay against the BMF calculator.** Add a few reference salaries from the official
   wage tax calculator as tests, so a rounding or rate error fails CI.
4. **Publish the 2027 Blue Card notice** when it appears (see Upkeep).

## Next

5. **Compare saved jobs side by side:** pay, net, rent and status in one table.
6. **Tax class and flat size options:** classes III and IV for married movers; a chosen flat size
   instead of 40 and 60 m².
7. **Quarterly rent import:** a worker that reads the GREIX release, so rents need no hand edit.
8. **Document checklist and timeline** for the Blue Card, each item linked to its official page.

## Later

- German and French versions of the extension.
- A second country, the Netherlands first.
- Visa sponsor signal. Germany has no official sponsor list, so this needs a cited alternative
  source first, or it is dropped.
- Hosting on AWS with Terraform, if it is taken up again. Paid services need Ramy's approval.

## Done

- V1 for Germany: rules engine, net pay and rent, extension badge on LinkedIn and StepStone,
  source watcher, saved jobs with alerts through BullMQ, releases on GitHub.
- Firefox build, typical pay suggestion, asking rents, themes and accessibility (0.3.1 and 0.4.0,
  see the [changelog](../apps/extension/CHANGELOG.md)).
