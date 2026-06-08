import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
import {
  MAX_AVAILABLE_DAYS,
  MIN_AVAILABLE_DAYS,
} from '../../common/constants/validation.constants';

export class SetMockHCMBalanceDTO {
  @ApiProperty({
    description: 'Absolute number of available days held by HCM.',
    minimum: MIN_AVAILABLE_DAYS,
    maximum: MAX_AVAILABLE_DAYS,
    example: 10,
  })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_AVAILABLE_DAYS)
  @Max(MAX_AVAILABLE_DAYS)
  availableDays: number;
}
