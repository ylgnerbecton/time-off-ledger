import { Inject, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { uuidv7 } from 'uuidv7';
import {
  BalanceNotFoundException,
  InsufficientBalanceException,
} from '../common/exceptions/domain.exceptions';
import { ICursorPage, paginateByCursor } from '../common/pagination/cursor';
import { TransactionRunner } from '../database/transaction-runner';
import { HCM_CLIENT, type IHCMClient } from '../hcm/hcm-client.interface';
import {
  BatchSyncWarningType,
  IBatchBalanceInput,
  IBatchSyncResult,
  IBatchSyncWarning,
} from './batch-sync.types';
import { Balance } from './entities/balance.entity';
import { BalanceLedgerEntry } from './entities/balance-ledger-entry.entity';
import { BalanceLedgerEntryType } from './entities/balance-ledger-entry-type.enum';
import { LedgerSource } from './entities/ledger-source.enum';

const HCM_REFRESH_REASON = 'HCM realtime refresh';
const HCM_BATCH_REASON = 'HCM batch sync';

interface IWriteLedgerParams {
  manager: EntityManager;
  employeeId: string;
  locationId: string;
  type: BalanceLedgerEntryType;
  amountDays: number;
  balanceBefore: number;
  balanceAfter: number;
  relatedRequestId: string | null;
  source: LedgerSource;
  reason: string | null;
}

export interface IListBalancesQuery {
  employeeId?: string;
  locationId?: string;
  limit: number;
  cursor?: string;
}

@Injectable()
export class BalancesService {
  constructor(
    @InjectRepository(Balance)
    private readonly balanceRepository: Repository<Balance>,
    @Inject(HCM_CLIENT)
    private readonly hcmClient: IHCMClient,
    private readonly transactionRunner: TransactionRunner,
  ) {}

  async getBalance(employeeId: string, locationId: string): Promise<Balance> {
    const balance = await this.balanceRepository.findOne({
      where: { employeeId, locationId },
    });
    if (!balance) {
      throw new BalanceNotFoundException(employeeId, locationId);
    }
    return balance;
  }

  async listBalances(query: IListBalancesQuery): Promise<ICursorPage<Balance>> {
    const queryBuilder = this.balanceRepository.createQueryBuilder('balance');
    if (query.employeeId) {
      queryBuilder.andWhere('balance.employeeId = :employeeId', {
        employeeId: query.employeeId,
      });
    }
    if (query.locationId) {
      queryBuilder.andWhere('balance.locationId = :locationId', {
        locationId: query.locationId,
      });
    }
    return paginateByCursor(queryBuilder, 'balance', query.limit, query.cursor);
  }

  async refreshFromHcm(
    employeeId: string,
    locationId: string,
  ): Promise<Balance> {
    const snapshot = await this.hcmClient.getBalance(employeeId, locationId);
    await this.transactionRunner.runInTransaction((manager) =>
      this.upsertFromHcm(
        manager,
        employeeId,
        locationId,
        snapshot.availableDays,
        HCM_REFRESH_REASON,
      ),
    );
    return this.getBalance(employeeId, locationId);
  }

  async applyBatchSync(items: IBatchBalanceInput[]): Promise<IBatchSyncResult> {
    return this.transactionRunner.runInTransaction(async (manager) => {
      let updated = 0;
      const warnings: IBatchSyncWarning[] = [];
      for (const item of items) {
        const existing = await manager.findOne(Balance, {
          where: { employeeId: item.employeeId, locationId: item.locationId },
        });
        const isChanged =
          !existing || existing.hcmAvailableDays !== item.availableDays;
        await this.upsertFromHcm(
          manager,
          item.employeeId,
          item.locationId,
          item.availableDays,
          HCM_BATCH_REASON,
        );
        if (isChanged) {
          updated += 1;
        }
        const current = await manager.findOneOrFail(Balance, {
          where: { employeeId: item.employeeId, locationId: item.locationId },
        });
        if (current.reservedDays > current.hcmAvailableDays) {
          warnings.push({
            employeeId: item.employeeId,
            locationId: item.locationId,
            type: BatchSyncWarningType.OverReserved,
            message: 'Reserved days exceed HCM available days.',
          });
        }
      }
      return { processed: items.length, updated, warnings };
    });
  }

  async upsertFromHcm(
    manager: EntityManager,
    employeeId: string,
    locationId: string,
    hcmAvailableDays: number,
    reason: string,
  ): Promise<void> {
    const existing = await manager.findOne(Balance, {
      where: { employeeId, locationId },
    });
    const now = new Date().toISOString();

    if (!existing) {
      const created = manager.create(Balance, {
        id: uuidv7(),
        employeeId,
        locationId,
        hcmAvailableDays,
        reservedDays: 0,
        version: 0,
        lastHcmSyncAt: new Date(),
      });
      await manager.save(created);
      await this.writeLedger({
        manager,
        employeeId,
        locationId,
        type: BalanceLedgerEntryType.HCMSync,
        amountDays: hcmAvailableDays,
        balanceBefore: 0,
        balanceAfter: hcmAvailableDays,
        relatedRequestId: null,
        source: LedgerSource.HCM,
        reason,
      });
      return;
    }

    if (existing.hcmAvailableDays === hcmAvailableDays) {
      await manager
        .createQueryBuilder()
        .update(Balance)
        .set({ lastHcmSyncAt: () => ':now' })
        .where('employee_id = :employeeId AND location_id = :locationId', {
          employeeId,
          locationId,
        })
        .setParameter('now', now)
        .execute();
      return;
    }

    const balanceBefore = this.availableToRequest(existing);
    await manager
      .createQueryBuilder()
      .update(Balance)
      .set({
        hcmAvailableDays: () => ':hcm',
        lastHcmSyncAt: () => ':now',
        version: () => 'version + 1',
        updatedAt: () => ':now',
      })
      .where('employee_id = :employeeId AND location_id = :locationId', {
        employeeId,
        locationId,
      })
      .setParameter('hcm', hcmAvailableDays)
      .setParameter('now', now)
      .execute();
    const after = await manager.findOneOrFail(Balance, {
      where: { employeeId, locationId },
    });
    await this.writeLedger({
      manager,
      employeeId,
      locationId,
      type: BalanceLedgerEntryType.HCMSync,
      amountDays: Math.abs(hcmAvailableDays - existing.hcmAvailableDays),
      balanceBefore,
      balanceAfter: this.availableToRequest(after),
      relatedRequestId: null,
      source: LedgerSource.HCM,
      reason,
    });
  }

  async reserve(
    manager: EntityManager,
    employeeId: string,
    locationId: string,
    days: number,
    requestId: string,
  ): Promise<void> {
    const before = await manager.findOne(Balance, {
      where: { employeeId, locationId },
    });
    if (!before) {
      throw new BalanceNotFoundException(employeeId, locationId);
    }
    const result = await manager
      .createQueryBuilder()
      .update(Balance)
      .set({
        reservedDays: () => 'reserved_days + :days',
        version: () => 'version + 1',
        updatedAt: () => ':now',
      })
      .where(
        'employee_id = :employeeId AND location_id = :locationId AND (hcm_available_days - reserved_days) >= :days',
        { employeeId, locationId, days },
      )
      .setParameter('now', new Date().toISOString())
      .execute();
    if (result.affected === 0) {
      throw new InsufficientBalanceException();
    }
    const after = await manager.findOneOrFail(Balance, {
      where: { employeeId, locationId },
    });
    await this.writeLedger({
      manager,
      employeeId,
      locationId,
      type: BalanceLedgerEntryType.ReservationCreated,
      amountDays: days,
      balanceBefore: this.availableToRequest(before),
      balanceAfter: this.availableToRequest(after),
      relatedRequestId: requestId,
      source: LedgerSource.Employee,
      reason: null,
    });
  }

  async releaseReservation(
    manager: EntityManager,
    employeeId: string,
    locationId: string,
    days: number,
    requestId: string,
    source: LedgerSource,
    reason: string | null,
  ): Promise<void> {
    const before = await manager.findOne(Balance, {
      where: { employeeId, locationId },
    });
    if (!before) {
      throw new BalanceNotFoundException(employeeId, locationId);
    }
    const result = await manager
      .createQueryBuilder()
      .update(Balance)
      .set({
        reservedDays: () => 'reserved_days - :days',
        version: () => 'version + 1',
        updatedAt: () => ':now',
      })
      .where(
        'employee_id = :employeeId AND location_id = :locationId AND reserved_days >= :days',
        { employeeId, locationId, days },
      )
      .setParameter('now', new Date().toISOString())
      .execute();
    if (result.affected === 0) {
      throw new InsufficientBalanceException(
        'Cannot release more days than are currently reserved.',
      );
    }
    const after = await manager.findOneOrFail(Balance, {
      where: { employeeId, locationId },
    });
    await this.writeLedger({
      manager,
      employeeId,
      locationId,
      type: BalanceLedgerEntryType.ReservationReleased,
      amountDays: days,
      balanceBefore: this.availableToRequest(before),
      balanceAfter: this.availableToRequest(after),
      relatedRequestId: requestId,
      source,
      reason,
    });
  }

  async applyHcmDebit(
    manager: EntityManager,
    employeeId: string,
    locationId: string,
    days: number,
    remainingHcmBalance: number,
    requestId: string,
  ): Promise<void> {
    const before = await manager.findOne(Balance, {
      where: { employeeId, locationId },
    });
    if (!before) {
      throw new BalanceNotFoundException(employeeId, locationId);
    }
    const result = await manager
      .createQueryBuilder()
      .update(Balance)
      .set({
        hcmAvailableDays: () => ':remaining',
        reservedDays: () => 'reserved_days - :days',
        version: () => 'version + 1',
        updatedAt: () => ':now',
      })
      .where(
        'employee_id = :employeeId AND location_id = :locationId AND reserved_days >= :days',
        { employeeId, locationId, days },
      )
      .setParameter('remaining', remainingHcmBalance)
      .setParameter('now', new Date().toISOString())
      .execute();
    if (result.affected === 0) {
      throw new InsufficientBalanceException(
        'Cannot confirm HCM debit: reservation is missing.',
      );
    }
    const after = await manager.findOneOrFail(Balance, {
      where: { employeeId, locationId },
    });
    await this.writeLedger({
      manager,
      employeeId,
      locationId,
      type: BalanceLedgerEntryType.HCMDebitConfirmed,
      amountDays: days,
      balanceBefore: this.availableToRequest(before),
      balanceAfter: this.availableToRequest(after),
      relatedRequestId: requestId,
      source: LedgerSource.HCM,
      reason: null,
    });
  }

  availableToRequest(balance: Balance): number {
    return balance.hcmAvailableDays - balance.reservedDays;
  }

  private async writeLedger(params: IWriteLedgerParams): Promise<void> {
    const entry = params.manager.create(BalanceLedgerEntry, {
      id: uuidv7(),
      employeeId: params.employeeId,
      locationId: params.locationId,
      type: params.type,
      amountDays: params.amountDays,
      balanceBefore: params.balanceBefore,
      balanceAfter: params.balanceAfter,
      relatedRequestId: params.relatedRequestId,
      source: params.source,
      reason: params.reason,
    });
    await params.manager.save(entry);
  }
}
