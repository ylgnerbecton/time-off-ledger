import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  MAX_DELTA_DAYS,
  MAX_REASON_LENGTH,
  MIN_DELTA_DAYS,
} from '../../common/constants/validation.constants';

export class AdjustMockHCMBalanceDTO {
  @ApiProperty({
    description:
      'Signed change applied to the HCM balance. Positive grants days, negative removes them.',
    minimum: MIN_DELTA_DAYS,
    maximum: MAX_DELTA_DAYS,
    example: 2,
  })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_DELTA_DAYS)
  @Max(MAX_DELTA_DAYS)
  deltaDays: number;

  @ApiPropertyOptional({
    description: 'Business reason for the external adjustment.',
    maxLength: MAX_REASON_LENGTH,
    example: 'Work anniversary bonus',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_REASON_LENGTH)
  reason?: string;
}
