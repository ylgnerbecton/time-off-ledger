import { Injectable } from '@nestjs/common';
import { MockHCMService } from '../mock-hcm/mock-hcm.service';
import {
  IHCMBalanceSnapshot,
  IHCMClient,
  IHCMFileTimeOffCommand,
  IHCMFileTimeOffReceipt,
} from './hcm-client.interface';

@Injectable()
export class MockHCMClient implements IHCMClient {
  constructor(private readonly mockHcmService: MockHCMService) {}

  async getBalance(
    employeeId: string,
    locationId: string,
  ): Promise<IHCMBalanceSnapshot> {
    const balance = await this.mockHcmService.getBalance(
      employeeId,
      locationId,
    );
    return {
      employeeId: balance.employeeId,
      locationId: balance.locationId,
      availableDays: balance.availableDays,
    };
  }

  async fileTimeOff(
    command: IHCMFileTimeOffCommand,
  ): Promise<IHCMFileTimeOffReceipt> {
    return this.mockHcmService.fileTimeOff(command);
  }

  async getBatchCorpus(): Promise<IHCMBalanceSnapshot[]> {
    const balances = await this.mockHcmService.listBalances();
    return balances.map((balance) => ({
      employeeId: balance.employeeId,
      locationId: balance.locationId,
      availableDays: balance.availableDays,
    }));
  }
}
