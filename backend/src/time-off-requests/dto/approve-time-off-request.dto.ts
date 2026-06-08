import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { MAX_IDENTIFIER_LENGTH } from '../../common/constants/validation.constants';

export class ApproveTimeOffRequestDTO {
  @ApiProperty({ example: 'mgr-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_IDENTIFIER_LENGTH)
  managerId: string;
}
