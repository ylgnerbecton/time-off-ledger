import { zodResolver } from "@hookform/resolvers/zod";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { extractErrorMessage } from "../../api/client";
import { useNotification } from "../../components/notification-context";
import { useCreateRequestMutation } from "./useRequests";

const MIN_DAYS = 1;
const MAX_DAYS = 365;

const schema = z
  .object({
    employeeId: z.string().min(1, "Employee is required"),
    locationId: z.string().min(1, "Location is required"),
    startDate: z.string().min(1, "Start date is required"),
    endDate: z.string().min(1, "End date is required"),
    requestedDays: z.number().int().min(MIN_DAYS).max(MAX_DAYS),
  })
  .refine((values) => values.startDate <= values.endDate, {
    path: ["endDate"],
    message: "End date must be on or after the start date",
  });

type TCreateRequestForm = z.infer<typeof schema>;

const DEFAULT_VALUES: TCreateRequestForm = {
  employeeId: "emp-001",
  locationId: "loc-us",
  startDate: "2026-07-01",
  endDate: "2026-07-03",
  requestedDays: 3,
};

interface ICreateRequestDialogProps {
  open: boolean;
  onClose: () => void;
}

export function CreateRequestDialog({
  open,
  onClose,
}: ICreateRequestDialogProps) {
  const { notify } = useNotification();
  const mutation = useCreateRequestMutation();
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TCreateRequestForm>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  const submit = handleSubmit((values) => {
    mutation.mutate(values, {
      onSuccess: (request) => {
        notify(`Request ${request.id.slice(0, 8)} created`, "success");
        reset(DEFAULT_VALUES);
        onClose();
      },
      onError: (error) => notify(extractErrorMessage(error), "error"),
    });
  });

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>New time-off request</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <Controller
            name="employeeId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Employee ID"
                fullWidth
                error={Boolean(errors.employeeId)}
                helperText={errors.employeeId?.message}
              />
            )}
          />
          <Controller
            name="locationId"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="Location ID"
                fullWidth
                error={Boolean(errors.locationId)}
                helperText={errors.locationId?.message}
              />
            )}
          />
          <Stack direction="row" spacing={2}>
            <Controller
              name="startDate"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="Start date"
                  type="date"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  error={Boolean(errors.startDate)}
                  helperText={errors.startDate?.message}
                />
              )}
            />
            <Controller
              name="endDate"
              control={control}
              render={({ field }) => (
                <TextField
                  {...field}
                  label="End date"
                  type="date"
                  fullWidth
                  slotProps={{ inputLabel: { shrink: true } }}
                  error={Boolean(errors.endDate)}
                  helperText={errors.endDate?.message}
                />
              )}
            />
          </Stack>
          <Controller
            name="requestedDays"
            control={control}
            render={({ field }) => (
              <TextField
                label="Requested days"
                type="number"
                fullWidth
                value={field.value}
                onBlur={field.onBlur}
                onChange={(event) =>
                  field.onChange(
                    event.target.value === "" ? 0 : Number(event.target.value),
                  )
                }
                error={Boolean(errors.requestedDays)}
                helperText={errors.requestedDays?.message}
              />
            )}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit">
          Cancel
        </Button>
        <Button
          onClick={() => {
            void submit();
          }}
          variant="contained"
          disabled={mutation.isPending}
        >
          Create request
        </Button>
      </DialogActions>
    </Dialog>
  );
}
