import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { uuidv7 } from 'uuidv7';
import {
  DomainException,
  HCMInsufficientBalanceException,
  HCMInvalidDimensionsException,
  InvalidDateRangeException,
  InvalidStatusTransitionException,
  RequestNotFoundException,
} from '../common/exceptions/domain.exceptions';
import { ICursorPage, paginateByCursor } from '../common/pagination/cursor';
import { BalancesService } from '../balances/balances.service';
import { LedgerSource } from '../balances/entities/ledger-source.enum';
import { TransactionRunner } from '../database/transaction-runner';
import { HCM_CLIENT, type IHCMClient } from '../hcm/hcm-client.interface';
import { TimeOffRequest } from './entities/time-off-request.entity';
import { TimeOffRequestStatus } from './entities/time-off-request-status.enum';

export interface ICreateTimeOffRequestInput {
  employeeId: string;
  locationId: string;
  startDate: string;
  endDate: string;
  requestedDays: number;
  idempotencyKey?: string;
}

export interface IListTimeOffRequestsQuery {
  employeeId?: string;
  locationId?: string;
  status?: TimeOffRequestStatus;
  limit: number;
  cursor?: string;
}

interface IApprovalContext {
  employeeId: string;
  locationId: string;
  requestedDays: number;
}

type ApprovalTransition =
  | { kind: 'not_found' }
  | { kind: 'invalid'; status: TimeOffRequestStatus }
  | { kind: 'ok'; context: IApprovalContext };

const HCM_REJECTION_REASON = 'HCM rejected the time-off filing.';

@Injectable()
export class TimeOffRequestsService {
  constructor(
    @InjectRepository(TimeOffRequest)
    private readonly requestRepository: Repository<TimeOffRequest>,
    private readonly balancesService: BalancesService,
    @Inject(HCM_CLIENT)
    private readonly hcmClient: IHCMClient,
    private readonly transactionRunner: TransactionRunner,
  ) {}

  async getRequest(requestId: string): Promise<TimeOffRequest> {
    const request = await this.requestRepository.findOne({
      where: { id: requestId },
    });
    if (!request) {
      throw new RequestNotFoundException(requestId);
    }
    return request;
  }

  async listRequests(
    query: IListTimeOffRequestsQuery,
  ): Promise<ICursorPage<TimeOffRequest>> {
    const queryBuilder = this.requestRepository.createQueryBuilder('request');
    if (query.employeeId) {
      queryBuilder.andWhere('request.employeeId = :employeeId', {
        employeeId: query.employeeId,
      });
    }
    if (query.locationId) {
      queryBuilder.andWhere('request.locationId = :locationId', {
        locationId: query.locationId,
      });
    }
    if (query.status) {
      queryBuilder.andWhere('request.status = :status', {
        status: query.status,
      });
    }
    return paginateByCursor(queryBuilder, 'request', query.limit, query.cursor);
  }

  async createRequest(
    input: ICreateTimeOffRequestInput,
  ): Promise<TimeOffRequest> {
    if (input.startDate > input.endDate) {
      throw new InvalidDateRangeException();
    }

    if (input.idempotencyKey) {
      const replay = await this.requestRepository.findOne({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (replay) {
        return replay;
      }
    }

    await this.balancesService.refreshFromHcm(
      input.employeeId,
      input.locationId,
    );

    const requestId = uuidv7();
    try {
      return await this.transactionRunner.runInTransaction(async (manager) => {
        await this.balancesService.reserve(
          manager,
          input.employeeId,
          input.locationId,
          input.requestedDays,
          requestId,
        );
        const entity = manager.create(TimeOffRequest, {
          id: requestId,
          employeeId: input.employeeId,
          locationId: input.locationId,
          startDate: input.startDate,
          endDate: input.endDate,
          requestedDays: input.requestedDays,
          status: TimeOffRequestStatus.PendingApproval,
          managerId: null,
          idempotencyKey: input.idempotencyKey ?? null,
        });
        return manager.save(entity);
      });
    } catch (error) {
      if (input.idempotencyKey && this.isIdempotencyConflict(error)) {
        const replay = await this.requestRepository.findOne({
          where: { idempotencyKey: input.idempotencyKey },
        });
        if (replay) {
          return replay;
        }
      }
      throw error;
    }
  }

  async approveRequest(
    requestId: string,
    managerId: string,
  ): Promise<TimeOffRequest> {
    const transition = await this.transactionRunner.runInTransaction(
      async (manager): Promise<ApprovalTransition> => {
        const entity = await manager.findOne(TimeOffRequest, {
          where: { id: requestId },
        });
        if (!entity) {
          return { kind: 'not_found' };
        }
        if (entity.status !== TimeOffRequestStatus.PendingApproval) {
          return { kind: 'invalid', status: entity.status };
        }
        entity.status = TimeOffRequestStatus.Approving;
        entity.managerId = managerId;
        await manager.save(entity);
        return {
          kind: 'ok',
          context: {
            employeeId: entity.employeeId,
            locationId: entity.locationId,
            requestedDays: entity.requestedDays,
          },
        };
      },
    );

    if (transition.kind === 'not_found') {
      throw new RequestNotFoundException(requestId);
    }
    if (transition.kind === 'invalid') {
      throw new InvalidStatusTransitionException(
        `Request ${requestId} cannot be approved from status ${transition.status}.`,
      );
    }

    const context = transition.context;
    try {
      const receipt = await this.hcmClient.fileTimeOff({
        requestId,
        employeeId: context.employeeId,
        locationId: context.locationId,
        days: context.requestedDays,
      });
      return await this.transactionRunner.runInTransaction(async (manager) => {
        await this.balancesService.applyHcmDebit(
          manager,
          context.employeeId,
          context.locationId,
          context.requestedDays,
          receipt.remainingBalance,
          requestId,
        );
        const entity = await manager.findOneOrFail(TimeOffRequest, {
          where: { id: requestId },
        });
        entity.status = TimeOffRequestStatus.Approved;
        entity.hcmReferenceId = receipt.hcmReferenceId;
        entity.approvedAt = new Date();
        return manager.save(entity);
      });
    } catch (error) {
      return this.handleApprovalFailure(requestId, context, error);
    }
  }

  async rejectRequest(
    requestId: string,
    managerId: string,
    reason: string | null,
  ): Promise<TimeOffRequest> {
    return this.transactionRunner.runInTransaction(async (manager) => {
      const entity = await manager.findOne(TimeOffRequest, {
        where: { id: requestId },
      });
      if (!entity) {
        throw new RequestNotFoundException(requestId);
      }
      if (entity.status !== TimeOffRequestStatus.PendingApproval) {
        throw new InvalidStatusTransitionException(
          `Request ${requestId} cannot be rejected from status ${entity.status}.`,
        );
      }
      await this.balancesService.releaseReservation(
        manager,
        entity.employeeId,
        entity.locationId,
        entity.requestedDays,
        requestId,
        LedgerSource.Manager,
        reason,
      );
      entity.status = TimeOffRequestStatus.Rejected;
      entity.managerId = managerId;
      entity.rejectedAt = new Date();
      return manager.save(entity);
    });
  }

  async cancelRequest(
    requestId: string,
    reason: string | null,
  ): Promise<TimeOffRequest> {
    return this.transactionRunner.runInTransaction(async (manager) => {
      const entity = await manager.findOne(TimeOffRequest, {
        where: { id: requestId },
      });
      if (!entity) {
        throw new RequestNotFoundException(requestId);
      }
      if (entity.status !== TimeOffRequestStatus.PendingApproval) {
        throw new InvalidStatusTransitionException(
          `Request ${requestId} cannot be cancelled from status ${entity.status}.`,
        );
      }
      await this.balancesService.releaseReservation(
        manager,
        entity.employeeId,
        entity.locationId,
        entity.requestedDays,
        requestId,
        LedgerSource.Employee,
        reason,
      );
      entity.status = TimeOffRequestStatus.Cancelled;
      entity.cancelledAt = new Date();
      return manager.save(entity);
    });
  }

  private async handleApprovalFailure(
    requestId: string,
    context: IApprovalContext,
    error: unknown,
  ): Promise<TimeOffRequest> {
    const isBusinessRejection =
      error instanceof HCMInsufficientBalanceException ||
      error instanceof HCMInvalidDimensionsException;
    const hcmErrorMessage = this.extractErrorMessage(error);

    return this.transactionRunner.runInTransaction(async (manager) => {
      if (isBusinessRejection) {
        await this.balancesService.releaseReservation(
          manager,
          context.employeeId,
          context.locationId,
          context.requestedDays,
          requestId,
          LedgerSource.HCM,
          HCM_REJECTION_REASON,
        );
      }
      const entity = await manager.findOneOrFail(TimeOffRequest, {
        where: { id: requestId },
      });
      entity.status = isBusinessRejection
        ? TimeOffRequestStatus.HCMRejected
        : TimeOffRequestStatus.HCMError;
      entity.hcmError = hcmErrorMessage;
      if (isBusinessRejection) {
        entity.rejectedAt = new Date();
      }
      return manager.save(entity);
    });
  }

  private extractErrorMessage(error: unknown): string {
    if (error instanceof DomainException) {
      const body = error.getResponse() as { message: string };
      return body.message;
    }
    if (error instanceof Error) {
      return error.message;
    }
    return 'Unknown HCM error.';
  }

  private isIdempotencyConflict(error: unknown): boolean {
    return (
      error instanceof QueryFailedError &&
      error.message.includes('idempotency_key')
    );
  }
}
