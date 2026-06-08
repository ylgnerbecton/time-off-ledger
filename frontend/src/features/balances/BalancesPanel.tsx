import RefreshIcon from "@mui/icons-material/Refresh";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import { extractErrorMessage } from "../../api/client";
import { useNotification } from "../../components/notification-context";
import { useBalancesQuery, useRefreshBalanceMutation } from "./useBalances";

const PAGE_SIZE = 5;

export function BalancesPanel() {
  const { notify } = useNotification();
  const [cursorStack, setCursorStack] = useState<string[]>([]);
  const currentCursor = cursorStack[cursorStack.length - 1];
  const { data, isLoading, isFetching } = useBalancesQuery({
    limit: PAGE_SIZE,
    cursor: currentCursor,
  });
  const refreshMutation = useRefreshBalanceMutation();

  const items = data?.items ?? [];

  const handleRefresh = (employeeId: string, locationId: string) => {
    refreshMutation.mutate(
      { employeeId, locationId },
      {
        onSuccess: () =>
          notify(`Refreshed ${employeeId} / ${locationId} from HCM`, "success"),
        onError: (error) => notify(extractErrorMessage(error), "error"),
      },
    );
  };

  const handleNext = () => {
    const nextCursor = data?.pageInfo.nextCursor;
    if (nextCursor) {
      setCursorStack((stack) => [...stack, nextCursor]);
    }
  };

  const handlePrevious = () => setCursorStack((stack) => stack.slice(0, -1));

  return (
    <Paper variant="outlined">
      <Box
        sx={{
          p: 2,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Typography variant="h6">Local balances</Typography>
        {isFetching ? <CircularProgress size={20} /> : null}
      </Box>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Employee</TableCell>
              <TableCell>Location</TableCell>
              <TableCell align="right">HCM days</TableCell>
              <TableCell align="right">Reserved</TableCell>
              <TableCell align="right">Available</TableCell>
              <TableCell>Last HCM sync</TableCell>
              <TableCell align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((balance) => (
              <TableRow
                key={`${balance.employeeId}:${balance.locationId}`}
                hover
              >
                <TableCell>{balance.employeeId}</TableCell>
                <TableCell>{balance.locationId}</TableCell>
                <TableCell align="right">{balance.hcmAvailableDays}</TableCell>
                <TableCell align="right">{balance.reservedDays}</TableCell>
                <TableCell align="right">
                  <Typography component="span" sx={{ fontWeight: 700 }}>
                    {balance.availableToRequest}
                  </Typography>
                </TableCell>
                <TableCell>
                  {balance.lastHcmSyncAt
                    ? new Date(balance.lastHcmSyncAt).toLocaleString()
                    : "-"}
                </TableCell>
                <TableCell align="right">
                  <Button
                    size="small"
                    startIcon={<RefreshIcon />}
                    onClick={() =>
                      handleRefresh(balance.employeeId, balance.locationId)
                    }
                    disabled={refreshMutation.isPending}
                  >
                    Refresh
                  </Button>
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
                    No balances yet. Create a request or sync from HCM.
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
    </Paper>
  );
}
