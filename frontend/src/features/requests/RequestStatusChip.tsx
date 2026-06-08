import Chip from "@mui/material/Chip";
import type { ChipProps } from "@mui/material/Chip";
import type { TRequestStatus } from "../../api/types";

const STATUS_CONFIG: Record<
  TRequestStatus,
  { label: string; color: ChipProps["color"] }
> = {
  PENDING_APPROVAL: { label: "Pending approval", color: "warning" },
  APPROVING: { label: "Approving", color: "info" },
  APPROVED: { label: "Approved", color: "success" },
  REJECTED: { label: "Rejected", color: "default" },
  CANCELLED: { label: "Cancelled", color: "default" },
  HCM_REJECTED: { label: "HCM rejected", color: "error" },
  HCM_ERROR: { label: "HCM error", color: "error" },
};

export function RequestStatusChip({ status }: { status: TRequestStatus }) {
  const config = STATUS_CONFIG[status];
  return (
    <Chip
      size="small"
      label={config.label}
      color={config.color}
      variant="filled"
    />
  );
}
