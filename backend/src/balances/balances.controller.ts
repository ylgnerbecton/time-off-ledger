import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiPaginatedResponse } from '../common/decorators/api-paginated-response.decorator';
import { PaginatedResponseDTO } from '../common/dto/paginated-response.dto';
import { BalancesService } from './balances.service';
import { Balance } from './entities/balance.entity';
import { BalanceResponseDTO } from './dto/balance-response.dto';
import { GetBalanceQueryDTO } from './dto/get-balance-query.dto';
import { ListBalancesQueryDTO } from './dto/list-balances-query.dto';

@ApiTags('Balances')
@Controller('balances')
export class BalancesController {
  constructor(private readonly balancesService: BalancesService) {}

  @Get()
  @ApiOperation({ summary: 'List local balances with cursor pagination.' })
  @ApiPaginatedResponse(BalanceResponseDTO)
  async list(
    @Query() query: ListBalancesQueryDTO,
  ): Promise<PaginatedResponseDTO<BalanceResponseDTO>> {
    const page = await this.balancesService.listBalances(query);
    return {
      items: page.items.map((balance) => this.toResponse(balance)),
      pageInfo: {
        hasNextPage: page.hasNextPage,
        nextCursor: page.nextCursor,
        limit: query.limit,
      },
    };
  }

  @Get(':employeeId/:locationId')
  @ApiOperation({
    summary: 'Get the local balance for an employee at a location.',
  })
  @ApiOkResponse({ type: BalanceResponseDTO })
  async getOne(
    @Param('employeeId') employeeId: string,
    @Param('locationId') locationId: string,
    @Query() query: GetBalanceQueryDTO,
  ): Promise<BalanceResponseDTO> {
    const balance = query.refreshFromHcm
      ? await this.balancesService.refreshFromHcm(employeeId, locationId)
      : await this.balancesService.getBalance(employeeId, locationId);
    return this.toResponse(balance);
  }

  private toResponse(balance: Balance): BalanceResponseDTO {
    return {
      employeeId: balance.employeeId,
      locationId: balance.locationId,
      hcmAvailableDays: balance.hcmAvailableDays,
      reservedDays: balance.reservedDays,
      availableToRequest: Math.max(
        0,
        balance.hcmAvailableDays - balance.reservedDays,
      ),
      version: balance.version,
      lastHcmSyncAt: balance.lastHcmSyncAt
        ? balance.lastHcmSyncAt.toISOString()
        : null,
    };
  }
}
