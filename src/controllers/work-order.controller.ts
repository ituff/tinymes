import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { WorkOrderService } from '../services/work-order.service';
import { WorkOrderRepository } from '../repositories/work-order.repository';
import { 
  CreateWorkOrderRequest, 
  CreateWorkOrderSchema,
  ApiResponse,
  ErrorCodes,
  MESError 
} from '../types/api';
import { WorkOrder, WorkOrderStatus } from '../types/business';
import { WorkOrderFilters } from '../repositories/work-order.repository';

interface WorkOrderQueryParams {
  status?: WorkOrderStatus;
  materialNumber?: string;
  plant?: string;
  orderType?: string;
  dateFrom?: string;
  dateTo?: string;
}

interface WorkOrderParams {
  workOrderNumber: string;
}

export class WorkOrderController {
  constructor(private workOrderService: WorkOrderService) {}

  async createWorkOrder(
    request: FastifyRequest<{ Body: CreateWorkOrderRequest }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      // Validate request body
      const validatedData = CreateWorkOrderSchema.parse(request.body);
      
      const workOrder = await this.workOrderService.createWorkOrder(validatedData);
      
      const response: ApiResponse<WorkOrder> = {
        success: true,
        data: workOrder,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(201).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async getWorkOrder(
    request: FastifyRequest<{ Params: WorkOrderParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber } = request.params;
      
      const workOrder = await this.workOrderService.getWorkOrder(workOrderNumber);
      
      const response: ApiResponse<WorkOrder> = {
        success: true,
        data: workOrder,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async listWorkOrders(
    request: FastifyRequest<{ Querystring: WorkOrderQueryParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const filters: WorkOrderFilters = {};
      
      if (request.query.status) {
        filters.status = request.query.status;
      }
      
      if (request.query.materialNumber) {
        filters.materialNumber = request.query.materialNumber;
      }
      
      if (request.query.plant) {
        filters.plant = request.query.plant;
      }
      
      if (request.query.orderType) {
        filters.orderType = request.query.orderType;
      }
      
      if (request.query.dateFrom) {
        filters.dateFrom = new Date(request.query.dateFrom);
      }
      
      if (request.query.dateTo) {
        filters.dateTo = new Date(request.query.dateTo);
      }
      
      const workOrders = await this.workOrderService.listWorkOrders(filters);
      
      const response: ApiResponse<WorkOrder[]> = {
        success: true,
        data: workOrders,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  // State transition endpoints (Requirements 3.1-3.5)

  async releaseWorkOrder(
    request: FastifyRequest<{ Params: WorkOrderParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber } = request.params;
      
      const workOrder = await this.workOrderService.releaseWorkOrder(workOrderNumber);
      
      const response: ApiResponse<WorkOrder> = {
        success: true,
        data: workOrder,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async startWorkOrder(
    request: FastifyRequest<{ Params: WorkOrderParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber } = request.params;
      
      const workOrder = await this.workOrderService.startWorkOrder(workOrderNumber);
      
      const response: ApiResponse<WorkOrder> = {
        success: true,
        data: workOrder,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async completeWorkOrder(
    request: FastifyRequest<{ Params: WorkOrderParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber } = request.params;
      
      const workOrder = await this.workOrderService.completeWorkOrder(workOrderNumber);
      
      const response: ApiResponse<WorkOrder> = {
        success: true,
        data: workOrder,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async closeWorkOrder(
    request: FastifyRequest<{ Params: WorkOrderParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber } = request.params;
      
      const workOrder = await this.workOrderService.closeWorkOrder(workOrderNumber);
      
      const response: ApiResponse<WorkOrder> = {
        success: true,
        data: workOrder,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  // Status query endpoints

  async getWorkOrderStatus(
    request: FastifyRequest<{ Params: WorkOrderParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber } = request.params;
      
      const status = await this.workOrderService.getWorkOrderStatus(workOrderNumber);
      
      const response: ApiResponse<{ status: WorkOrderStatus }> = {
        success: true,
        data: { status },
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async getAllowedTransitions(
    request: FastifyRequest<{ Params: WorkOrderParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { workOrderNumber } = request.params;
      
      const allowedTransitions = await this.workOrderService.getAllowedTransitions(workOrderNumber);
      
      const response: ApiResponse<{ allowedTransitions: WorkOrderStatus[] }> = {
        success: true,
        data: { allowedTransitions },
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
export async function workOrderRoutes(
  fastify: FastifyInstance,
  workOrderRepository: WorkOrderRepository
): Promise<void> {
  const { WorkOrderServiceImpl } = await import('../services/work-order.service');
  const { MaterialServiceImpl } = await import('../services/material.service');
  const { KyselyMaterialRepository } = await import('../repositories/material.repository');
  
  const materialRepository = new KyselyMaterialRepository(fastify.db);
  const materialService = new MaterialServiceImpl(materialRepository);
  const workOrderService = new WorkOrderServiceImpl(workOrderRepository, materialService);
  const workOrderController = new WorkOrderController(workOrderService);

  // Work Order CRUD endpoints
  fastify.post('/', {
    schema: {
      description: 'Create a new work order',
      tags: ['Work Orders'],
      body: {
        type: 'object',
        required: ['materialNumber', 'plannedQuantity'],
        properties: {
          materialNumber: { type: 'string', minLength: 1, maxLength: 18 },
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
                plant: { type: 'string' },
                orderType: { type: 'string' },
                materialNumber: { type: 'string' },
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
  }, workOrderController.createWorkOrder.bind(workOrderController));

  fastify.get('/:workOrderNumber', {
    schema: {
      description: 'Get work order by work order number',
      tags: ['Work Orders'],
      params: {
        type: 'object',
        required: ['workOrderNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
        },
      },
    },
  }, workOrderController.getWorkOrder.bind(workOrderController));

  fastify.get('/', {
    schema: {
      description: 'List work orders with optional filters',
      tags: ['Work Orders'],
      querystring: {
        type: 'object',
        properties: {
          status: { type: 'string', enum: ['Open', 'Release', 'On Process', 'Complete', 'Closed'] },
          materialNumber: { type: 'string' },
          plant: { type: 'string' },
          orderType: { type: 'string' },
          dateFrom: { type: 'string', format: 'date' },
          dateTo: { type: 'string', format: 'date' },
        },
      },
    },
  }, workOrderController.listWorkOrders.bind(workOrderController));

  // State transition endpoints (Requirements 3.1-3.5)
  fastify.post('/:workOrderNumber/release', {
    schema: {
      description: 'Release work order (Open → Release)',
      tags: ['Work Orders'],
      params: {
        type: 'object',
        required: ['workOrderNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
        },
      },
    },
  }, workOrderController.releaseWorkOrder.bind(workOrderController));

  fastify.post('/:workOrderNumber/start', {
    schema: {
      description: 'Start work order (Release → On Process)',
      tags: ['Work Orders'],
      params: {
        type: 'object',
        required: ['workOrderNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
        },
      },
    },
  }, workOrderController.startWorkOrder.bind(workOrderController));

  fastify.post('/:workOrderNumber/complete', {
    schema: {
      description: 'Complete work order (On Process → Complete)',
      tags: ['Work Orders'],
      params: {
        type: 'object',
        required: ['workOrderNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
        },
      },
    },
  }, workOrderController.completeWorkOrder.bind(workOrderController));

  fastify.post('/:workOrderNumber/close', {
    schema: {
      description: 'Close work order (Complete → Closed)',
      tags: ['Work Orders'],
      params: {
        type: 'object',
        required: ['workOrderNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
        },
      },
    },
  }, workOrderController.closeWorkOrder.bind(workOrderController));

  // Status query endpoints
  fastify.get('/:workOrderNumber/status', {
    schema: {
      description: 'Get work order status',
      tags: ['Work Orders'],
      params: {
        type: 'object',
        required: ['workOrderNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
        },
      },
    },
  }, workOrderController.getWorkOrderStatus.bind(workOrderController));

  fastify.get('/:workOrderNumber/transitions', {
    schema: {
      description: 'Get allowed status transitions for work order',
      tags: ['Work Orders'],
      params: {
        type: 'object',
        required: ['workOrderNumber'],
        properties: {
          workOrderNumber: { type: 'string' },
        },
      },
    },
  }, workOrderController.getAllowedTransitions.bind(workOrderController));
}