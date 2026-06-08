import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from '../constants/error-code';

export class DomainException extends HttpException {
  constructor(
    public readonly errorCode: ErrorCode,
    message: string,
    status: HttpStatus,
  ) {
    super({ error: errorCode, message }, status);
  }
}

export class InsufficientBalanceException extends DomainException {
  constructor(
    message = 'Insufficient available balance for this employee and location.',
  ) {
    super(ErrorCode.InsufficientBalance, message, HttpStatus.CONFLICT);
  }
}

export class InvalidDateRangeException extends DomainException {
  constructor(message = 'startDate must be earlier than or equal to endDate.') {
    super(ErrorCode.InvalidDateRange, message, HttpStatus.BAD_REQUEST);
  }
}

export class InvalidStatusTransitionException extends DomainException {
  constructor(message: string) {
    super(ErrorCode.InvalidStatusTransition, message, HttpStatus.CONFLICT);
  }
}

export class BalanceNotFoundException extends DomainException {
  constructor(employeeId: string, locationId: string) {
    super(
      ErrorCode.BalanceNotFound,
      `No balance found for employee ${employeeId} at location ${locationId}.`,
      HttpStatus.NOT_FOUND,
    );
  }
}

export class RequestNotFoundException extends DomainException {
  constructor(requestId: string) {
    super(
      ErrorCode.RequestNotFound,
      `Time-off request ${requestId} was not found.`,
      HttpStatus.NOT_FOUND,
    );
  }
}

export class DuplicateIdempotencyKeyException extends DomainException {
  constructor(
    message = 'An in-flight request with a different payload already uses this idempotency key.',
  ) {
    super(ErrorCode.DuplicateIdempotencyKey, message, HttpStatus.CONFLICT);
  }
}

export class HCMInsufficientBalanceException extends DomainException {
  constructor(
    message = 'HCM rejected the request due to insufficient balance.',
  ) {
    super(
      ErrorCode.HCMInsufficientBalance,
      message,
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

export class HCMInvalidDimensionsException extends DomainException {
  constructor(
    message = 'HCM rejected the request due to an invalid employee and location combination.',
  ) {
    super(
      ErrorCode.HCMInvalidDimensions,
      message,
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

export class HCMBalanceNotFoundException extends DomainException {
  constructor(employeeId: string, locationId: string) {
    super(
      ErrorCode.HCMBalanceNotFound,
      `HCM has no balance for employee ${employeeId} at location ${locationId}.`,
      HttpStatus.NOT_FOUND,
    );
  }
}

export class HCMUnavailableException extends DomainException {
  constructor(message = 'HCM is currently unavailable. Please retry later.') {
    super(ErrorCode.HCMUnavailable, message, HttpStatus.SERVICE_UNAVAILABLE);
  }
}
