/**
 * Seed data: official sources and the thresholds derived from them.
 *
 * Rule for this file: every threshold names the source it comes from, its legal
 * basis and the date it is valid from. Checked on 2026-12-21; see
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
];

const PENSION_CEILING_2026 = '101400.00';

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
];
