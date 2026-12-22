import {
  EMPLOYEE_LUMP_SUM_EUR,
  SPECIAL_EXPENSES_LUMP_SUM_EUR,
  VORSORGE_UNEMPLOYMENT_CAP_EUR,
  incomeTax2026,
  solidaritySurchargeCents,
} from './tax-2026.js';

/** Sourced parameters from the database, in force on the evaluation date. */
export interface NetPayParameters {
  pensionCeilingCents: number;
  healthCeilingCents: number;
  /** Percent values, e.g. 18.6 */
  pensionRate: number;
  unemploymentRate: number;
  healthGeneralRate: number;
  healthReducedRate: number;
  healthSupplementRate: number;
  careRate: number;
  careChildlessSurcharge: number;
}

export interface NetPayInput {
  annualGrossCents: number;
  /** Childless employees from age 23 pay the care insurance surcharge. */
  childless: boolean;
  age: number;
  /** The insurer's own supplementary rate; defaults to the official average. */
  healthSupplementRate?: number;
}

export interface NetPayBreakdown {
  annualGrossCents: number;
  contributions: {
    pensionCents: number;
    unemploymentCents: number;
    healthCents: number;
    careCents: number;
    totalCents: number;
  };
  tax: {
    vorsorgepauschaleEur: number;
    taxableIncomeEur: number;
    incomeTaxCents: number;
    solidaritySurchargeCents: number;
    totalCents: number;
  };
  annualNetCents: number;
  monthlyNetCents: number;
  assumptions: string[];
}

const share = (baseCents: number, percent: number) => Math.round((baseCents * percent) / 100);

/**
 * Gross-to-net for an employee in tax class I with statutory health insurance and no church tax,
 * for 2026 wages. Follows § 39b Abs. 2 EStG on an annual basis; the BMF program flowchart works
 * per pay period with its own rounding, so results can differ by a few euros.
 */
export function calculateNetPay2026(input: NetPayInput, p: NetPayParameters): NetPayBreakdown {
  const gross = input.annualGrossCents;
  const pensionBase = Math.min(gross, p.pensionCeilingCents);
  const healthBase = Math.min(gross, p.healthCeilingCents);
  const supplement = input.healthSupplementRate ?? p.healthSupplementRate;
  const carePercent = p.careRate / 2 + (input.childless && input.age >= 23 ? p.careChildlessSurcharge : 0);

  // Employee contributions actually deducted from pay.
  const pension = share(pensionBase, p.pensionRate / 2);
  const unemployment = share(pensionBase, p.unemploymentRate / 2);
  const health = share(healthBase, (p.healthGeneralRate + supplement) / 2);
  const care = share(healthBase, carePercent);
  const contributionsTotal = pension + unemployment + health + care;

  // Vorsorgepauschale, § 39b Abs. 2 Satz 5 Nr. 3 EStG (parts a, b, c and e; d is private insurance).
  const partA = share(pensionBase, p.pensionRate / 2);
  const partB = share(healthBase, (p.healthReducedRate + supplement) / 2);
  const partC = care;
  const partE = Math.max(0, Math.min(unemployment, VORSORGE_UNEMPLOYMENT_CAP_EUR * 100 - (partB + partC)));
  const vorsorgepauschaleEur = Math.ceil((partA + partB + partC + partE) / 100);

  const taxableIncomeEur = Math.max(
    0,
    Math.floor(gross / 100) - EMPLOYEE_LUMP_SUM_EUR - SPECIAL_EXPENSES_LUMP_SUM_EUR - vorsorgepauschaleEur,
  );
  const incomeTaxEur = incomeTax2026(taxableIncomeEur);
  const incomeTaxCents = incomeTaxEur * 100;
  const soliCents = solidaritySurchargeCents(incomeTaxEur);
  const taxTotal = incomeTaxCents + soliCents;

  const annualNet = gross - contributionsTotal - taxTotal;

  return {
    annualGrossCents: gross,
    contributions: {
      pensionCents: pension,
      unemploymentCents: unemployment,
      healthCents: health,
      careCents: care,
      totalCents: contributionsTotal,
    },
    tax: {
      vorsorgepauschaleEur,
      taxableIncomeEur,
      incomeTaxCents,
      solidaritySurchargeCents: soliCents,
      totalCents: taxTotal,
    },
    annualNetCents: annualNet,
    monthlyNetCents: Math.round(annualNet / 12),
    assumptions: [
      'Tax class I (single), no church tax, no other income or allowances',
      'Statutory health insurance; care insurance at the national split (not Saxony)',
      `Health insurer supplementary rate ${supplement}%`,
      'Annual calculation; payroll per month can differ by a few euros due to rounding',
    ],
  };
}
