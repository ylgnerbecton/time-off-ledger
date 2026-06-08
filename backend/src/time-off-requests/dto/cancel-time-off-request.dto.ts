import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { MAX_REASON_LENGTH } from '../../common/constants/validation.constants';

export class CancelTimeOffRequestDTO {
  @ApiPropertyOptional({
    maxLength: MAX_REASON_LENGTH,
    example: 'Employee changed plans.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_REASON_LENGTH)
  reason?: string;
}
