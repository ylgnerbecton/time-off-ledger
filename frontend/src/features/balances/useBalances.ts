import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { listBalances, refreshBalance } from "./balancesApi";
import type { IListBalancesParams } from "./balancesApi";

export const BALANCES_QUERY_KEY = "balances";

export function useBalancesQuery(params: IListBalancesParams) {
  return useQuery({
    queryKey: [BALANCES_QUERY_KEY, params],
    queryFn: () => listBalances(params),
    placeholderData: keepPreviousData,
  });
}

export function useRefreshBalanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: { employeeId: string; locationId: string }) =>
      refreshBalance(variables.employeeId, variables.locationId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [BALANCES_QUERY_KEY] });
    },
  });
}
