import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiHeader,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { ApiPaginatedResponse } from '../common/decorators/api-paginated-response.decorator';
import { PaginatedResponseDTO } from '../common/dto/paginated-response.dto';
import { TimeOffRequestsService } from './time-off-requests.service';
import { TimeOffRequest } from './entities/time-off-request.entity';
import { ApproveTimeOffRequestDTO } from './dto/approve-time-off-request.dto';
import { CancelTimeOffRequestDTO } from './dto/cancel-time-off-request.dto';
import { CreateTimeOffRequestDTO } from './dto/create-time-off-request.dto';
import { ListTimeOffRequestsQueryDTO } from './dto/list-time-off-requests-query.dto';
import { RejectTimeOffRequestDTO } from './dto/reject-time-off-request.dto';
import { TimeOffRequestResponseDTO } from './dto/time-off-request-response.dto';

@ApiTags('Time-Off Requests')
@Controller('time-off-requests')
export class TimeOffRequestsController {
  constructor(
    private readonly timeOffRequestsService: TimeOffRequestsService,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Create a time-off request and reserve balance locally.',
  })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Replay-safe key that deduplicates request creation.',
  })
  @ApiCreatedResponse({ type: TimeOffRequestResponseDTO })
  async create(
    @Body() dto: CreateTimeOffRequestDTO,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<TimeOffRequestResponseDTO> {
    const request = await this.timeOffRequestsService.createRequest({
      employeeId: dto.employeeId,
      locationId: dto.locationId,
      startDate: dto.startDate,
      endDate: dto.endDate,
      requestedDays: dto.requestedDays,
      idempotencyKey,
    });
    return this.toResponse(request);
  }

  @Get()
  @ApiOperation({ summary: 'List time-off requests with cursor pagination.' })
  @ApiPaginatedResponse(TimeOffRequestResponseDTO)
  async list(
    @Query() query: ListTimeOffRequestsQueryDTO,
  ): Promise<PaginatedResponseDTO<TimeOffRequestResponseDTO>> {
    const page = await this.timeOffRequestsService.listRequests(query);
    return {
      items: page.items.map((request) => this.toResponse(request)),
      pageInfo: {
        hasNextPage: page.hasNextPage,
        nextCursor: page.nextCursor,
        limit: query.limit,
      },
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a single time-off request.' })
  @ApiOkResponse({ type: TimeOffRequestResponseDTO })
  async getOne(@Param('id') id: string): Promise<TimeOffRequestResponseDTO> {
    return this.toResponse(await this.timeOffRequestsService.getRequest(id));
  }

  @Post(':id/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Approve a pending request and file it with HCM.' })
  @ApiOkResponse({ type: TimeOffRequestResponseDTO })
  async approve(
    @Param('id') id: string,
    @Body() dto: ApproveTimeOffRequestDTO,
  ): Promise<TimeOffRequestResponseDTO> {
    return this.toResponse(
      await this.timeOffRequestsService.approveRequest(id, dto.managerId),
    );
  }

  @Post(':id/reject')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Reject a pending request and release its reservation.',
  })
  @ApiOkResponse({ type: TimeOffRequestResponseDTO })
  async reject(
    @Param('id') id: string,
    @Body() dto: RejectTimeOffRequestDTO,
  ): Promise<TimeOffRequestResponseDTO> {
    return this.toResponse(
      await this.timeOffRequestsService.rejectRequest(
        id,
        dto.managerId,
        dto.reason ?? null,
      ),
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Cancel a pending request and release its reservation.',
  })
  @ApiOkResponse({ type: TimeOffRequestResponseDTO })
  async cancel(
    @Param('id') id: string,
    @Body() dto: CancelTimeOffRequestDTO,
  ): Promise<TimeOffRequestResponseDTO> {
    return this.toResponse(
      await this.timeOffRequestsService.cancelRequest(id, dto.reason ?? null),
    );
  }

  private toResponse(request: TimeOffRequest): TimeOffRequestResponseDTO {
    return {
      id: request.id,
      employeeId: request.employeeId,
      locationId: request.locationId,
      startDate: request.startDate,
      endDate: request.endDate,
      requestedDays: request.requestedDays,
      status: request.status,
      managerId: request.managerId,
      hcmReferenceId: request.hcmReferenceId,
      hcmError: request.hcmError,
      createdAt: request.createdAt.toISOString(),
      updatedAt: request.updatedAt.toISOString(),
      approvedAt: request.approvedAt ? request.approvedAt.toISOString() : null,
      rejectedAt: request.rejectedAt ? request.rejectedAt.toISOString() : null,
      cancelledAt: request.cancelledAt
        ? request.cancelledAt.toISOString()
        : null,
    };
  }
}
