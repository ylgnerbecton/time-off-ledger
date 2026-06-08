import AddIcon from "@mui/icons-material/Add";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import MenuItem from "@mui/material/MenuItem";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { extractErrorMessage } from "../../api/client";
import type { ITimeOffRequest, TRequestStatus } from "../../api/types";
import { useNotification } from "../../components/notification-context";
import { CreateRequestDialog } from "./CreateRequestDialog";
import { RequestStatusChip } from "./RequestStatusChip";
import {
  useApproveRequestMutation,
  useCancelRequestMutation,
  useRejectRequestMutation,
  useRequestsQuery,
} from "./useRequests";

const PAGE_SIZE = 5;
const DEMO_MANAGER_ID = "mgr-001";

type TStatusFilter = TRequestStatus | "ALL";

const STATUS_OPTIONS: { value: TStatusFilter; label: string }[] = [
  { value: "ALL", label: "All statuses" },
  { value: "PENDING_APPROVAL", label: "Pending approval" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "HCM_REJECTED", label: "HCM rejected" },
  { value: "HCM_ERROR", label: "HCM error" },
];

export function RequestsPanel() {
  const { notify } = useNotification();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [status, setStatus] = useState<TStatusFilter>("ALL");
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const currentCursor = cursorStack[cursorStack.length - 1];

  const { data, isLoading, isFetching } = useRequestsQuery({
    limit: PAGE_SIZE,
    cursor: currentCursor,
    status: status === "ALL" ? undefined : status,
  });
  const approveMutation = useApproveRequestMutation();
  const rejectMutation = useRejectRequestMutation();
  const cancelMutation = useCancelRequestMutation();

  const actionPending =
    approveMutation.isPending ||
    rejectMutation.isPending ||
    cancelMutation.isPending;
  const items = data?.items ?? [];

  const handleStatusChange = (value: TStatusFilter) => {
    setStatus(value);
    setCursorStack([]);
  };

  const handleNext = () => {
    const nextCursor = data?.pageInfo.nextCursor;
    if (nextCursor) {
      setCursorStack((stack) => [...stack, nextCursor]);
    }
  };

  const handlePrevious = () => setCursorStack((stack) => stack.slice(0, -1));

  const approve = (request: ITimeOffRequest) => {
    approveMutation.mutate(
      { id: request.id, managerId: DEMO_MANAGER_ID },
      {
        onSuccess: (result) =>
          notify(
            `Request ${result.id.slice(0, 8)} is now ${result.status}`,
            result.status === "APPROVED" ? "success" : "warning",
          ),
        onError: (error) => notify(extractErrorMessage(error), "error"),
      },
    );
  };

  const reject = (request: ITimeOffRequest) => {
    rejectMutation.mutate(
      {
        id: request.id,
        managerId: DEMO_MANAGER_ID,
        reason: "Rejected by manager",
      },
      {
        onSuccess: (result) =>
          notify(`Request ${result.id.slice(0, 8)} rejected`, "info"),
        onError: (error) => notify(extractErrorMessage(error), "error"),
      },
    );
  };

  const cancel = (request: ITimeOffRequest) => {
    cancelMutation.mutate(
      { id: request.id, reason: "Cancelled by employee" },
      {
        onSuccess: (result) =>
          notify(`Request ${result.id.slice(0, 8)} cancelled`, "info"),
        onError: (error) => notify(extractErrorMessage(error), "error"),
      },
    );
  };

  return (
    <Paper variant="outlined">
      <Box
        sx={{
          p: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <Typography variant="h6">Time-off requests</Typography>
          {isFetching ? <CircularProgress size={20} /> : null}
        </Stack>
        <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
          <TextField
            select
            size="small"
            label="Status"
            value={status}
            onChange={(event) =>
              handleStatusChange(event.target.value as TStatusFilter)
            }
            sx={{ minWidth: 180 }}
          >
            {STATUS_OPTIONS.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setDialogOpen(true)}
          >
            New request
          </Button>
        </Stack>
      </Box>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Request</TableCell>
              <TableCell>Employee</TableCell>
              <TableCell>Location</TableCell>
              <TableCell>Dates</TableCell>
              <TableCell align="right">Days</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((request) => (
              <TableRow key={request.id} hover>
                <TableCell>
                  <Typography variant="body2" sx={{ fontFamily: "monospace" }}>
                    {request.id.slice(0, 8)}
                  </Typography>
                </TableCell>
                <TableCell>{request.employeeId}</TableCell>
                <TableCell>{request.locationId}</TableCell>
                <TableCell>
                  {request.startDate} to {request.endDate}
                </TableCell>
                <TableCell align="right">{request.requestedDays}</TableCell>
                <TableCell>
                  <RequestStatusChip status={request.status} />
                </TableCell>
                <TableCell align="right">
                  {request.status === "PENDING_APPROVAL" ? (
                    <Stack
                      direction="row"
                      spacing={1}
                      sx={{ justifyContent: "flex-end" }}
                    >
                      <Button
                        size="small"
                        variant="outlined"
                        color="success"
                        onClick={() => approve(request)}
                        disabled={actionPending}
                      >
                        Approve
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        color="error"
                        onClick={() => reject(request)}
                        disabled={actionPending}
                      >
                        Reject
                      </Button>
                      <Button
                        size="small"
                        variant="text"
                        color="inherit"
                        onClick={() => cancel(request)}
                        disabled={actionPending}
                      >
                        Cancel
                      </Button>
                    </Stack>
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      {request.hcmReferenceId
                        ? `HCM ${request.hcmReferenceId.slice(0, 8)}`
                        : "-"}
                    </Typography>
                  )}
                </TableCell>
              </TableRow>
            ))}
            {!isLoading && items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} align="center">
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ py: 3 }}
                  >
                    No requests match this filter.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </TableContainer>
      <Stack
        direction="row"
        spacing={1}
        sx={{ p: 2, justifyContent: "flex-end" }}
      >
        <Button onClick={handlePrevious} disabled={cursorStack.length === 0}>
          Previous
        </Button>
        <Button onClick={handleNext} disabled={!data?.pageInfo.hasNextPage}>
          Next
        </Button>
      </Stack>
      <CreateRequestDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
      />
    </Paper>
  );
}
