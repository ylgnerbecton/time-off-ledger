import { ApiProperty } from '@nestjs/swagger';
import { BatchSyncWarningType } from '../../balances/batch-sync.types';

export class HCMBatchSyncWarningDTO {
  @ApiProperty({ example: 'emp-001' })
  employeeId: string;

  @ApiProperty({ example: 'loc-us' })
  locationId: string;

  @ApiProperty({
    enum: BatchSyncWarningType,
    example: BatchSyncWarningType.OverReserved,
  })
  type: BatchSyncWarningType;

  @ApiProperty({ example: 'Reserved days exceed HCM available days.' })
  message: string;
}

export class HCMBatchSyncResponseDTO {
  @ApiProperty({ description: 'Number of balances received.', example: 2 })
  processed: number;

  @ApiProperty({ description: 'Number of balances changed.', example: 2 })
  updated: number;

  @ApiProperty({ type: [HCMBatchSyncWarningDTO] })
  warnings: HCMBatchSyncWarningDTO[];
}
