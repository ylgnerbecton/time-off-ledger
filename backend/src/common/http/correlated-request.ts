import { Request } from 'express';

export interface ICorrelatedRequest extends Request {
  correlationId?: string;
}
