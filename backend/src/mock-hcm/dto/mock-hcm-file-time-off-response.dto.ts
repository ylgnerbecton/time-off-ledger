import { ApiProperty } from '@nestjs/swagger';

export class MockHCMFileTimeOffResponseDTO {
  @ApiProperty({
    description: 'Reference identifier of the filed HCM transaction.',
  })
  hcmReferenceId: string;

  @ApiProperty({ example: 'emp-001' })
  employeeId: string;

  @ApiProperty({ example: 'loc-us' })
  locationId: string;

  @ApiProperty({
    description: 'HCM balance remaining after the debit.',
    example: 7,
  })
  remainingBalance: number;
}
