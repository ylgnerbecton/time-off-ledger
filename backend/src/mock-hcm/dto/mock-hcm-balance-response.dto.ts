import { ApiProperty } from '@nestjs/swagger';

export class MockHCMBalanceResponseDTO {
  @ApiProperty({ example: 'emp-001' })
  employeeId: string;

  @ApiProperty({ example: 'loc-us' })
  locationId: string;

  @ApiProperty({ example: 10 })
  availableDays: number;
}
