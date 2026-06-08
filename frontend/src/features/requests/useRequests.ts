import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ICreateRequestPayload } from "../../api/types";
import { BALANCES_QUERY_KEY } from "../balances/useBalances";
import {
  approveRequest,
  cancelRequest,
  createRequest,
  listRequests,
  rejectRequest,
} from "./requestsApi";
import type { IListRequestsParams } from "./requestsApi";

export const REQUESTS_QUERY_KEY = "time-off-requests";

export function useRequestsQuery(params: IListRequestsParams) {
  return useQuery({
    queryKey: [REQUESTS_QUERY_KEY, params],
    queryFn: () => listRequests(params),
    placeholderData: keepPreviousData,
  });
}

function useInvalidateLedger(): () => void {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: [REQUESTS_QUERY_KEY] });
    void queryClient.invalidateQueries({ queryKey: [BALANCES_QUERY_KEY] });
  };
}

export function useCreateRequestMutation() {
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: (payload: ICreateRequestPayload) => createRequest(payload),
    onSuccess: invalidate,
  });
}

export function useApproveRequestMutation() {
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: (variables: { id: string; managerId: string }) =>
      approveRequest(variables.id, variables.managerId),
    onSuccess: invalidate,
  });
}

export function useRejectRequestMutation() {
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: (variables: {
      id: string;
      managerId: string;
      reason?: string;
    }) => rejectRequest(variables.id, variables.managerId, variables.reason),
    onSuccess: invalidate,
  });
}

export function useCancelRequestMutation() {
  const invalidate = useInvalidateLedger();
  return useMutation({
    mutationFn: (variables: { id: string; reason?: string }) =>
      cancelRequest(variables.id, variables.reason),
    onSuccess: invalidate,
  });
}
