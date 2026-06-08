import { ApiProperty } from '@nestjs/swagger';
import { TimeOffRequestStatus } from '../entities/time-off-request-status.enum';

export class TimeOffRequestResponseDTO {
  @ApiProperty()
  id: string;

  @ApiProperty({ example: 'emp-001' })
  employeeId: string;

  @ApiProperty({ example: 'loc-us' })
  locationId: string;

  @ApiProperty({ example: '2026-07-01' })
  startDate: string;

  @ApiProperty({ example: '2026-07-03' })
  endDate: string;

  @ApiProperty({ example: 3 })
  requestedDays: number;

  @ApiProperty({ enum: TimeOffRequestStatus, enumName: 'TimeOffRequestStatus' })
  status: TimeOffRequestStatus;

  @ApiProperty({ type: String, nullable: true, example: 'mgr-001' })
  managerId: string | null;

  @ApiProperty({ type: String, nullable: true })
  hcmReferenceId: string | null;

  @ApiProperty({ type: String, nullable: true })
  hcmError: string | null;

  @ApiProperty({ example: '2026-06-08T10:00:00.000Z' })
  createdAt: string;

  @ApiProperty({ example: '2026-06-08T10:00:00.000Z' })
  updatedAt: string;

  @ApiProperty({ type: String, nullable: true })
  approvedAt: string | null;

  @ApiProperty({ type: String, nullable: true })
  rejectedAt: string | null;

  @ApiProperty({ type: String, nullable: true })
  cancelledAt: string | null;
}
