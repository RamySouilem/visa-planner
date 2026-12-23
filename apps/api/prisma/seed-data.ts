/**
 * Seed data: official sources and the thresholds derived from them.
 *
 * Rule for this file: every threshold names the source it comes from, its legal
 * basis and the date it is valid from. Checked on 2026-12-22; see
 * docs/data-sources.md at the repo root.
 */

export type SourceKind = 'LAW' | 'NOTICE' | 'STATISTIC' | 'TAX_ALGORITHM' | 'GUIDANCE';

export interface SeedSource {
  key: string;
  url: string;
  publisher: string;
  title: string;
  kind: SourceKind;
  language: string;
  watched: boolean;
}

export interface SeedThreshold {
  country: string;
  code: string;
  /** Euros as a decimal string, never a float. */
  amountEur: string;
  period: 'YEAR' | 'MONTH';
  validFrom: string;
  validTo: string | null;
  legalBasis: string;
  note: string | null;
  sourceKey: string;
}

export interface SeedContributionRate {
  country: string;
  code: string;
  /** Percent as a decimal string, e.g. "18.6". */
  ratePercent: string;
  validFrom: string;
  validTo: string | null;
  legalBasis: string;
  note: string | null;
  sourceKey: string;
}

export interface SeedRegion {
  slug: string;
  name: string;
  nameEn: string;
  kind: 'COUNTRY' | 'STATE' | 'CITY';
  country: string;
  /** The federal state a city lies in; omitted for states and the country. */
  parentSlug?: string;
}

export interface SeedRentStat {
  regionSlug: string;
  /** Euros per square metre as a decimal string. */
  eurPerM2: string;
  /** ASKING: flats advertised for new lettings. EXISTING: all current tenancies (census). */
  measure: 'ASKING' | 'EXISTING';
  referenceDate: string;
  validFrom: string;
  note: string | null;
  sourceKey: string;
}

export interface SeedPayStat {
  regionSlug: string;
  /** KldB 2010 occupation group code, or "ALL" for every occupation. */
  occupation: string;
  /** Euros per month as decimal strings. */
  medianEur: string;
  lowerQuartileEur: string | null;
  upperQuartileEur: string | null;
  referenceDate: string;
  validFrom: string;
  note: string | null;
  sourceKey: string;
}

export const sources: SeedSource[] = [
  {
    key: 'de-svbezgrv-2026',
    url: 'https://www.gesetze-im-internet.de/svbezgrv_2026/BJNR1160A0025.html',
    publisher: 'Federal Ministry of Justice (gesetze-im-internet.de)',
    title: 'Sozialversicherungsrechengrößen-Verordnung 2026',
    kind: 'LAW',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-svbezgrv-2027',
    url: 'https://www.recht.bund.de/bgbl/1/2026/387/VO.html',
    publisher: 'Federal Ministry of Justice (Bundesgesetzblatt, recht.bund.de)',
    title: 'Sozialversicherungsrechengrößen-Verordnung 2027 (BGBl. 2026 I Nr. 387 vom 18.12.2026)',
    kind: 'LAW',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-bmi-blue-card-2026',
    url: 'https://www.bundesanzeiger.de/pub/publication/REViP4bN6jVdpGxPaiQ/content/REViP4bN6jVdpGxPaiQ/BAnz%20AT%2018.12.2025%20B3.pdf',
    publisher: 'Federal Ministry of the Interior (Bundesanzeiger)',
    title:
      'Bekanntmachung zu § 18g des Aufenthaltsgesetzes über die Mindestgehälter für die Blaue Karte EU (BAnz AT 18.12.2025 B3)',
    kind: 'NOTICE',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-aufenthg-18g',
    url: 'https://www.gesetze-im-internet.de/aufenthg_2004/__18g.html',
    publisher: 'Federal Ministry of Justice (gesetze-im-internet.de)',
    title: '§ 18g AufenthG – Blaue Karte EU',
    kind: 'LAW',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-beschv-6',
    url: 'https://www.gesetze-im-internet.de/beschv_2013/__6.html',
    publisher: 'Federal Ministry of Justice (gesetze-im-internet.de)',
    title: '§ 6 BeschV – Beschäftigung bei ausgeprägter berufspraktischer Erfahrung',
    kind: 'LAW',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-sgb5-241',
    url: 'https://www.gesetze-im-internet.de/sgb_5/__241.html',
    publisher: 'Federal Ministry of Justice (gesetze-im-internet.de)',
    title: '§ 241 SGB V – Allgemeiner Beitragssatz',
    kind: 'LAW',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-sgb5-243',
    url: 'https://www.gesetze-im-internet.de/sgb_5/__243.html',
    publisher: 'Federal Ministry of Justice (gesetze-im-internet.de)',
    title: '§ 243 SGB V – Ermäßigter Beitragssatz',
    kind: 'LAW',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-bmg-zusatzbeitrag-2026',
    url: 'https://www.bundesanzeiger.de/pub/publication/oUJYVk8GYRXybnb9Y4h/content/oUJYVk8GYRXybnb9Y4h/BAnz%20AT%2010.11.2025%20B7.pdf',
    publisher: 'Federal Ministry of Health (Bundesanzeiger)',
    title:
      'Bekanntmachung des durchschnittlichen Zusatzbeitragssatzes nach § 242a Absatz 2 SGB V für das Jahr 2026 (BAnz AT 10.11.2025 B7)',
    kind: 'NOTICE',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-bmg-zusatzbeitrag-2027',
    url: 'https://www.bundesgesundheitsministerium.de/presse/pressemitteilungen/zusatzbeitragssatz-gkv-2027-festgelegt.html',
    publisher: 'Federal Ministry of Health',
    title: 'BMG legt durchschnittlichen Zusatzbeitragssatz auf 2,9 Prozent fest (press release, 30 October 2026)',
    kind: 'NOTICE',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-drv-beitragssatz',
    url: 'https://www.deutsche-rentenversicherung.de/DRV/DE/Experten/Arbeitgeber-und-Steuerberater/summa-summarum/Lexikon/B/beitragssatz.html',
    publisher: 'Deutsche Rentenversicherung',
    title: 'Beitragssatz (allgemeine Rentenversicherung)',
    kind: 'GUIDANCE',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-sgb3-341',
    url: 'https://www.gesetze-im-internet.de/sgb_3/__341.html',
    publisher: 'Federal Ministry of Justice (gesetze-im-internet.de)',
    title: '§ 341 SGB III – Beitragssatz und Beitragsbemessung',
    kind: 'LAW',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-pbav-2025',
    url: 'https://www.gesetze-im-internet.de/pbav_2025/__1.html',
    publisher: 'Federal Ministry of Justice (gesetze-im-internet.de)',
    title: 'Pflegeversicherungs-Beitragssatzanpassungsverordnung 2025, § 1',
    kind: 'LAW',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-destatis-census-2022-rents',
    url: 'https://www.destatis.de/DE/Presse/Pressemitteilungen/Zensus2022-Pressemitteilungen/PM_zenus2022_45.html',
    publisher: 'Federal Statistical Office (Destatis)',
    title: 'Zensus 2022: Drei Viertel aller Wohnungen mit Gas oder Öl beheizt (press release no. 45, 25 June 2024, corrected)',
    kind: 'STATISTIC',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-greix-rents-2026q3',
    url: 'https://www.kielinstitut.de/fileadmin/Dateiverwaltung/IfW-Publications/fis-import/0ed55a67-12ea-4348-ae8a-3446d5024451-mietpreisindex_2026q3_de.pdf',
    publisher: 'Kiel Institute for the World Economy (IfW Kiel), a research institute; data: VALUE Marktdatenbank',
    title: 'GREIX Mietpreisindex: Ergebnisse für 2026 Q3 (15 October 2026)',
    kind: 'STATISTIC',
    language: 'de',
    watched: false,
  },
  {
    // The page that links each new quarter and the Excel download; a change means a new release.
    key: 'de-greix-rents-page',
    url: 'https://www.kielinstitut.de/de/institut/forschungszentren/makrooekonomie/makrofinanzen/mietpreisindex/',
    publisher: 'Kiel Institute for the World Economy (IfW Kiel), a research institute; data: VALUE Marktdatenbank',
    title: 'GREIX Mietpreisindex',
    kind: 'STATISTIC',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-bbsr-wohnungsmieten-2025',
    url: 'https://www.bbsr.bund.de/BBSR/DE/forschung/fachbeitraege/wohnen-immobilien/mieten-preise/mieten/wohnungsmieten.html',
    publisher: 'Federal Institute for Research on Building, Urban Affairs and Spatial Development (BBSR)',
    title: 'Fachbeitrag Wohnungsmieten: Angebotsmieten 2025 (revised series, 10 June 2026)',
    kind: 'STATISTIC',
    language: 'de',
    watched: true,
  },
  {
    key: 'de-bundestag-21-2478',
    url: 'https://dserver.bundestag.de/btd/21/024/2102478.pdf',
    publisher: 'Federal Government (Deutscher Bundestag, Drucksache 21/2478); data: BBSR-Wohnungsmarktbeobachtung',
    title: 'Antwort der Bundesregierung: Entwicklung von Miet- und Wohnkosten in Baden-Württemberg (29 October 2025)',
    kind: 'STATISTIC',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-ibb-wmb-2025',
    url: 'https://www.ibb.de/media/dokumente/publikationen/berliner-wohnungsmarkt/wohnungsmarktbericht/2025/ibb-wmb-2025-zusammenfassung_de.pdf',
    publisher: 'Investitionsbank Berlin (IBB), the state development bank of Berlin',
    title: 'IBB Wohnungsmarktbericht 2025, summary (March 2026)',
    kind: 'STATISTIC',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-nrwbank-wmp-hagen-2025',
    url: 'https://www.nrwbank.de/.galleries/downloads/Research/wob/WMP/kreisfreie-staedte/NRW.BANK-Wohnungsmarktprofil-Hagen-2025.pdf',
    publisher: 'NRW.BANK, the state development bank of North Rhine-Westphalia',
    title: 'Wohnungsmarktprofil Hagen 2025 (February 2026)',
    kind: 'STATISTIC',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-ba-entgeltstatistik-2025',
    url: 'https://statistik.arbeitsagentur.de/DE/Statischer-Content/Statistiken/Fachstatistiken/Beschaeftigung/Generische-Publikationen/Blickpunkt-Arbeitsmarkt-Analyse-zur-Entgeltstatistik.pdf?__blob=publicationFile&v=1',
    publisher: 'Federal Employment Agency, Statistics (Statistik der Bundesagentur für Arbeit)',
    title: 'Blickpunkt Arbeitsmarkt: Analyse zur Entgeltstatistik 2025 (October 2026), figures 6, 12 and 13',
    kind: 'STATISTIC',
    language: 'de',
    watched: false,
  },
  {
    key: 'de-sgb11-55',
    url: 'https://www.gesetze-im-internet.de/sgb_11/__55.html',
    publisher: 'Federal Ministry of Justice (gesetze-im-internet.de)',
    title: '§ 55 SGB XI – Beitragssatz, Beitragsbemessungsgrenze',
    kind: 'LAW',
    language: 'de',
    watched: true,
  },
];

const PENSION_CEILING_2026 = '101400.00';
const PENSION_CEILING_2027 = '106200.00';

export const thresholds: SeedThreshold[] = [
  {
    country: 'DE',
    code: 'DE_PENSION_CEILING',
    amountEur: PENSION_CEILING_2026,
    period: 'YEAR',
    validFrom: '2026-01-01',
    validTo: '2027-01-01',
    legalBasis: '§ 4 Sozialversicherungsrechengrößen-Verordnung 2026',
    note: 'Annual contribution ceiling of the general pension insurance (Beitragsbemessungsgrenze)',
    sourceKey: 'de-svbezgrv-2026',
  },
  {
    country: 'DE',
    code: 'DE_BLUE_CARD_STANDARD',
    amountEur: '50700.00',
    period: 'YEAR',
    validFrom: '2026-01-01',
    validTo: '2027-01-01',
    legalBasis: '§ 18g Abs. 1 Satz 1 AufenthG',
    note: '50% of the 2026 pension contribution ceiling, as published by the Federal Ministry of the Interior',
    sourceKey: 'de-bmi-blue-card-2026',
  },
  {
    country: 'DE',
    code: 'DE_BLUE_CARD_REDUCED',
    amountEur: '45934.20',
    period: 'YEAR',
    validFrom: '2026-01-01',
    validTo: '2027-01-01',
    legalBasis: '§ 18g Abs. 1 Satz 2 und Abs. 2 AufenthG',
    note: '45.3% of the 2026 pension contribution ceiling: shortage occupations, recent graduates, IT specialists without a degree',
    sourceKey: 'de-bmi-blue-card-2026',
  },
  {
    country: 'DE',
    code: 'DE_BESCHV_6_EXPERIENCE',
    amountEur: '45630.00',
    period: 'YEAR',
    validFrom: '2026-01-01',
    validTo: '2027-01-01',
    legalBasis: '§ 6 Abs. 1 Satz 1 Nr. 2 BeschV',
    note: 'Derived: 45% of the 2026 pension contribution ceiling (101,400 EUR). Not required if the employer is bound by a collective agreement',
    sourceKey: 'de-beschv-6',
  },
  {
    country: 'DE',
    code: 'DE_HEALTH_CEILING',
    amountEur: '69750.00',
    period: 'YEAR',
    validFrom: '2026-01-01',
    validTo: '2027-01-01',
    legalBasis: '§ 6 Abs. 7 SGB V, Sozialversicherungsrechengrößen-Verordnung 2026',
    note: 'Contribution ceiling for health and long-term care insurance (equals the income limit under § 6 Abs. 7 SGB V)',
    sourceKey: 'de-svbezgrv-2026',
  },

  // 2027. The ordinance is in force from 2027-01-01. The Blue Card and § 6 BeschV amounts are
  // derived from its pension ceiling with the percentages in the law, because the Interior
  // Ministry's 2027 notice is not in the Federal Gazette yet (checked 2026-12-22).
  {
    country: 'DE',
    code: 'DE_PENSION_CEILING',
    amountEur: PENSION_CEILING_2027,
    period: 'YEAR',
    validFrom: '2027-01-01',
    validTo: '2028-01-01',
    legalBasis: '§ 5 Abs. 1 Nr. 1 Sozialversicherungsrechengrößen-Verordnung 2027',
    note: 'Annual contribution ceiling of the general pension insurance (Beitragsbemessungsgrenze)',
    sourceKey: 'de-svbezgrv-2027',
  },
  {
    country: 'DE',
    code: 'DE_BLUE_CARD_STANDARD',
    amountEur: '53100.00',
    period: 'YEAR',
    validFrom: '2027-01-01',
    validTo: '2028-01-01',
    legalBasis: '§ 18g Abs. 1 Satz 1 AufenthG',
    note: 'Derived: 50% of the 2027 pension contribution ceiling (106,200 EUR, SVBezGrV 2027). The Interior Ministry notice for 2027 is not published yet',
    sourceKey: 'de-aufenthg-18g',
  },
  {
    country: 'DE',
    code: 'DE_BLUE_CARD_REDUCED',
    amountEur: '48108.60',
    period: 'YEAR',
    validFrom: '2027-01-01',
    validTo: '2028-01-01',
    legalBasis: '§ 18g Abs. 1 Satz 2 und Abs. 2 AufenthG',
    note: 'Derived: 45.3% of the 2027 pension contribution ceiling (106,200 EUR, SVBezGrV 2027): shortage occupations, recent graduates, IT specialists without a degree. The Interior Ministry notice for 2027 is not published yet',
    sourceKey: 'de-aufenthg-18g',
  },
  {
    country: 'DE',
    code: 'DE_BESCHV_6_EXPERIENCE',
    amountEur: '47790.00',
    period: 'YEAR',
    validFrom: '2027-01-01',
    validTo: '2028-01-01',
    legalBasis: '§ 6 Abs. 1 Satz 1 Nr. 2 BeschV',
    note: 'Derived: 45% of the 2027 pension contribution ceiling (106,200 EUR, SVBezGrV 2027). Not required if the employer is bound by a collective agreement',
    sourceKey: 'de-beschv-6',
  },
  {
    country: 'DE',
    code: 'DE_HEALTH_CEILING',
    amountEur: '76500.00',
    period: 'YEAR',
    validFrom: '2027-01-01',
    validTo: '2028-01-01',
    legalBasis: '§ 3 Sozialversicherungsrechengrößen-Verordnung 2027 (§ 223 Abs. 4 Satz 2 SGB V)',
    note: 'Contribution ceiling for health insurance. From 2027 it is set on its own and no longer equals the income limit under § 6 Abs. 7 SGB V (72,900 EUR)',
    sourceKey: 'de-svbezgrv-2027',
  },
];

/**
 * Contribution rates (employee and employer together). Rates set in a law without an end date
 * are stored as in force from 2026-01-01, the first year this app covers; earlier history is
 * not loaded.
 */
export const contributionRates: SeedContributionRate[] = [
  {
    country: 'DE',
    code: 'DE_PENSION',
    ratePercent: '18.6',
    validFrom: '2026-01-01',
    validTo: null,
    legalBasis: 'Beitragssatz allgemeine Rentenversicherung',
    note: 'Unchanged since 2018 according to Deutsche Rentenversicherung',
    sourceKey: 'de-drv-beitragssatz',
  },
  {
    country: 'DE',
    code: 'DE_UNEMPLOYMENT',
    ratePercent: '2.6',
    validFrom: '2026-01-01',
    validTo: null,
    legalBasis: '§ 341 Abs. 2 SGB III',
    note: null,
    sourceKey: 'de-sgb3-341',
  },
  {
    country: 'DE',
    code: 'DE_HEALTH_GENERAL',
    ratePercent: '14.6',
    validFrom: '2026-01-01',
    validTo: null,
    legalBasis: '§ 241 SGB V',
    note: 'Used for the contribution actually paid',
    sourceKey: 'de-sgb5-241',
  },
  {
    country: 'DE',
    code: 'DE_HEALTH_REDUCED',
    ratePercent: '14.0',
    validFrom: '2026-01-01',
    validTo: null,
    legalBasis: '§ 243 SGB V',
    note: 'Used for the health part of the wage tax Vorsorgepauschale (§ 39b Abs. 2 Satz 5 Nr. 3 Buchst. b EStG)',
    sourceKey: 'de-sgb5-243',
  },
  {
    country: 'DE',
    code: 'DE_HEALTH_AVG_SUPPLEMENT',
    ratePercent: '2.9',
    validFrom: '2026-01-01',
    validTo: '2027-01-01',
    legalBasis: '§ 242a Abs. 2 SGB V',
    note: 'Average supplementary rate; each health insurer sets its own',
    sourceKey: 'de-bmg-zusatzbeitrag-2026',
  },
  {
    country: 'DE',
    code: 'DE_HEALTH_AVG_SUPPLEMENT',
    ratePercent: '2.9',
    validFrom: '2027-01-01',
    validTo: '2028-01-01',
    legalBasis: '§ 242a Abs. 2 SGB V',
    note: 'Average supplementary rate; each health insurer sets its own',
    sourceKey: 'de-bmg-zusatzbeitrag-2027',
  },
  {
    country: 'DE',
    code: 'DE_CARE',
    ratePercent: '3.6',
    validFrom: '2025-01-01',
    validTo: null,
    legalBasis: '§ 1 Abs. 1 PBAV 2025',
    note: 'Split half and half, except in Saxony (not modelled yet)',
    sourceKey: 'de-pbav-2025',
  },
  {
    country: 'DE',
    code: 'DE_CARE_CHILDLESS_SURCHARGE',
    ratePercent: '0.6',
    validFrom: '2026-01-01',
    validTo: null,
    legalBasis: '§ 55 Abs. 3 Satz 1 SGB XI',
    note: 'Paid by the employee alone, from the month after turning 23, if childless',
    sourceKey: 'de-sgb11-55',
  },
];

const CENSUS_DAY = '2022-05-15';
const CENSUS_RENTS_PUBLISHED = '2024-06-25';
const CENSUS_NOTE =
  'Average net cold rent of existing tenancies on census day; new contracts are usually higher';

export const regions: SeedRegion[] = [
  { slug: 'germany', name: 'Deutschland', nameEn: 'Germany', kind: 'COUNTRY', country: 'DE' },
  // Federal states. Hamburg, Berlin and Bremen are city-states: one row each serves as both.
  { slug: 'baden-wuerttemberg', name: 'Baden-Württemberg', nameEn: 'Baden-Württemberg', kind: 'STATE', country: 'DE' },
  { slug: 'bavaria', name: 'Bayern', nameEn: 'Bavaria', kind: 'STATE', country: 'DE' },
  { slug: 'brandenburg', name: 'Brandenburg', nameEn: 'Brandenburg', kind: 'STATE', country: 'DE' },
  { slug: 'bremen', name: 'Bremen', nameEn: 'Bremen', kind: 'STATE', country: 'DE' },
  { slug: 'hamburg', name: 'Hamburg', nameEn: 'Hamburg', kind: 'STATE', country: 'DE' },
  { slug: 'hesse', name: 'Hessen', nameEn: 'Hesse', kind: 'STATE', country: 'DE' },
  { slug: 'mecklenburg-vorpommern', name: 'Mecklenburg-Vorpommern', nameEn: 'Mecklenburg-Western Pomerania', kind: 'STATE', country: 'DE' },
  { slug: 'lower-saxony', name: 'Niedersachsen', nameEn: 'Lower Saxony', kind: 'STATE', country: 'DE' },
  { slug: 'north-rhine-westphalia', name: 'Nordrhein-Westfalen', nameEn: 'North Rhine-Westphalia', kind: 'STATE', country: 'DE' },
  { slug: 'rhineland-palatinate', name: 'Rheinland-Pfalz', nameEn: 'Rhineland-Palatinate', kind: 'STATE', country: 'DE' },
  { slug: 'saarland', name: 'Saarland', nameEn: 'Saarland', kind: 'STATE', country: 'DE' },
  { slug: 'saxony', name: 'Sachsen', nameEn: 'Saxony', kind: 'STATE', country: 'DE' },
  { slug: 'saxony-anhalt', name: 'Sachsen-Anhalt', nameEn: 'Saxony-Anhalt', kind: 'STATE', country: 'DE' },
  { slug: 'schleswig-holstein', name: 'Schleswig-Holstein', nameEn: 'Schleswig-Holstein', kind: 'STATE', country: 'DE' },
  { slug: 'thuringia', name: 'Thüringen', nameEn: 'Thuringia', kind: 'STATE', country: 'DE' },
  { slug: 'berlin', name: 'Berlin', nameEn: 'Berlin', kind: 'CITY', country: 'DE' },
  { slug: 'munich', name: 'München', nameEn: 'Munich', kind: 'CITY', country: 'DE', parentSlug: 'bavaria' },
  { slug: 'frankfurt', name: 'Frankfurt am Main', nameEn: 'Frankfurt', kind: 'CITY', country: 'DE', parentSlug: 'hesse' },
  { slug: 'stuttgart', name: 'Stuttgart', nameEn: 'Stuttgart', kind: 'CITY', country: 'DE', parentSlug: 'baden-wuerttemberg' },
  { slug: 'heidelberg', name: 'Heidelberg', nameEn: 'Heidelberg', kind: 'CITY', country: 'DE', parentSlug: 'baden-wuerttemberg' },
  { slug: 'potsdam', name: 'Potsdam', nameEn: 'Potsdam', kind: 'CITY', country: 'DE', parentSlug: 'brandenburg' },
  { slug: 'hagen', name: 'Hagen', nameEn: 'Hagen', kind: 'CITY', country: 'DE', parentSlug: 'north-rhine-westphalia' },
  { slug: 'chemnitz', name: 'Chemnitz', nameEn: 'Chemnitz', kind: 'CITY', country: 'DE', parentSlug: 'saxony' },
];

const census = (regionSlug: string, eurPerM2: string, note: string = CENSUS_NOTE): SeedRentStat => ({
  regionSlug,
  eurPerM2,
  measure: 'EXISTING',
  referenceDate: CENSUS_DAY,
  validFrom: CENSUS_RENTS_PUBLISHED,
  note,
  sourceKey: 'de-destatis-census-2022-rents',
});

/** GREIX 2026 Q3: the quarter's last day, and the day the results came out. */
const GREIX_QUARTER_END = '2026-09-30';
const GREIX_PUBLISHED = '2026-10-15';
const GREIX_NOTE =
  'Average asking net cold rent of advertised flats in 2026 Q3, quality-adjusted (hedonic). ' +
  'Source: Kiel Institut für Weltwirtschaft auf Basis der VALUE Marktdatenbank';

const greix = (regionSlug: string, eurPerM2: string, note: string = GREIX_NOTE): SeedRentStat => ({
  regionSlug,
  eurPerM2,
  measure: 'ASKING',
  referenceDate: GREIX_QUARTER_END,
  validFrom: GREIX_PUBLISHED,
  note,
  sourceKey: 'de-greix-rents-2026q3',
});

const BBSR_NOTE =
  'Median asking net cold rent of advertised re-let flats of 30–130 m² in existing buildings, 2025 (BBSR, IDN ImmoDaten)';

const bbsr2025 = (regionSlug: string, eurPerM2: string, note: string = BBSR_NOTE): SeedRentStat => ({
  regionSlug,
  eurPerM2,
  measure: 'ASKING',
  referenceDate: '2025-12-31',
  validFrom: '2026-06-10',
  note,
  sourceKey: 'de-bbsr-wohnungsmieten-2025',
});

/**
 * Asking rents (what a newcomer pays) come first in the API; the census of existing tenancies
 * stays as history and as the last fallback. The API picks the asking rent with the latest
 * reference date. Checked on 2026-12-23; see docs/data-sources.md.
 *
 * - GREIX 2026 Q3 levels, as printed in the results PDF (one decimal). It covers Munich,
 *   Frankfurt, Hamburg, Stuttgart, Berlin, Potsdam and Chemnitz, not Heidelberg or Hagen.
 * - BBSR 2025 (revised series) for Germany and the three cities the BBSR names, as a cross-check.
 * - IBB 2025 for Berlin, a second source: 15.78 against GREIX's 15.80.
 * - Heidelberg and Hagen: the newest official asking rents found, both for 2024.
 * - Census 2022 as printed in the Destatis press release (Munich as corrected: 12.89, not 12.98).
 */
export const rentStats: SeedRentStat[] = [
  greix('munich', '23.70'),
  greix('frankfurt', '17.90'),
  greix('hamburg', '16.50'),
  greix('stuttgart', '16.40'),
  greix('berlin', '15.80'),
  greix('potsdam', '15.00'),
  greix('chemnitz', '6.30'),

  bbsr2025('germany', '11.11', 'Average asking net cold rent of advertised re-let flats in Germany, 2025 (BBSR, IDN ImmoDaten)'),
  bbsr2025('munich', '21.01'),
  bbsr2025('frankfurt', '16.64'),
  bbsr2025('stuttgart', '16.02'),
  {
    regionSlug: 'berlin',
    eurPerM2: '15.78',
    measure: 'ASKING',
    referenceDate: '2025-12-31',
    validFrom: '2026-03-06',
    note: 'Median asking net cold rent of advertised flats in Berlin, 2025 (IBB, VALUE Marktdatenbank)',
    sourceKey: 'de-ibb-wmb-2025',
  },
  {
    regionSlug: 'heidelberg',
    eurPerM2: '15.03',
    measure: 'ASKING',
    referenceDate: '2024-12-31',
    validFrom: '2025-10-29',
    note:
      'Asking net cold rent of advertised flats of 40–100 m² (new and existing buildings), 2024, ' +
      'BBSR-Wohnungsmarktbeobachtung as given by the Federal Government',
    sourceKey: 'de-bundestag-21-2478',
  },
  {
    regionSlug: 'hagen',
    eurPerM2: '7.00',
    measure: 'ASKING',
    referenceDate: '2024-12-31',
    // The report gives only the month ("Februar 2026"), so the first of it.
    validFrom: '2026-02-01',
    note: 'Median asking net cold rent of re-let flats in existing buildings, 2024 (NRW.BANK, empirica/VALUE)',
    sourceKey: 'de-nrwbank-wmp-hagen-2025',
  },

  census('germany', '7.28'),
  census('hamburg', '9.16', `${CENSUS_NOTE}. Hamburg is a city-state; this is the state figure`),
  census('munich', '12.89'),
  census('frankfurt', '10.58'),
  census('stuttgart', '10.39'),
  census('heidelberg', '10.02'),
  census('potsdam', '7.85'),
  census('berlin', '7.67'),
  census('hagen', '5.39'),
  census('chemnitz', '5.26'),
];

const PAY_REFERENCE_DATE = '2025-12-31';
/** The report gives only the month ("Veröffentlichung: Oktober 2026"), so the first of it. */
const PAY_PUBLISHED = '2026-10-01';
const PAY_NOTE =
  'Median gross monthly pay of full-time employees subject to social insurance (core group) at their place of work, ' +
  'including one-off payments, up to the pension contribution ceiling';

const ba = (
  regionSlug: string,
  occupation: string,
  [lowerQuartileEur, medianEur, upperQuartileEur]: [string, string, string],
  note: string = PAY_NOTE,
): SeedPayStat => ({
  regionSlug,
  occupation,
  medianEur,
  lowerQuartileEur,
  upperQuartileEur,
  referenceDate: PAY_REFERENCE_DATE,
  validFrom: PAY_PUBLISHED,
  note,
  sourceKey: 'de-ba-entgeltstatistik-2025',
});

/**
 * Quartiles and medians as printed in the BA report (25% quantile, median, 75% quantile, in euros
 * per month). Figure 6: occupation groups, Germany. Figure 12: Germany and the states. Figure 13:
 * the ten districts with the highest medians, of which three cities are in our region list.
 * Regional pay by occupation exists only in the interactive Entgeltatlas, which has no download.
 */
export const payStats: SeedPayStat[] = [
  ba('germany', '43', ['4751.00', '6114.00', '7650.00'], `${PAY_NOTE}. KldB 2010 group 43: IT and other ICT occupations`),
  ba('germany', 'ALL', ['3207.00', '4217.00', '5694.00']),
  ba('hamburg', 'ALL', ['3557.00', '4768.00', '6633.00']),
  ba('baden-wuerttemberg', 'ALL', ['3458.00', '4546.00', '6177.00']),
  ba('hesse', 'ALL', ['3394.00', '4530.00', '6303.00']),
  ba('berlin', 'ALL', ['3332.00', '4459.00', '6146.00']),
  ba('bremen', 'ALL', ['3315.00', '4392.00', '5902.00']),
  ba('bavaria', 'ALL', ['3333.00', '4363.00', '5996.00']),
  ba('north-rhine-westphalia', 'ALL', ['3241.00', '4231.00', '5630.00']),
  ba('saarland', 'ALL', ['3188.00', '4149.00', '5254.00']),
  ba('rhineland-palatinate', 'ALL', ['3178.00', '4124.00', '5417.00']),
  ba('lower-saxony', 'ALL', ['3107.00', '4029.00', '5296.00']),
  ba('schleswig-holstein', 'ALL', ['3085.00', '3935.00', '5107.00']),
  ba('brandenburg', 'ALL', ['2841.00', '3613.00', '4716.00']),
  ba('saxony', 'ALL', ['2830.00', '3588.00', '4799.00']),
  ba('saxony-anhalt', 'ALL', ['2838.00', '3563.00', '4592.00']),
  ba('thuringia', 'ALL', ['2812.00', '3508.00', '4512.00']),
  ba('mecklenburg-vorpommern', 'ALL', ['2793.00', '3497.00', '4547.00']),
  ba('munich', 'ALL', ['4113.00', '5600.00', '7791.00'], `${PAY_NOTE}. City of Munich (09162), not the district around it`),
  ba('stuttgart', 'ALL', ['4098.00', '5551.00', '7441.00']),
  ba('frankfurt', 'ALL', ['3961.00', '5469.00', '7554.00']),
];
