import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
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

export class FileMockHCMTimeOffDTO {
  @ApiProperty({
    description: 'ExampleHR request identifier.',
    example: 'req-uuid',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_IDENTIFIER_LENGTH)
  requestId: string;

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
    minimum: MIN_REQUESTED_DAYS,
    maximum: MAX_REQUESTED_DAYS,
    example: 3,
  })
  @Type(() => Number)
  @IsInt()
  @Min(MIN_REQUESTED_DAYS)
  @Max(MAX_REQUESTED_DAYS)
  days: number;
}
