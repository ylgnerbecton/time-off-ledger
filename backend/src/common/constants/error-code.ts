export enum ErrorCode {
  ValidationError = 'VALIDATION_ERROR',
  InsufficientBalance = 'INSUFFICIENT_BALANCE',
  InvalidDateRange = 'INVALID_DATE_RANGE',
  InvalidStatusTransition = 'INVALID_STATUS_TRANSITION',
  BalanceNotFound = 'BALANCE_NOT_FOUND',
  RequestNotFound = 'REQUEST_NOT_FOUND',
  DuplicateIdempotencyKey = 'DUPLICATE_IDEMPOTENCY_KEY',
  HCMInsufficientBalance = 'HCM_INSUFFICIENT_BALANCE',
  HCMInvalidDimensions = 'HCM_INVALID_DIMENSIONS',
  HCMBalanceNotFound = 'HCM_BALANCE_NOT_FOUND',
  HCMUnavailable = 'HCM_UNAVAILABLE',
  InternalError = 'INTERNAL_ERROR',
}
