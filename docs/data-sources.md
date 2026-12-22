# Data sources (Germany)

Rule for this project: no number goes into the code or the database without an official source and
a valid-from date. This page lists the sources used for V1. Last checked: 2026-12-21.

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

Average net cold rent per square metre of existing tenancies on census day, 15 May 2022, from the
[Destatis Census 2022 press release no. 45](https://www.destatis.de/DE/Presse/Pressemitteilungen/Zensus2022-Pressemitteilungen/PM_zenus2022_45.html)
(25 June 2024, as corrected: Munich 12.89, not 12.98). New contracts are usually well above these
averages, and the API says so.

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
| Germany (fallback for other cities) | 7.28 |

More cities can be added from the Census 2022 municipality tables
([Destatis](https://www.destatis.de/DE/Themen/Gesellschaft-Umwelt/Wohnen/_Grafik/_Interaktiv/nettokaltmieten.html)).
The flat sizes in the estimate (40 m² and 60 m²) are our own assumption.

Not modelled yet: church tax, tax classes other than I, private health insurance, Saxony's care
insurance split, and allowances for children.

## Pending: 2027

The 2027 ordinance raises the BBG to 106,200 EUR, which would give 53,100 EUR (standard) and
48,108.60 EUR (reduced) for the Blue Card. As of 2026-12-21 the Interior Ministry notice for 2027 is
not yet in the Federal Gazette, so these values are not seeded. The watcher only sees changes to
pages it already knows, and a new Federal Gazette notice has no predictable URL, so this one is
checked by hand.

## Explanations for users

[Make it in Germany](https://www.make-it-in-germany.com/en/) (the federal government's portal) is
used for plain-English explanations only, never as the source of a number.
