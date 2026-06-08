export interface IHCMBalanceSnapshot {
  employeeId: string;
  locationId: string;
  availableDays: number;
}

export interface IHCMFileTimeOffCommand {
  requestId: string;
  employeeId: string;
  locationId: string;
  days: number;
}

export interface IHCMFileTimeOffReceipt {
  hcmReferenceId: string;
  employeeId: string;
  locationId: string;
  remainingBalance: number;
}

export interface IHCMClient {
  getBalance(
    employeeId: string,
    locationId: string,
  ): Promise<IHCMBalanceSnapshot>;
  fileTimeOff(command: IHCMFileTimeOffCommand): Promise<IHCMFileTimeOffReceipt>;
  getBatchCorpus(): Promise<IHCMBalanceSnapshot[]>;
}

export const HCM_CLIENT = Symbol('HCM_CLIENT');
