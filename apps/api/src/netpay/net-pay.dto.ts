import { IsBoolean, IsInt, IsNumber, IsOptional, IsPositive, Matches, Max, Min } from 'class-validator';

export class NetPayRequestDto {
  /** Annual gross salary in euros. */
  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  @Max(10_000_000)
  annualSalaryEur: number;

  /** Defaults to false (childless), which is the common case for people relocating alone. */
  @IsOptional()
  @IsBoolean()
  hasChildren?: boolean;

  /** Defaults to 30; only used for the care insurance surcharge from age 23. */
  @IsOptional()
  @IsInt()
  @Min(16)
  @Max(100)
  age?: number;

  /** The health insurer's own supplementary rate in percent; defaults to the official average. */
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(10)
  healthSupplementRatePercent?: number;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'on must be a date in YYYY-MM-DD format' })
  on?: string;
}
