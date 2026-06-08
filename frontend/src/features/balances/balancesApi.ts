import { apiClient } from "../../api/client";
import type { IBalance, IPaginatedResponse } from "../../api/types";

export interface IListBalancesParams {
  limit: number;
  cursor?: string;
  employeeId?: string;
}

export async function listBalances(
  params: IListBalancesParams,
): Promise<IPaginatedResponse<IBalance>> {
  const response = await apiClient.get<IPaginatedResponse<IBalance>>(
    "/balances",
    { params },
  );
  return response.data;
}

export async function refreshBalance(
  employeeId: string,
  locationId: string,
): Promise<IBalance> {
  const response = await apiClient.get<IBalance>(
    `/balances/${employeeId}/${locationId}`,
    { params: { refreshFromHcm: true } },
  );
  return response.data;
}
