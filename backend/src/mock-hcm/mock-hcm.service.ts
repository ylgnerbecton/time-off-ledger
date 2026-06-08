import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { uuidv7 } from 'uuidv7';
import { ErrorCode } from '../common/constants/error-code';
import {
  HCMBalanceNotFoundException,
  HCMInsufficientBalanceException,
  HCMInvalidDimensionsException,
} from '../common/exceptions/domain.exceptions';
import { TransactionRunner } from '../database/transaction-runner';
import { MockHCMBalance } from './entities/mock-hcm-balance.entity';
import { MockHCMTransaction } from './entities/mock-hcm-transaction.entity';
import { MockHCMTransactionStatus } from './entities/mock-hcm-transaction-status.enum';

export interface IMockHCMFileTimeOffParams {
  requestId: string;
  employeeId: string;
  locationId: string;
  days: number;
}

export interface IMockHCMFileTimeOffResult {
  hcmReferenceId: string;
  employeeId: string;
  locationId: string;
  remainingBalance: number;
}

interface IRecordTransactionParams {
  requestId: string;
  employeeId: string;
  locationId: string;
  amountDays: number;
  status: MockHCMTransactionStatus;
  errorCode: string | null;
}

@Injectable()
export class MockHCMService {
  constructor(
    @InjectRepository(MockHCMBalance)
    private readonly balanceRepository: Repository<MockHCMBalance>,
    @InjectRepository(MockHCMTransaction)
    private readonly transactionRepository: Repository<MockHCMTransaction>,
    private readonly transactionRunner: TransactionRunner,
  ) {}

  async getBalance(
    employeeId: string,
    locationId: string,
  ): Promise<MockHCMBalance> {
    const balance = await this.balanceRepository.findOne({
      where: { employeeId, locationId },
    });
    if (!balance) {
      throw new HCMBalanceNotFoundException(employeeId, locationId);
    }
    return balance;
  }

  async listBalances(): Promise<MockHCMBalance[]> {
    return this.balanceRepository.find({
      order: { employeeId: 'ASC', locationId: 'ASC' },
    });
  }

  async setBalance(
    employeeId: string,
    locationId: string,
    availableDays: number,
  ): Promise<MockHCMBalance> {
    return this.transactionRunner.runExclusive(async () => {
      const existing = await this.balanceRepository.findOne({
        where: { employeeId, locationId },
      });
      if (existing) {
        existing.availableDays = availableDays;
        return this.balanceRepository.save(existing);
      }
      const created = this.balanceRepository.create({
        id: uuidv7(),
        employeeId,
        locationId,
        availableDays,
      });
      return this.balanceRepository.save(created);
    });
  }

  async adjustBalance(
    employeeId: string,
    locationId: string,
    deltaDays: number,
  ): Promise<MockHCMBalance> {
    return this.transactionRunner.runExclusive(async () => {
      const existing = await this.balanceRepository.findOne({
        where: { employeeId, locationId },
      });
      if (!existing) {
        throw new HCMBalanceNotFoundException(employeeId, locationId);
      }
      const result = await this.balanceRepository
        .createQueryBuilder()
        .update(MockHCMBalance)
        .set({
          availableDays: () => 'available_days + :deltaDays',
          updatedAt: () => ':now',
        })
        .where(
          'employee_id = :employeeId AND location_id = :locationId AND available_days + :deltaDays >= 0',
          { employeeId, locationId, deltaDays },
        )
        .setParameter('now', new Date().toISOString())
        .execute();
      if (result.affected === 0) {
        throw new HCMInsufficientBalanceException(
          'Adjustment would drive the HCM balance below zero.',
        );
      }
      return this.getBalance(employeeId, locationId);
    });
  }

  async fileTimeOff(
    params: IMockHCMFileTimeOffParams,
  ): Promise<IMockHCMFileTimeOffResult> {
    const { requestId, employeeId, locationId, days } = params;

    return this.transactionRunner.runExclusive(async () => {
      const balance = await this.balanceRepository.findOne({
        where: { employeeId, locationId },
      });
      if (!balance) {
        await this.recordTransaction({
          requestId,
          employeeId,
          locationId,
          amountDays: days,
          status: MockHCMTransactionStatus.InvalidDimensions,
          errorCode: ErrorCode.HCMInvalidDimensions,
        });
        throw new HCMInvalidDimensionsException();
      }

      const result = await this.balanceRepository
        .createQueryBuilder()
        .update(MockHCMBalance)
        .set({
          availableDays: () => 'available_days - :days',
          updatedAt: () => ':now',
        })
        .where(
          'employee_id = :employeeId AND location_id = :locationId AND available_days >= :days',
          { employeeId, locationId, days },
        )
        .setParameter('now', new Date().toISOString())
        .execute();

      if (result.affected === 0) {
        await this.recordTransaction({
          requestId,
          employeeId,
          locationId,
          amountDays: days,
          status: MockHCMTransactionStatus.InsufficientBalance,
          errorCode: ErrorCode.HCMInsufficientBalance,
        });
        throw new HCMInsufficientBalanceException();
      }

      const updated = await this.getBalance(employeeId, locationId);
      const transaction = await this.recordTransaction({
        requestId,
        employeeId,
        locationId,
        amountDays: days,
        status: MockHCMTransactionStatus.Success,
        errorCode: null,
      });

      return {
        hcmReferenceId: transaction.id,
        employeeId,
        locationId,
        remainingBalance: updated.availableDays,
      };
    });
  }

  private async recordTransaction(
    params: IRecordTransactionParams,
  ): Promise<MockHCMTransaction> {
    const transaction = this.transactionRepository.create({
      id: uuidv7(),
      requestId: params.requestId,
      employeeId: params.employeeId,
      locationId: params.locationId,
      amountDays: params.amountDays,
      status: params.status,
      errorCode: params.errorCode,
    });
    return this.transactionRepository.save(transaction);
  }
}
