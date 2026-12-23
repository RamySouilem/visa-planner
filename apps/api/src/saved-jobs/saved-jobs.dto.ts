import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

/** The person's background, the same fields as the extension's Settings. */
export class JobProfileDto {
  @IsIn(['degree', 'vocational', 'none'])
  qualification: 'degree' | 'vocational' | 'none';

  @IsBoolean()
  degreeWithinLastThreeYears: boolean;

  @IsNumber()
  @Min(0)
  @Max(5)
  experienceYearsInLastFive: number;

  @IsNumber()
  @Min(0)
  @Max(7)
  itExperienceYearsInLastSeven: number;

  @IsInt()
  @Min(16)
  @Max(100)
  age: number;

  @IsBoolean()
  hasChildren: boolean;
}

export class SaveJobDto {
  /** The ad's canonical https URL; saving the same URL again updates the saved job. */
  @IsUrl({ protocols: ['https'], require_protocol: true, require_tld: true })
  @MaxLength(500)
  url: string;

  @IsIn(['linkedin', 'stepstone'])
  site: 'linkedin' | 'stepstone';

  @IsString()
  @MinLength(1)
  @MaxLength(300)
  title: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(10_000_000)
  annualSalaryEur: number;

  @IsOptional()
  @Matches(/^\d{1,4}$/, { message: 'isco08Code must be 1 to 4 digits' })
  isco08Code?: string;

  @ValidateNested()
  @Type(() => JobProfileDto)
  profile: JobProfileDto;
}

export class UpdateProfileDto {
  @ValidateNested()
  @Type(() => JobProfileDto)
  profile: JobProfileDto;
}

export class MarkAlertsReadDto {
  /** Alerts to mark as read; all of the caller's alerts when omitted. */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID('all', { each: true })
  ids?: string[];
}
