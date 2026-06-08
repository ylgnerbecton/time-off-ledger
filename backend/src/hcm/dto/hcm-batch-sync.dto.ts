import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  MAX_AVAILABLE_DAYS,
  MAX_BATCH_SIZE,
  MAX_IDENTIFIER_LENGTH,
  MIN_AVAILABLE_DAYS,
} from '../../common/constants/validation.constants';

export class HCMBatchBalanceItemDTO {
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

  @ApiProperty({
    minimum: MIN_AVAILABLE_DAYS,
    maximum: MAX_AVAILABLE_DAYS,
    example: 12,
  })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_AVAILABLE_DAYS)
  @Max(MAX_AVAILABLE_DAYS)
  availableDays: number;
}

export class HCMBatchSyncDTO {
  @ApiPropertyOptional({ example: 'mock-hcm' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_IDENTIFIER_LENGTH)
  source?: string;

  @ApiProperty({ type: [HCMBatchBalanceItemDTO] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(MAX_BATCH_SIZE)
  @ValidateNested({ each: true })
  @Type(() => HCMBatchBalanceItemDTO)
  balances: HCMBatchBalanceItemDTO[];
}
