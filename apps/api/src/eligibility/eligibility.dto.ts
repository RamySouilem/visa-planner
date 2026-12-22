import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class EligibilityRequestDto {
  /** Annual gross salary in euros, e.g. 52000 or 48500.50. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(10_000_000)
  annualSalaryEur: number;

  @IsIn(['degree', 'vocational', 'none'])
  qualification: 'degree' | 'vocational' | 'none';

  @IsOptional()
  @Matches(/^\d{1,4}$/, { message: 'isco08Code must be 1 to 4 digits' })
  isco08Code?: string;

  @IsOptional()
  @IsBoolean()
  degreeWithinLastThreeYears?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(5)
  experienceYearsInLastFive?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(7)
  itExperienceYearsInLastSeven?: number;

  @IsOptional()
  @IsInt()
  @Min(16)
  @Max(100)
  age?: number;

  @IsOptional()
  @IsBoolean()
  hasAdequatePensionProvision?: boolean;

  @IsOptional()
  @IsBoolean()
  employerHasCollectiveAgreement?: boolean;

  /** Evaluate with the thresholds in force on this date (YYYY-MM-DD). Defaults to today. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'on must be a date in YYYY-MM-DD format' })
  on?: string;
}
