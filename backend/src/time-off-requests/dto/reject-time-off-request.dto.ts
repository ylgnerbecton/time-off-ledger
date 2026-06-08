import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import {
  MAX_IDENTIFIER_LENGTH,
  MAX_REASON_LENGTH,
} from '../../common/constants/validation.constants';

export class RejectTimeOffRequestDTO {
  @ApiProperty({ example: 'mgr-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_IDENTIFIER_LENGTH)
  managerId: string;

  @ApiPropertyOptional({
    maxLength: MAX_REASON_LENGTH,
    example: 'Too many team members are out that week.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_REASON_LENGTH)
  reason?: string;
}
