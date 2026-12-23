# Data sources (Germany)

Rule for this project: no rule or threshold goes into the code or the database without an official
source and a valid-from date. Market figures that no official body publishes current enough, such as
asking rents, need a cited source and a date too; most city rents come from the GREIX index of the
Kiel Institute, a research institute (see [Rent](#rent)). This page lists the sources used for V1. Last checked: 2026-12-22.

## How the thresholds are derived

The Blue Card and the work permit for experienced professionals are tied to the annual contribution
ceiling of the statutory pension insurance (Beitragsbemessungsgrenze, BBG). The Federal Ministry of
the Interior publishes the resulting Blue Card amounts in the Federal Gazette by 31 December for
the following year.

| Threshold | Rule | 2026 value | Valid from | Source |
| --- | --- | --- | --- | --- |
| Pension contribution ceiling (BBG) | Annual ceiling, general pension insurance | 101,400 EUR | 2026-01-01 | [SVBezGrV 2026, section 4](https://www.gesetze-im-internet.de/svbezgrv_2026/BJNR1160A0025.html) |
| Blue Card, standard | 50% of BBG, section 18g(1) sentence 1 AufenthG | 50,700 EUR | 2026-01-01 | [BMI notice, BAnz AT 18.12.2025 B3](https://www.bundesanzeiger.de/pub/publication/REViP4bN6jVdpGxPaiQ/content/REViP4bN6jVdpGxPaiQ/BAnz%20AT%2018.12.2025%20B3.pdf) |
| Blue Card, reduced | 45.3% of BBG, section 18g(1) sentence 2 and (2) AufenthG: shortage occupations, recent graduates, IT specialists without a degree | 45,934.20 EUR | 2026-01-01 | [BMI notice, BAnz AT 18.12.2025 B3](https://www.bundesanzeiger.de/pub/publication/REViP4bN6jVdpGxPaiQ/content/REViP4bN6jVdpGxPaiQ/BAnz%20AT%2018.12.2025%20B3.pdf) |
| Work permit by practical experience | At least 45% of BBG, section 6 BeschV (not required if the employer is bound by a collective agreement) | 45,630 EUR (derived: 45% of 101,400) | 2026-01-01 | [Section 6 BeschV](https://www.gesetze-im-internet.de/beschv_2013/__6.html) |

## Legal texts

| Source | Used for |
| --- | --- |
| [Section 18g AufenthG](https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html) | EU Blue Card conditions and percentages |
| [Section 6 BeschV](https://www.gesetze-im-internet.de/beschv_2013/__6.html) | Work permit for experienced professionals: 2 years of experience in the last 5; IT jobs need no formal qualification |

## Pay, tax and cost of living

The net pay calculator (`apps/api/src/netpay`) applies § 39b Abs. 2 EStG for tax class I on an
annual basis. Tax formulas and fixed amounts of the law live in code next to their citation;
rates and ceilings come from the database.

| Value (2026) | Rule | Source |
| --- | --- | --- |
| Income tax tariff, basic allowance 12,348 EUR | § 32a Abs. 1 EStG, from 2026 | [§ 32a EStG](https://www.gesetze-im-internet.de/estg/__32a.html) |
| Lump sums 1,230 EUR and 36 EUR | § 9a, § 10c EStG | [EStG](https://www.gesetze-im-internet.de/estg/) |
| Vorsorgepauschale: pension, health (reduced rate), care, unemployment (within 1,900 EUR together with health and care) | § 39b Abs. 2 Satz 5 Nr. 3 EStG | [§ 39b EStG](https://www.gesetze-im-internet.de/estg/__39b.html) |
| Solidarity surcharge: 5.5%, exemption limit 20,350 EUR, at most 11.9% of the excess | § 3 Abs. 3, § 4 SolZG | [§ 3](https://www.gesetze-im-internet.de/solzg_1995/__3.html), [§ 4](https://www.gesetze-im-internet.de/solzg_1995/__4.html) |
| Pension insurance 18.6% | Contribution rate | [Deutsche Rentenversicherung](https://www.deutsche-rentenversicherung.de/DRV/DE/Experten/Arbeitgeber-und-Steuerberater/summa-summarum/Lexikon/B/beitragssatz.html) |
| Unemployment insurance 2.6% | § 341 Abs. 2 SGB III | [§ 341 SGB III](https://www.gesetze-im-internet.de/sgb_3/__341.html) |
| Health insurance 14.6% (14.0% reduced, used in the Vorsorgepauschale) | § 241, § 243 SGB V | [§ 241](https://www.gesetze-im-internet.de/sgb_5/__241.html), [§ 243](https://www.gesetze-im-internet.de/sgb_5/__243.html) |
| Average health supplementary rate 2.9% | § 242a Abs. 2 SGB V | [BMG notice, BAnz AT 10.11.2025 B7](https://www.bundesanzeiger.de/pub/publication/oUJYVk8GYRXybnb9Y4h/content/oUJYVk8GYRXybnb9Y4h/BAnz%20AT%2010.11.2025%20B7.pdf) |
| Care insurance 3.6% (since 2025-01-01), childless surcharge 0.6 points from age 23 | § 1 PBAV 2025, § 55 Abs. 3 SGB XI | [PBAV 2025](https://www.gesetze-im-internet.de/pbav_2025/__1.html), [§ 55 SGB XI](https://www.gesetze-im-internet.de/sgb_11/__55.html) |
| Health and care contribution ceiling 69,750 EUR | § 6 Abs. 7 SGB V | [SVBezGrV 2026](https://www.gesetze-im-internet.de/svbezgrv_2026/BJNR1160A0025.html) |
| BMF wage tax program flowchart 2026 (reference for payroll rounding) | BMF letter of 12 November 2025 | [Anlage 1 (PDF)](https://www.bundesfinanzministerium.de/Content/DE/Downloads/Steuern/Steuerarten/Lohnsteuer/Programmablaufplan/2025-11-12-PAP-2026-anlage-1.pdf?__blob=publicationFile&v=2) |

### Rent

The API uses an **asking rent** (flats advertised for new lettings) when one exists, because that is
what someone moving to the city pays, and the newest one first. The census of existing tenancies
stays as history and as the last fallback, labelled as such in the API and the panel. All figures
are net cold rent per m²: heating and service charges come on top. Checked on 2026-12-23.

**Asking rents**

| Region | EUR per m² | Period | Source |
| --- | --- | --- | --- |
| Munich | 23.70 | 2026 Q3 | GREIX |
| Frankfurt am Main | 17.90 | 2026 Q3 | GREIX |
| Hamburg | 16.50 | 2026 Q3 | GREIX |
| Stuttgart | 16.40 | 2026 Q3 | GREIX |
| Berlin | 15.80 | 2026 Q3 | GREIX |
| Potsdam | 15.00 | 2026 Q3 | GREIX |
| Heidelberg | 15.03 | 2024 | BBSR via [Bundestag Drucksache 21/2478](https://dserver.bundestag.de/btd/21/024/2102478.pdf) (40–100 m², new and existing buildings) |
| Germany (fallback) | 11.11 | 2025 | [BBSR, Wohnungsmieten](https://www.bbsr.bund.de/BBSR/DE/forschung/fachbeitraege/wohnen-immobilien/mieten-preise/mieten/wohnungsmieten.html) |
| Hagen | 7.00 | 2024 | [NRW.BANK Wohnungsmarktprofil Hagen 2025](https://www.nrwbank.de/.galleries/downloads/Research/wob/WMP/kreisfreie-staedte/NRW.BANK-Wohnungsmarktprofil-Hagen-2025.pdf) (median, re-lets) |
| Chemnitz | 6.30 | 2026 Q3 | GREIX |

GREIX is the rent index of the [Kiel Institute for the World Economy](https://www.kielinstitut.de/de/institut/forschungszentren/makrooekonomie/makrofinanzen/mietpreisindex/),
a publicly funded research institute, not a government body. Figures are the city levels in the
[2026 Q3 results](https://www.kielinstitut.de/fileadmin/Dateiverwaltung/IfW-Publications/fis-import/0ed55a67-12ea-4348-ae8a-3446d5024451-mietpreisindex_2026q3_de.pdf)
of 15 October 2026: quality-adjusted (hedonic) averages of advertised flats. The institute asks
every reuse to name the source: *Kiel Institut für Weltwirtschaft auf Basis der VALUE
Marktdatenbank*. It states no other licence terms. It is used because it is quarterly and covers
more of our cities than any official asking-rent series that is published as figures.

Cross-checks, also stored as older rows:

- **Berlin:** IBB Wohnungsmarktbericht 2025 gives a median asking rent of 15.78 for 2025
  ([summary](https://www.ibb.de/media/dokumente/publikationen/berliner-wohnungsmarkt/wohnungsmarktbericht/2025/ibb-wmb-2025-zusammenfassung_de.pdf)),
  against GREIX's 15.80.
- **Munich, Frankfurt, Stuttgart:** the BBSR's 2025 medians (revised series, re-lets of 30–130 m²)
  are 21.01, 16.64 and 16.02. GREIX is higher in Munich, partly because it is nine months newer.

The watcher checks the GREIX and BBSR pages, so a new quarter or year opens a review.

**Census of existing tenancies (last fallback)**

Average net cold rent of existing tenancies on census day, 15 May 2022, from the
[Destatis Census 2022 press release no. 45](https://www.destatis.de/DE/Presse/Pressemitteilungen/Zensus2022-Pressemitteilungen/PM_zenus2022_45.html)
(25 June 2024, as corrected: Munich 12.89, not 12.98). Old contracts pull this average far below
what a new contract costs: Berlin 7.67 against 15.80.

| Region | EUR per m² |
| --- | --- |
| Munich | 12.89 |
| Frankfurt am Main | 10.58 |
| Stuttgart | 10.39 |
| Heidelberg | 10.02 |
| Hamburg (city-state figure) | 9.16 |
| Potsdam | 7.85 |
| Berlin | 7.67 |
| Hagen | 5.39 |
| Chemnitz | 5.26 |
| Germany | 7.28 |

More cities can be added from the Census 2022 municipality tables
([Destatis](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Wohnen/_Grafik/_Interaktiv/nettokaltmieten.html)).
The flat sizes in the estimate (40 m² and 60 m²) are our own assumption.

### Typical pay (salary suggestion)

When an ad lists no salary, the extension suggests the typical pay for the job's occupation and
region. The figures are medians of gross monthly pay of full-time employees subject to social
insurance (core group) at their place of work on 31 December 2025, including one-off payments and
capped at the pension contribution ceiling, from the Federal Employment Agency's
[Analyse zur Entgeltstatistik 2025](https://statistik.arbeitsagentur.de/DE/Statischer-Content/Statistiken/Fachstatistiken/Beschaeftigung/Generische-Publikationen/Blickpunkt-Arbeitsmarkt-Analyse-zur-Entgeltstatistik.pdf?__blob=publicationFile&v=1)
(Blickpunkt Arbeitsmarkt, published October 2026; stored as valid from 2026-10-01).

| Figure | 25% quantile | Median | 75% quantile | Report |
| --- | --- | --- | --- | --- |
| Germany, KldB 2010 group 43 (IT and other ICT occupations) | 4,751 | 6,114 | 7,650 | Figure 6 |
| Germany, all occupations | 3,207 | 4,217 | 5,694 | Figure 12 |
| Each of the 16 states, all occupations | | | | Figure 12 |
| Munich, Stuttgart and Frankfurt am Main (city districts), all occupations | | | | Figure 13 |

How the suggestion is made (`apps/api/src/pay/typical-pay.ts`):

- The ISCO-08 group guessed from the title maps to a KldB 2010 occupation area. Our own mapping:
  ICT managers (133x), ICT professionals (25xx) and ICT technicians (35xx) are KldB 43. Other
  occupations get the median for all occupations, and the panel says so.
- The region is the most specific place in the ad's location with figures: the city, then its
  state, then Germany.
- Regional pay by occupation is published only in the interactive
  [Entgeltatlas](https://web.arbeitsagentur.de/entgeltatlas/), which has no download or open API.
  So outside Germany as a whole, the IT figure is **our own calculation**: the German IT median
  times the region's overall median divided by Germany's (for Munich, 6,114 × 5,600 / 4,217). The
  API returns `estimate: true` and the panel labels it "Estimated". If regional occupation
  figures are added as rows later, they are used directly.
- The annual value is the monthly median times 12, rounded to 100 euros.

The BA's [terms of use](https://www.arbeitsagentur.de/nutzungsbedingungen-entgeltatlas) allow
passing figures on with the source named, and own calculations when marked as such.

Not modelled yet: church tax, tax classes other than I, private health insurance, Saxony's care
insurance split, and allowances for children.

## 2027

The [Sozialversicherungsrechengrößen-Verordnung 2027](https://www.recht.bund.de/bgbl/1/2026/387/VO.html)
(BGBl. 2026 I Nr. 387, 18 December 2026; text as approved by the Bundesrat in
[Drucksache 576/26](https://dserver.bundestag.de/brd/2026/0576-26.pdf)) is in force from 1 January 2027.

| Value | Rule | 2027 value | Valid from | Source |
| --- | --- | --- | --- | --- |
| Pension contribution ceiling (BBG) | § 5 Abs. 1 Nr. 1 SVBezGrV 2027 | 106,200 EUR | 2027-01-01 | SVBezGrV 2027 |
| Blue Card, standard | 50% of BBG, § 18g Abs. 1 Satz 1 AufenthG | 53,100 EUR (derived) | 2027-01-01 | [§ 18g AufenthG](https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html) with SVBezGrV 2027 |
| Blue Card, reduced | 45.3% of BBG, § 18g Abs. 1 Satz 2 and Abs. 2 AufenthG | 48,108.60 EUR (derived) | 2027-01-01 | [§ 18g AufenthG](https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html) with SVBezGrV 2027 |
| Work permit by practical experience | 45% of BBG, § 6 BeschV | 47,790 EUR (derived) | 2027-01-01 | [§ 6 BeschV](https://www.gesetze-im-internet.de/beschv_2013/__6.html) with SVBezGrV 2027 |
| Health contribution ceiling | § 3 SVBezGrV 2027 (§ 223 Abs. 4 Satz 2 SGB V) | 76,500 EUR | 2027-01-01 | SVBezGrV 2027 |
| Average health supplementary rate | § 242a Abs. 2 SGB V | 2.9% | 2027-01-01 | [BMG press release, 30 October 2026](https://www.bundesgesundheitsministerium.de/presse/pressemitteilungen/zusatzbeitragssatz-gkv-2027-festgelegt.html) |

From 2027 the health contribution ceiling is set on its own (76,500 EUR) and no longer equals the
income limit under § 6 Abs. 7 SGB V (72,900 EUR).

The Interior Ministry's Blue Card notice for 2027 was not in the Federal Gazette on 2026-12-22, so
the Blue Card amounts are derived from the law's percentages, the same way the § 6 BeschV amount
always is. When the notice appears, switch those two rows' source to it; the amounts should not
change.

### Still open for 2027

Until these are settled, net pay for 2027 wages is an estimate on the 2026 income tax and care
insurance rules, with the 2027 contribution ceilings and the 2027 average health supplement. The
API marks it with `taxRulesYear: 2026`, `provisional: true` and a `provisionalNote`, and the
extension labels the figure as an estimate wherever it shows it.

- **Income tax tariff.** The Einkommensteuerreformgesetz 2027 (Bundestag Drucksache 21/8235) was
  not voted on by the Bundesrat on 18 December 2026; its next session is on 29 January 2027. Until
  then § 32a EStG keeps its 2026 values, but the reform may apply retroactively.
- **Care insurance.** The Pflegeneuordnungsgesetz passed the Bundestag on 11 December 2026 and
  changes the childless surcharge and the care contribution ceiling from 2027. It is not yet in the
  Federal Gazette, so the new values are not seeded.
