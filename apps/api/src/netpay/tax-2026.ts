/**
 * Income tax law for 2026, as written in the statutes. These are formulas and fixed amounts of the
 * law itself, kept next to their citations; rates and ceilings that change by notice come from the
 * database instead.
 */

/**
 * § 32a Abs. 1 EStG, from the assessment period 2026.
 * Source: https://www.gesetze-im-internet.de/estg/__32a.html
 * Input and output are whole euros; the tax is rounded down to the full euro.
 */
export function incomeTax2026(taxableIncomeEur: number): number {
  const x = Math.floor(taxableIncomeEur);
  let tax: number;
  if (x <= 12_348) {
    tax = 0;
  } else if (x <= 17_799) {
    const y = (x - 12_348) / 10_000;
    tax = (914.51 * y + 1_400) * y;
  } else if (x <= 69_878) {
    const z = (x - 17_799) / 10_000;
    tax = (173.1 * z + 2_397) * z + 1_034.87;
  } else if (x <= 277_825) {
    tax = 0.42 * x - 11_135.63;
  } else {
    tax = 0.45 * x - 19_470.38;
  }
  return Math.floor(tax);
}

/** § 9a Satz 1 Nr. 1 Buchst. a EStG: employee lump sum for work expenses. */
export const EMPLOYEE_LUMP_SUM_EUR = 1_230;

/** § 10c EStG: lump sum for special expenses. */
export const SPECIAL_EXPENSES_LUMP_SUM_EUR = 36;

/**
 * § 39b Abs. 2 Satz 5 Nr. 3 Buchst. e EStG: the unemployment insurance part of the
 * Vorsorgepauschale counts only while it and parts b to d together stay within 1,900 EUR.
 * Source: https://www.gesetze-im-internet.de/estg/__39b.html
 */
export const VORSORGE_UNEMPLOYMENT_CAP_EUR = 1_900;

/**
 * § 3 Abs. 3 Satz 1 Nr. 2 SolZG: no surcharge while the income tax is at most 20,350 EUR
 * (single assessment). https://www.gesetze-im-internet.de/solzg_1995/__3.html
 * § 4 SolZG: 5.5 percent, but not more than 11.9 percent of the amount above that limit.
 * https://www.gesetze-im-internet.de/solzg_1995/__4.html
 */
export function solidaritySurchargeCents(incomeTaxEur: number): number {
  const exemptionLimitEur = 20_350;
  if (incomeTaxEur <= exemptionLimitEur) {
    return 0;
  }
  const full = incomeTaxEur * 5.5;
  const capped = (incomeTaxEur - exemptionLimitEur) * 11.9;
  return Math.floor(Math.min(full, capped));
}
