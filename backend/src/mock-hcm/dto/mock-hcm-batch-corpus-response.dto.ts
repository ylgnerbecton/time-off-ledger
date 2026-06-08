import { ApiProperty } from '@nestjs/swagger';
import { MockHCMBalanceResponseDTO } from './mock-hcm-balance-response.dto';

export class MockHCMBatchCorpusResponseDTO {
  @ApiProperty({ type: [MockHCMBalanceResponseDTO] })
  balances: MockHCMBalanceResponseDTO[];
}
