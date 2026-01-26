import { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ApiResponse, ErrorCodes, MESError } from '../types/api';

export async function errorHandler(
  error: FastifyError,
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const timestamp = new Date().toISOString();

  // Log the error
  request.log.error({
    error: error.message,
    stack: error.stack,
    url: request.url,
    method: request.method,
  }, 'Request error');

  let response: ApiResponse;
  let statusCode = 500;

  if (error instanceof MESError) {
    // Handle custom MES errors
    statusCode = getStatusCodeForMESError(error.code);
    response = {
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
      timestamp,
    };
  } else if (error.validation) {
    // Handle Fastify validation errors
    statusCode = 400;
    response = {
      success: false,
      error: {
        code: ErrorCodes.VALIDATION_FAILED,
        message: 'Validation failed',
        details: error.validation,
      },
      timestamp,
    };
  } else if (error.statusCode) {
    // Handle Fastify HTTP errors
    statusCode = error.statusCode;
    response = {
      success: false,
      error: {
        code: getErrorCodeForStatusCode(statusCode),
        message: error.message,
      },
      timestamp,
    };
  } else {
    // Handle unexpected errors
    response = {
      success: false,
      error: {
        code: ErrorCodes.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
        details: process.env.NODE_ENV === 'development' ? error.message : undefined,
      },
      timestamp,
    };
  }

  await reply.code(statusCode).send(response);
}

function getStatusCodeForMESError(code: ErrorCodes): number {
  const codeNumber = parseInt(code.split('-')[1] || '4000');
  
  if (codeNumber >= 1000 && codeNumber < 2000) {
    return 400; // Validation errors
  } else if (codeNumber >= 2000 && codeNumber < 3000) {
    return 422; // Business logic errors
  } else if (codeNumber >= 3000 && codeNumber < 4000) {
    return 409; // Data integrity errors
  } else {
    return 500; // System errors
  }
}

function getErrorCodeForStatusCode(statusCode: number): ErrorCodes {
  switch (statusCode) {
    case 400:
      return ErrorCodes.VALIDATION_FAILED;
    case 404:
      return ErrorCodes.VALIDATION_FAILED;
    case 409:
      return ErrorCodes.CONSTRAINT_VIOLATION;
    case 422:
      return ErrorCodes.VALIDATION_FAILED;
    case 429:
      return ErrorCodes.VALIDATION_FAILED;
    default:
      return ErrorCodes.INTERNAL_SERVER_ERROR;
  }
}