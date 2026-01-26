import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { OperationService } from '../services/operation.service';
import { OperationRepository } from '../repositories/operation.repository';
import { 
  CreateOperationRequest, 
  CreateOperationSchema,
  ApiResponse,
  ErrorCodes,
  MESError 
} from '../types/api';
import { Operation, OperationStatus } from '../types/business';
import { OperationFilters } from '../repositories/operation.repository';

interface OperationQueryParams {
  status?: OperationStatus;
  workCenter?: string;
  workOrderNumber?: string;
  dateFrom?: string;
  dateTo?: string;
}

interface OperationParams {
  workOrderNumber: string;
  operationNumber: string;
}

interface WorkOrderParams {
  workOrderNumber: string;
}

interface WorkCenterParams {
  workCenter: string;
}

interface UpdateQuantitiesRequest {
  confirmedQuantity?: number;
  scrapQuantity?: number;
}

interface UpdateStatusRequest {
  status: OperationStatus;
}

export class OperationController {
  constructor(private operationService: OperationService) {}

  async createOperation(
    request: FastifyRequest<{ Body: CreateOperationRequest }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      // Validate request body
      const validatedData = CreateOperationSchema.parse(request.body);
      
      const operation = await this.operationService.createOperation(validatedData);
      
      const response: ApiResponse<Operation> = {
        success: true,
        data: operation,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(201).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async getOperation(
    request: FastifyRequest<{ Params: OperationParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber, operationNumber } = request.params;
      
      const operation = await this.operationService.getOperation(workOrderNumber, operationNumber);
      
      const response: ApiResponse<Operation> = {
        success: true,
        data: operation,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async listOperationsByWorkOrder(
    request: FastifyRequest<{ Params: WorkOrderParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber } = request.params;
      
      const operations = await this.operationService.listOperations(workOrderNumber);
      
      const response: ApiResponse<Operation[]> = {
        success: true,
        data: operations,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async listAllOperations(
    request: FastifyRequest<{ Querystring: OperationQueryParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const filters: OperationFilters = {};
      
      if (request.query.status) {
        filters.status = request.query.status;
      }
      
      if (request.query.workCenter) {
        filters.workCenter = request.query.workCenter;
      }
      
      if (request.query.workOrderNumber) {
        filters.workOrderNumber = request.query.workOrderNumber;
      }
      
      if (request.query.dateFrom) {
        filters.dateFrom = new Date(request.query.dateFrom);
      }
      
      if (request.query.dateTo) {
        filters.dateTo = new Date(request.query.dateTo);
      }
      
      const operations = await this.operationService.listAllOperations(filters);
      
      const response: ApiResponse<Operation[]> = {
        success: true,
        data: operations,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async deleteOperation(
    request: FastifyRequest<{ Params: OperationParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber, operationNumber } = request.params;
      
      await this.operationService.deleteOperation(workOrderNumber, operationNumber);
      
      const response: ApiResponse = {
        success: true,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(204).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  // Status management endpoints

  async updateOperationStatus(
    request: FastifyRequest<{ 
      Params: OperationParams; 
      Body: UpdateStatusRequest 
    }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber, operationNumber } = request.params;
      const { status } = request.body;
      
      const operation = await this.operationService.updateOperationStatus(
        workOrderNumber, 
        operationNumber, 
        status
      );
      
      const response: ApiResponse<Operation> = {
        success: true,
        data: operation,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async releaseOperation(
    request: FastifyRequest<{ Params: OperationParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber, operationNumber } = request.params;
      
      const operation = await this.operationService.releaseOperation(workOrderNumber, operationNumber);
      
      const response: ApiResponse<Operation> = {
        success: true,
        data: operation,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async holdOperation(
    request: FastifyRequest<{ Params: OperationParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber, operationNumber } = request.params;
      
      const operation = await this.operationService.holdOperation(workOrderNumber, operationNumber);
      
      const response: ApiResponse<Operation> = {
        success: true,
        data: operation,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async startOperation(
    request: FastifyRequest<{ Params: OperationParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber, operationNumber } = request.params;
      
      const operation = await this.operationService.startOperation(workOrderNumber, operationNumber);
      
      const response: ApiResponse<Operation> = {
        success: true,
        data: operation,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async completeOperation(
    request: FastifyRequest<{ Params: OperationParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber, operationNumber } = request.params;
      
      const operation = await this.operationService.completeOperation(workOrderNumber, operationNumber);
      
      const response: ApiResponse<Operation> = {
        success: true,
        data: operation,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  // Quantity management endpoints

  async updateOperationQuantities(
    request: FastifyRequest<{ 
      Params: OperationParams; 
      Body: UpdateQuantitiesRequest 
    }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber, operationNumber } = request.params;
      const { confirmedQuantity, scrapQuantity } = request.body;
      
      const operation = await this.operationService.updateOperationQuantities(
        workOrderNumber, 
        operationNumber, 
        confirmedQuantity, 
        scrapQuantity
      );
      
      const response: ApiResponse<Operation> = {
        success: true,
        data: operation,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  // Work center management endpoints

  async getOperationsByWorkCenter(
    request: FastifyRequest<{ Params: WorkCenterParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workCenter } = request.params;
      
      const operations = await this.operationService.getOperationsByWorkCenter(workCenter);
      
      const response: ApiResponse<Operation[]> = {
        success: true,
        data: operations,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async getAvailableWorkCenters(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const workCenters = await this.operationService.getAvailableWorkCenters();
      
      const response: ApiResponse<string[]> = {
        success: true,
        data: workCenters,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  private handleError(error: unknown, reply: FastifyReply): void {
    if (error instanceof MESError) {
      const statusCode = this.getStatusCodeFromErrorCode(error.code);
      
      const response: ApiResponse = {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          details: error.details,
        },
        timestamp: new Date().toISOString(),
      };
      
      reply.code(statusCode).send(response);
      return;
    }

    // Handle Zod validation errors
    if (error && typeof error === 'object' && 'issues' in error) {
      const response: ApiResponse = {
        success: false,
        error: {
          code: ErrorCodes.VALIDATION_FAILED,
          message: 'Validation failed',
          details: error,
        },
        timestamp: new Date().toISOString(),
      };
      
      reply.code(400).send(response);
      return;
    }

    // Handle unexpected errors
    const response: ApiResponse = {
      success: false,
      error: {
        code: ErrorCodes.INTERNAL_SERVER_ERROR,
        message: 'Internal server error',
      },
      timestamp: new Date().toISOString(),
    };
    
    reply.code(500).send(response);
  }

  private getStatusCodeFromErrorCode(errorCode: ErrorCodes): number {
    switch (errorCode) {
      case ErrorCodes.VALIDATION_FAILED:
      case ErrorCodes.REQUIRED_FIELD_MISSING:
      case ErrorCodes.INVALID_FORMAT:
      case ErrorCodes.NEGATIVE_QUANTITY:
        return 400;
      
      case ErrorCodes.OPERATION_NOT_FOUND:
      case ErrorCodes.WORK_ORDER_NOT_FOUND:
      case ErrorCodes.MATERIAL_NOT_FOUND:
        return 404;
      
      case ErrorCodes.DUPLICATE_KEY:
        return 409;
      
      case ErrorCodes.INVALID_STATE_TRANSITION:
      case ErrorCodes.WORK_ORDER_LOCKED:
      case ErrorCodes.QUANTITY_EXCEEDED:
      case ErrorCodes.FOREIGN_KEY_VIOLATION:
      case ErrorCodes.CONSTRAINT_VIOLATION:
        return 422;
      
      case ErrorCodes.DATABASE_ERROR:
      case ErrorCodes.TRANSACTION_FAILED:
      case ErrorCodes.CONCURRENCY_CONFLICT:
      case ErrorCodes.INTERNAL_SERVER_ERROR:
      default:
        return 500;
    }
  }
}

// Fastify route registration function
export async function operationRoutes(
  fastify: FastifyInstance,
  operationRepository: OperationRepository
): Promise<void> {
  const { OperationServiceImpl } = await import('../services/operation.service');
  const { WorkOrderServiceImpl } = await import('../services/work-order.service');
  const { MaterialServiceImpl } = await import('../services/material.service');
  const { KyselyWorkOrderRepository } = await import('../repositories/work-order.repository');
  const { KyselyMaterialRepository } = await import('../repositories/material.repository');
  
  const materialRepository = new KyselyMaterialRepository(fastify.db);
  const workOrderRepository = new KyselyWorkOrderRepository(fastify.db);
  const materialService = new MaterialServiceImpl(materialRepository);
  const workOrderService = new WorkOrderServiceImpl(workOrderRepository, materialService);
  const operationService = new OperationServiceImpl(operationRepository, workOrderService);
  const operationController = new OperationController(operationService);

  // Operation CRUD endpoints
  fastify.post('/', {
    schema: {
      description: 'Create a new operation',
      tags: ['Operations'],
      body: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber', 'workCenter', 'plannedQuantity'],
        properties: {
          workOrderNumber: { type: 'string', minLength: 1 },
          operationNumber: { type: 'string', minLength: 1, maxLength: 10 },
          workCenter: { type: 'string', minLength: 1, maxLength: 20 },
          plannedQuantity: { type: 'number', minimum: 0.01 },
        },
      },
      response: {
        201: {
          type: 'object',
          properties: {
            success: { type: 'boolean' },
            data: {
              type: 'object',
              properties: {
                workOrderNumber: { type: 'string' },
                operationNumber: { type: 'string' },
                workCenter: { type: 'string' },
                plannedQuantity: { type: 'number' },
                confirmedQuantity: { type: 'number' },
                scrapQuantity: { type: 'number' },
                status: { type: 'string' },
                createdAt: { type: 'string', format: 'date-time' },
                updatedAt: { type: 'string', format: 'date-time' },
              },
            },
            timestamp: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  }, operationController.createOperation.bind(operationController));

  fastify.get('/:workOrderNumber/:operationNumber', {
    schema: {
      description: 'Get operation by work order number and operation number',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
          operationNumber: { type: 'string' },
        },
      },
    },
  }, operationController.getOperation.bind(operationController));

  fastify.get('/work-order/:workOrderNumber', {
    schema: {
      description: 'List operations for a specific work order',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
        },
      },
    },
  }, operationController.listOperationsByWorkOrder.bind(operationController));

  fastify.get('/', {
    schema: {
      description: 'List all operations with optional filters',
      tags: ['Operations'],
      querystring: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['Open', 'Release', 'Holding', 'On Process', 'Complete'] },
          workCenter: { type: 'string' },
          workOrderNumber: { type: 'string' },
          dateFrom: { type: 'string', format: 'date' },
          dateTo: { type: 'string', format: 'date' },
        },
      },
    },
  }, operationController.listAllOperations.bind(operationController));

  fastify.delete('/:workOrderNumber/:operationNumber', {
    schema: {
      description: 'Delete operation by work order number and operation number',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
          operationNumber: { type: 'string' },
        },
      },
    },
  }, operationController.deleteOperation.bind(operationController));

  // Status management endpoints
  fastify.put('/:workOrderNumber/:operationNumber/status', {
    schema: {
      description: 'Update operation status',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
          operationNumber: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        required: ['status'],
        properties: {
          status: { type: 'string', enum: ['Open', 'Release', 'Holding', 'On Process', 'Complete'] },
        },
      },
    },
  }, operationController.updateOperationStatus.bind(operationController));

  fastify.post('/:workOrderNumber/:operationNumber/release', {
    schema: {
      description: 'Release operation (Open → Release)',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
          operationNumber: { type: 'string' },
        },
      },
    },
  }, operationController.releaseOperation.bind(operationController));

  fastify.post('/:workOrderNumber/:operationNumber/hold', {
    schema: {
      description: 'Hold operation (Release/On Process → Holding)',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
          operationNumber: { type: 'string' },
        },
      },
    },
  }, operationController.holdOperation.bind(operationController));

  fastify.post('/:workOrderNumber/:operationNumber/start', {
    schema: {
      description: 'Start operation (Release/Holding → On Process)',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
          operationNumber: { type: 'string' },
        },
      },
    },
  }, operationController.startOperation.bind(operationController));

  fastify.post('/:workOrderNumber/:operationNumber/complete', {
    schema: {
      description: 'Complete operation (On Process → Complete)',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
          operationNumber: { type: 'string' },
        },
      },
    },
  }, operationController.completeOperation.bind(operationController));

  // Quantity management endpoints
  fastify.put('/:workOrderNumber/:operationNumber/quantities', {
    schema: {
      description: 'Update operation quantities',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workOrderNumber', 'operationNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
          operationNumber: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        properties: {
          confirmedQuantity: { type: 'number', minimum: 0 },
          scrapQuantity: { type: 'number', minimum: 0 },
        },
      },
    },
  }, operationController.updateOperationQuantities.bind(operationController));

  // Work center management endpoints
  fastify.get('/work-center/:workCenter', {
    schema: {
      description: 'Get operations by work center',
      tags: ['Operations'],
      params: {
        type: 'object',
        required: ['workCenter'],
        properties: {
          workCenter: { type: 'string' },
        },
      },
    },
  }, operationController.getOperationsByWorkCenter.bind(operationController));

  fastify.get('/metadata/work-centers', {
    schema: {
      description: 'Get available work centers',
      tags: ['Operations'],
    },
  }, operationController.getAvailableWorkCenters.bind(operationController));
}