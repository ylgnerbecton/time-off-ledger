import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ErrorCode } from '../constants/error-code';
import { DomainException } from '../exceptions/domain.exceptions';
import { ICorrelatedRequest } from '../http/correlated-request';

interface IErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  details?: string[];
  path: string;
  timestamp: string;
  correlationId?: string;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const httpContext = host.switchToHttp();
    const response = httpContext.getResponse<Response>();
    const request = httpContext.getRequest<ICorrelatedRequest>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let error: string = ErrorCode.InternalError;
    let message: string | string[] = 'Internal server error.';
    let details: string[] | undefined;

    if (exception instanceof DomainException) {
      status = exception.getStatus();
      const body = exception.getResponse() as {
        error: string;
        message: string;
      };
      error = body.error;
      message = body.message;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const raw = exception.getResponse();
      if (typeof raw === 'string') {
        message = raw;
        error = HttpStatus[status] ?? ErrorCode.InternalError;
      } else {
        const body = raw as { message?: string | string[]; error?: string };
        if (Array.isArray(body.message)) {
          error = ErrorCode.ValidationError;
          message = 'Request validation failed.';
          details = body.message;
        } else {
          message = body.message ?? exception.message;
          error = HttpStatus[status] ?? ErrorCode.InternalError;
        }
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        `Unhandled exception on ${request.method} ${request.url}: ${exception.message}`,
        exception.stack,
      );
    }

    const payload: IErrorResponseBody = {
      statusCode: status,
      error,
      message,
      details,
      path: request.url,
      timestamp: new Date().toISOString(),
      correlationId: request.correlationId,
    };

    response.status(status).json(payload);
  }
}
