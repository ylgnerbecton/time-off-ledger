import { NextFunction, Response } from 'express';
import { uuidv7 } from 'uuidv7';
import { ICorrelatedRequest } from '../http/correlated-request';

const CORRELATION_HEADER = 'x-correlation-id';

export function correlationIdMiddleware(
  request: ICorrelatedRequest,
  response: Response,
  next: NextFunction,
): void {
  const incoming = request.headers[CORRELATION_HEADER];
  const correlationId =
    typeof incoming === 'string' && incoming.length > 0 ? incoming : uuidv7();
  request.correlationId = correlationId;
  response.setHeader('X-Correlation-Id', correlationId);
  next();
}
