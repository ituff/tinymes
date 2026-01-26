import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { MaterialService } from '../services/material.service';
import { MaterialRepository } from '../repositories/material.repository';
import { 
  CreateMaterialRequest, 
  UpdateMaterialRequest, 
  CreateMaterialSchema,
  UpdateMaterialSchema,
  ApiResponse,
  ErrorCodes,
  MESError 
} from '../types/api';
import { Material } from '../types/business';
import { MaterialFilters } from '../repositories/material.repository';

interface MaterialQueryParams {
  materialType?: string;
  unit?: string;
  search?: string;
}

interface MaterialParams {
  materialNumber: string;
}

export class MaterialController {
  constructor(private materialService: MaterialService) {}

  async createMaterial(
    request: FastifyRequest<{ Body: CreateMaterialRequest }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      // Validate request body
      const validatedData = CreateMaterialSchema.parse(request.body);
      
      const material = await this.materialService.createMaterial(validatedData);
      
      const response: ApiResponse<Material> = {
        success: true,
        data: material,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(201).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async getMaterial(
    request: FastifyRequest<{ Params: MaterialParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { materialNumber } = request.params;
      
      const material = await this.materialService.getMaterial(materialNumber);
      
      const response: ApiResponse<Material> = {
        success: true,
        data: material,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async updateMaterial(
    request: FastifyRequest<{ 
      Params: MaterialParams; 
      Body: UpdateMaterialRequest 
    }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { materialNumber } = request.params;
      
      // Validate request body
      const validatedData = UpdateMaterialSchema.parse(request.body);
      
      const material = await this.materialService.updateMaterial(materialNumber, validatedData);
      
      const response: ApiResponse<Material> = {
        success: true,
        data: material,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async deleteMaterial(
    request: FastifyRequest<{ Params: MaterialParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const { materialNumber } = request.params;
      
      await this.materialService.deleteMaterial(materialNumber);
      
      const response: ApiResponse = {
        success: true,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(204).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async listMaterials(
    request: FastifyRequest<{ Querystring: MaterialQueryParams }>,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const filters: MaterialFilters = {};
      
      if (request.query.materialType) {
        filters.materialType = request.query.materialType;
      }
      
      if (request.query.unit) {
        filters.unit = request.query.unit;
      }
      
      if (request.query.search) {
        filters.search = request.query.search;
      }
      
      const materials = await this.materialService.listMaterials(filters);
      
      const response: ApiResponse<Material[]> = {
        success: true,
        data: materials,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async getMaterialTypes(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const materialTypes = await this.materialService.getMaterialTypes();
      
      const response: ApiResponse<string[]> = {
        success: true,
        data: materialTypes,
        timestamp: new Date().toISOString(),
      };
      
      reply.code(200).send(response);
    } catch (error) {
      this.handleError(error, reply);
    }
  }

  async getMaterialUnits(
    request: FastifyRequest,
    reply: FastifyReply
  ): Promise<void> {
    try {
      const materialUnits = await this.materialService.getMaterialUnits();
      
      const response: ApiResponse<string[]> = {
        success: true,
        data: materialUnits,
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
      
      case ErrorCodes.MATERIAL_NOT_FOUND:
        return 404;
      
      case ErrorCodes.DUPLICATE_KEY:
        return 409;
      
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
export async function materialRoutes(
  fastify: FastifyInstance,
  materialRepository: MaterialRepository
): Promise<void> {
  const materialService = new (await import('../services/material.service')).MaterialServiceImpl(materialRepository);
  const materialController = new MaterialController(materialService);

  // Material CRUD endpoints
  fastify.post('/', {
    schema: {
      description: 'Create a new material',
      tags: ['Materials'],
      body: {
        type: 'object',
        required: ['materialNumber', 'description', 'materialType', 'unit'],
        properties: {
          materialNumber: { type: 'string', minLength: 1, maxLength: 18 },
          description: { type: 'string', minLength: 1, maxLength: 100 },
          materialType: { type: 'string', minLength: 1, maxLength: 20 },
          unit: { type: 'string', minLength: 1, maxLength: 10 },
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
                materialNumber: { type: 'string' },
                description: { type: 'string' },
                materialType: { type: 'string' },
                unit: { type: 'string' },
                createdAt: { type: 'string', format: 'date-time' },
                updatedAt: { type: 'string', format: 'date-time' },
              },
            },
            timestamp: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  }, materialController.createMaterial.bind(materialController));

  fastify.get('/:materialNumber', {
    schema: {
      description: 'Get material by material number',
      tags: ['Materials'],
      params: {
        type: 'object',
        required: ['materialNumber'],
        properties: {
          materialNumber: { type: 'string' },
        },
      },
    },
  }, materialController.getMaterial.bind(materialController));

  fastify.put('/:materialNumber', {
    schema: {
      description: 'Update material by material number',
      tags: ['Materials'],
      params: {
        type: 'object',
        required: ['materialNumber'],
        properties: {
          materialNumber: { type: 'string' },
        },
      },
      body: {
        type: 'object',
        properties: {
          description: { type: 'string', minLength: 1, maxLength: 100 },
          materialType: { type: 'string', minLength: 1, maxLength: 20 },
          unit: { type: 'string', minLength: 1, maxLength: 10 },
        },
      },
    },
  }, materialController.updateMaterial.bind(materialController));

  fastify.delete('/:materialNumber', {
    schema: {
      description: 'Delete material by material number',
      tags: ['Materials'],
      params: {
        type: 'object',
        required: ['materialNumber'],
        properties: {
          materialNumber: { type: 'string' },
        },
      },
    },
  }, materialController.deleteMaterial.bind(materialController));

  fastify.get('/', {
    schema: {
      description: 'List materials with optional filters',
      tags: ['Materials'],
      querystring: {
        type: 'object',
        properties: {
          materialType: { type: 'string' },
          unit: { type: 'string' },
          search: { type: 'string' },
        },
      },
    },
  }, materialController.listMaterials.bind(materialController));

  // Metadata endpoints
  fastify.get('/metadata/types', {
    schema: {
      description: 'Get available material types',
      tags: ['Materials'],
    },
  }, materialController.getMaterialTypes.bind(materialController));

  fastify.get('/metadata/units', {
    schema: {
      description: 'Get available material units',
      tags: ['Materials'],
    },
  }, materialController.getMaterialUnits.bind(materialController));
}