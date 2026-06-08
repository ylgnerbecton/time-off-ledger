import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  MAX_IDENTIFIER_LENGTH,
  MAX_REQUESTED_DAYS,
  MIN_REQUESTED_DAYS,
} from '../../common/constants/validation.constants';

export class CreateTimeOffRequestDTO {
  @ApiProperty({ example: 'emp-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_IDENTIFIER_LENGTH)
  employeeId: string;

  @ApiProperty({ example: 'loc-us' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_IDENTIFIER_LENGTH)
  locationId: string;

  @ApiProperty({ example: '2026-07-01' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ example: '2026-07-03' })
  @IsDateString()
  endDate: string;

  @ApiProperty({
    minimum: MIN_REQUESTED_DAYS,
    maximum: MAX_REQUESTED_DAYS,
    example: 3,
  })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_REQUESTED_DAYS)
  @Max(MAX_REQUESTED_DAYS)
  requestedDays: number;
}
