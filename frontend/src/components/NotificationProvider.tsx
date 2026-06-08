import Alert from "@mui/material/Alert";
import Snackbar from "@mui/material/Snackbar";
import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import {
  NotificationContext,
  type INotificationContext,
  type TNotificationSeverity,
} from "./notification-context";

interface INotificationState {
  open: boolean;
  message: string;
  severity: TNotificationSeverity;
}

const AUTO_HIDE_MS = 4000;

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<INotificationState>({
    open: false,
    message: "",
    severity: "info",
  });

  const notify = useCallback(
    (message: string, severity: TNotificationSeverity = "info") => {
      setState({ open: true, message, severity });
    },
    [],
  );

  const handleClose = useCallback(() => {
    setState((previous) => ({ ...previous, open: false }));
  }, []);

  const value = useMemo<INotificationContext>(() => ({ notify }), [notify]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
      <Snackbar
        open={state.open}
        autoHideDuration={AUTO_HIDE_MS}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={handleClose}
          severity={state.severity}
          variant="filled"
          sx={{ width: "100%" }}
        >
          {state.message}
        </Alert>
      </Snackbar>
    </NotificationContext.Provider>
  );
}
