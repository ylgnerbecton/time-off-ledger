export type TRequestStatus =
  | "PENDING_APPROVAL"
  | "APPROVING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "HCM_REJECTED"
  | "HCM_ERROR";

export interface IBalance {
  employeeId: string;
  locationId: string;
  hcmAvailableDays: number;
  reservedDays: number;
  availableToRequest: number;
  version: number;
  lastHcmSyncAt: string | null;
}

export interface ITimeOffRequest {
  id: string;
  employeeId: string;
  locationId: string;
  startDate: string;
  endDate: string;
  requestedDays: number;
  status: TRequestStatus;
  managerId: string | null;
  hcmReferenceId: string | null;
  hcmError: string | null;
  createdAt: string;
  updatedAt: string;
  approvedAt: string | null;
  rejectedAt: string | null;
  cancelledAt: string | null;
}

export interface IPageInfo {
  hasNextPage: boolean;
  nextCursor: string | null;
  limit: number;
}

export interface IPaginatedResponse<TItem> {
  items: TItem[];
  pageInfo: IPageInfo;
}

export interface ICreateRequestPayload {
  employeeId: string;
  locationId: string;
  startDate: string;
  endDate: string;
  requestedDays: number;
}
