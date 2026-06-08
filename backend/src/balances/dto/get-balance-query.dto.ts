import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';

export class GetBalanceQueryDTO {
  @ApiPropertyOptional({
    description: 'Refresh the local balance from HCM before responding.',
    default: false,
  })
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  refreshFromHcm?: boolean = false;
}
