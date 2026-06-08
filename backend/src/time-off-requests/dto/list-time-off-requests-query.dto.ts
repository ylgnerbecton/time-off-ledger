import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { MAX_IDENTIFIER_LENGTH } from '../../common/constants/validation.constants';
import { PaginationQueryDTO } from '../../common/dto/pagination-query.dto';
import { TimeOffRequestStatus } from '../entities/time-off-request-status.enum';

export class ListTimeOffRequestsQueryDTO extends PaginationQueryDTO {
  @ApiPropertyOptional({ example: 'emp-001' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_IDENTIFIER_LENGTH)
  employeeId?: string;

  @ApiPropertyOptional({ example: 'loc-us' })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_IDENTIFIER_LENGTH)
  locationId?: string;

  @ApiPropertyOptional({ enum: TimeOffRequestStatus })
  @IsOptional()
  @IsEnum(TimeOffRequestStatus)
  status?: TimeOffRequestStatus;
}
