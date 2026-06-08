import { apiClient } from "../../api/client";
import type {
  ICreateRequestPayload,
  IPaginatedResponse,
  ITimeOffRequest,
  TRequestStatus,
} from "../../api/types";

export interface IListRequestsParams {
  limit: number;
  cursor?: string;
  status?: TRequestStatus;
  employeeId?: string;
}

export async function listRequests(
  params: IListRequestsParams,
): Promise<IPaginatedResponse<ITimeOffRequest>> {
  const response = await apiClient.get<IPaginatedResponse<ITimeOffRequest>>(
    "/time-off-requests",
    { params },
  );
  return response.data;
}

export async function createRequest(
  payload: ICreateRequestPayload,
): Promise<ITimeOffRequest> {
  const response = await apiClient.post<ITimeOffRequest>(
    "/time-off-requests",
    payload,
  );
  return response.data;
}

export async function approveRequest(
  id: string,
  managerId: string,
): Promise<ITimeOffRequest> {
  const response = await apiClient.post<ITimeOffRequest>(
    `/time-off-requests/${id}/approve`,
    { managerId },
  );
  return response.data;
}

export async function rejectRequest(
  id: string,
  managerId: string,
  reason?: string,
): Promise<ITimeOffRequest> {
  const response = await apiClient.post<ITimeOffRequest>(
    `/time-off-requests/${id}/reject`,
    { managerId, reason },
  );
  return response.data;
}

export async function cancelRequest(
  id: string,
  reason?: string,
): Promise<ITimeOffRequest> {
  const response = await apiClient.post<ITimeOffRequest>(
    `/time-off-requests/${id}/cancel`,
    { reason },
  );
  return response.data;
}
