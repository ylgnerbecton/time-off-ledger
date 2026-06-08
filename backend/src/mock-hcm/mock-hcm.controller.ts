import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MockHCMBalance } from './entities/mock-hcm-balance.entity';
import { MockHCMService } from './mock-hcm.service';
import { AdjustMockHCMBalanceDTO } from './dto/mock-hcm-adjust-balance.dto';
import { FileMockHCMTimeOffDTO } from './dto/mock-hcm-file-time-off.dto';
import { SetMockHCMBalanceDTO } from './dto/mock-hcm-set-balance.dto';
import { MockHCMBalanceResponseDTO } from './dto/mock-hcm-balance-response.dto';
import { MockHCMBatchCorpusResponseDTO } from './dto/mock-hcm-batch-corpus-response.dto';
import { MockHCMFileTimeOffResponseDTO } from './dto/mock-hcm-file-time-off-response.dto';

@ApiTags('Mock HCM')
@Controller('mock-hcm')
export class MockHCMController {
  constructor(private readonly mockHcmService: MockHCMService) {}

  @Get('balances/batch')
  @ApiOperation({
    summary: 'Return the full corpus of HCM balances (batch endpoint).',
  })
  @ApiOkResponse({ type: MockHCMBatchCorpusResponseDTO })
  async getBatchCorpus(): Promise<MockHCMBatchCorpusResponseDTO> {
    const balances = await this.mockHcmService.listBalances();
    return {
      balances: balances.map((balance) => this.toBalanceResponse(balance)),
    };
  }

  @Get('balances/:employeeId/:locationId')
  @ApiOperation({ summary: 'Return the realtime HCM balance for a dimension.' })
  @ApiOkResponse({ type: MockHCMBalanceResponseDTO })
  async getBalance(
    @Param('employeeId') employeeId: string,
    @Param('locationId') locationId: string,
  ): Promise<MockHCMBalanceResponseDTO> {
    return this.toBalanceResponse(
      await this.mockHcmService.getBalance(employeeId, locationId),
    );
  }

  @Put('balances/:employeeId/:locationId')
  @ApiOperation({ summary: 'Seed or overwrite an HCM balance.' })
  @ApiOkResponse({ type: MockHCMBalanceResponseDTO })
  async setBalance(
    @Param('employeeId') employeeId: string,
    @Param('locationId') locationId: string,
    @Body() dto: SetMockHCMBalanceDTO,
  ): Promise<MockHCMBalanceResponseDTO> {
    return this.toBalanceResponse(
      await this.mockHcmService.setBalance(
        employeeId,
        locationId,
        dto.availableDays,
      ),
    );
  }

  @Post('balances/:employeeId/:locationId/adjust')
  @ApiOperation({
    summary: 'Apply an external HCM adjustment (anniversary, correction).',
  })
  @ApiOkResponse({ type: MockHCMBalanceResponseDTO })
  async adjustBalance(
    @Param('employeeId') employeeId: string,
    @Param('locationId') locationId: string,
    @Body() dto: AdjustMockHCMBalanceDTO,
  ): Promise<MockHCMBalanceResponseDTO> {
    return this.toBalanceResponse(
      await this.mockHcmService.adjustBalance(
        employeeId,
        locationId,
        dto.deltaDays,
      ),
    );
  }

  @Post('time-off')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'File a time-off debit against HCM.' })
  @ApiOkResponse({ type: MockHCMFileTimeOffResponseDTO })
  async fileTimeOff(
    @Body() dto: FileMockHCMTimeOffDTO,
  ): Promise<MockHCMFileTimeOffResponseDTO> {
    return this.mockHcmService.fileTimeOff({
      requestId: dto.requestId,
      employeeId: dto.employeeId,
      locationId: dto.locationId,
      days: dto.days,
    });
  }

  private toBalanceResponse(
    balance: MockHCMBalance,
  ): MockHCMBalanceResponseDTO {
    return {
      employeeId: balance.employeeId,
      locationId: balance.locationId,
      availableDays: balance.availableDays,
    };
  }
}
