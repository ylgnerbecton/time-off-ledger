import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { BalancesService } from '../balances/balances.service';
import { HCMBatchSyncDTO } from './dto/hcm-batch-sync.dto';
import { HCMBatchSyncResponseDTO } from './dto/hcm-batch-sync-response.dto';

@ApiTags('HCM Synchronization')
@Controller('hcm')
export class HCMController {
  constructor(private readonly balancesService: BalancesService) {}

  @Post('balances/batch')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Receive a batch balance sync from HCM and upsert local balances.',
  })
  @ApiOkResponse({ type: HCMBatchSyncResponseDTO })
  async batchSync(
    @Body() dto: HCMBatchSyncDTO,
  ): Promise<HCMBatchSyncResponseDTO> {
    const result = await this.balancesService.applyBatchSync(
      dto.balances.map((item) => ({
        employeeId: item.employeeId,
        locationId: item.locationId,
        availableDays: item.availableDays,
      })),
    );
    return {
      processed: result.processed,
      updated: result.updated,
      warnings: result.warnings,
    };
  }
}
