import { ApiProperty } from '@nestjs/swagger';

export class BalanceResponseDTO {
  @ApiProperty({ example: 'emp-001' })
  employeeId: string;

  @ApiProperty({ example: 'loc-us' })
  locationId: string;

  @ApiProperty({ description: 'Available days according to HCM.', example: 10 })
  hcmAvailableDays: number;

  @ApiProperty({
    description: 'Days reserved by pending requests.',
    example: 2,
  })
  reservedDays: number;

  @ApiProperty({
    description: 'Days the employee can still request (hcm minus reserved).',
    example: 8,
  })
  availableToRequest: number;

  @ApiProperty({ description: 'Optimistic concurrency version.', example: 3 })
  version: number;

  @ApiProperty({
    type: String,
    nullable: true,
    example: '2026-06-08T10:00:00.000Z',
  })
  lastHcmSyncAt: string | null;
}
