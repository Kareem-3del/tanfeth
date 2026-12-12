import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { DomainError } from '../../domain/errors';

const STATUS: Record<string, number> = {
  'auth.invalid_credentials': 401,
  'ingest.invalid_payload': 422,
  'not_found': 404,
  'forbidden': 403,
  'validation': 400,
};

@Catch(DomainError)
export class DomainExceptionFilter implements ExceptionFilter {
  catch(err: DomainError, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    res.status(STATUS[err.code] ?? 400).json({ code: err.code, message: err.message, details: err.details });
  }
}
