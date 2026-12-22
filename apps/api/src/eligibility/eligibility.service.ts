import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { toIsoDate } from '../common/dates.js';
import { evaluateGermany } from '../rules/evaluate.js';
import type { RouteResult, ThresholdCode, ThresholdSet } from '../rules/types.js';
import { ThresholdsService } from '../thresholds/thresholds.service.js';
import type { EligibilityRequestDto } from './eligibility.dto.js';

const REQUIRED: ThresholdCode[] = [
  'DE_PENSION_CEILING',
  'DE_BLUE_CARD_STANDARD',
  'DE_BLUE_CARD_REDUCED',
  'DE_BESCHV_6_EXPERIENCE',
];

export interface EligibilityResponse {
  country: 'DE';
  evaluatedOn: string;
  routes: RouteResult[];
  disclaimer: string;
}

@Injectable()
export class EligibilityService {
  constructor(private readonly thresholds: ThresholdsService) {}

  async evaluate(dto: EligibilityRequestDto, on: Date): Promise<EligibilityResponse> {
    const rows = await this.thresholds.findInForce({ country: 'DE', on });
    const set: Partial<ThresholdSet> = {};
    for (const row of rows) {
      if ((REQUIRED as string[]).includes(row.code)) {
        set[row.code as ThresholdCode] = {
          code: row.code,
          amountCents: Math.round(Number(row.amountEur) * 100),
          validFrom: row.validFrom,
          legalBasis: row.legalBasis,
          source: { key: row.source.key, url: row.source.url },
        };
      }
    }

    const missing = REQUIRED.filter((code) => !set[code]);
    if (missing.length > 0) {
      throw new UnprocessableEntityException(
        `No sourced thresholds in force on ${toIsoDate(on)} for: ${missing.join(', ')}`,
      );
    }

    const routes = evaluateGermany(
      {
        annualSalaryCents: Math.round(dto.annualSalaryEur * 100),
        qualification: dto.qualification,
        isco08Code: dto.isco08Code,
        degreeWithinLastThreeYears: dto.degreeWithinLastThreeYears,
        experienceYearsInLastFive: dto.experienceYearsInLastFive,
        itExperienceYearsInLastSeven: dto.itExperienceYearsInLastSeven,
        age: dto.age,
        hasAdequatePensionProvision: dto.hasAdequatePensionProvision,
        employerHasCollectiveAgreement: dto.employerHasCollectiveAgreement,
      },
      set as ThresholdSet,
    );

    return {
      country: 'DE',
      evaluatedOn: toIsoDate(on),
      routes,
      disclaimer:
        'An estimate to help you plan, not legal advice. The immigration authority and the Federal Employment Agency decide.',
    };
  }
}
