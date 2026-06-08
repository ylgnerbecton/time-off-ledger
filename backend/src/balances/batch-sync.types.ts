export enum BatchSyncWarningType {
  OverReserved = 'OVER_RESERVED',
}

export interface IBatchBalanceInput {
  employeeId: string;
  locationId: string;
  availableDays: number;
}

export interface IBatchSyncWarning {
  employeeId: string;
  locationId: string;
  type: BatchSyncWarningType;
  message: string;
}

export interface IBatchSyncResult {
  processed: number;
  updated: number;
  warnings: IBatchSyncWarning[];
}
