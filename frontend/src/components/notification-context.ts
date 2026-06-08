import { createContext, useContext } from "react";

export type TNotificationSeverity = "success" | "error" | "info" | "warning";

export interface INotificationContext {
  notify: (message: string, severity?: TNotificationSeverity) => void;
}

export const NotificationContext = createContext<INotificationContext | null>(
  null,
);

export function useNotification(): INotificationContext {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error(
      "useNotification must be used within a NotificationProvider.",
    );
  }
  return context;
}
