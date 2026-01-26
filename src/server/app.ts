import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { AppConfig } from '../config/server';
import { DatabaseManager } from '../config/database';
import { errorHandler } from '../middleware/error-handler';
import { requestLogger } from '../middleware/request-logger';
import { ApiResponse, ErrorCodes, MESError } from '../types/api';
import { materialRoutes } from '../controllers/material.controller';
import { workOrderRoutes } from '../controllers/work-order.controller';
import { operationRoutes } from '../controllers/operation.controller';
import { KyselyMaterialRepository } from '../repositories/material.repository';
import { KyselyWorkOrderRepository } from '../repositories/work-order.repository';
import { KyselyOperationRepository } from '../repositories/operation.repository';

export class MESApplication {
  private app: FastifyInstance;
  private config: AppConfig;
  private dbManager: DatabaseManager;

  constructor(config: AppConfig, dbManager: DatabaseManager) {
    this.config = config;
    this.dbManager = dbManager;
    this.app = Fastify({
      logger: config.server.logger,
      trustProxy: config.server.trustProxy,
    });

    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private async setupMiddleware(): Promise<void> {
    // Security middleware
    await this.app.register(helmet, {
      contentSecurityPolicy: false, // Disable CSP for API
    });

    // CORS middleware
    await this.app.register(cors, this.config.cors);

    // Rate limiting
    await this.app.register(rateLimit, {
      max: this.config.rateLimit.max,
      timeWindow: this.config.rateLimit.timeWindow,
    });

    // Request logging middleware
    this.app.addHook('onRequest', requestLogger);

    // Database connection hook
    this.app.decorate('db', this.dbManager.getKysely());
    this.app.decorate('rawDb', this.dbManager.getRawDatabase());
  }

  private async setupRoutes(): Promise<void> {
    // Health check endpoint
    this.app.get('/health', async (request, reply) => {
      const response: ApiResponse<{ status: string; database: string }> = {
        success: true,
        data: {
          status: 'healthy',
          database: this.dbManager.isWalMode() ? 'WAL mode active' : 'WAL mode inactive',
        },
        timestamp: new Date().toISOString(),
      };
      return reply.code(200).send(response);
    });

    // API version info
    this.app.get('/api/v1/info', async (request, reply) => {
      const response: ApiResponse<{ version: string; environment: string }> = {
        success: true,
        data: {
          version: '1.0.0',
          environment: this.config.environment,
        },
        timestamp: new Date().toISOString(),
      };
      return reply.code(200).send(response);
    });

    // Register module routes
    const materialRepository = new KyselyMaterialRepository(this.dbManager.getKysely());
    await this.app.register(
      (fastify) => materialRoutes(fastify, materialRepository), 
      { prefix: '/api/v1/materials' }
    );
    
    const workOrderRepository = new KyselyWorkOrderRepository(this.dbManager.getKysely());
    await this.app.register(
      (fastify) => workOrderRoutes(fastify, workOrderRepository),
      { prefix: '/api/v1/work-orders' }
    );
    
    const operationRepository = new KyselyOperationRepository(this.dbManager.getKysely());
    await this.app.register(
      (fastify) => operationRoutes(fastify, operationRepository),
      { prefix: '/api/v1/operations' }
    );
    
    // Additional routes will be added in subsequent tasks
    // await this.app.register(confirmationRoutes, { prefix: '/api/v1/confirmations' });
  }

  private setupErrorHandling(): void {
    this.app.setErrorHandler(errorHandler);

    // Handle 404 errors
    this.app.setNotFoundHandler(async (request, reply) => {
      const response: ApiResponse = {
        success: false,
        error: {
          code: ErrorCodes.VALIDATION_FAILED,
          message: `Route ${request.method} ${request.url} not found`,
        },
        timestamp: new Date().toISOString(),
      };
      return reply.code(404).send(response);
    });
  }

  public async start(): Promise<void> {
    try {
      await this.app.listen({
        host: this.config.server.host,
        port: this.config.server.port,
      });
      
      this.app.log.info(
        `MES Server started on ${this.config.server.host}:${this.config.server.port}`
      );
      this.app.log.info(`Environment: ${this.config.environment}`);
      this.app.log.info(`Database WAL mode: ${this.dbManager.isWalMode() ? 'enabled' : 'disabled'}`);
    } catch (error) {
      this.app.log.error('Failed to start server:', error);
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to start server',
        error
      );
    }
  }

  public async stop(): Promise<void> {
    try {
      await this.app.close();
      await this.dbManager.close();
      this.app.log.info('MES Server stopped gracefully');
    } catch (error) {
      this.app.log.error('Error during server shutdown:', error);
      throw error;
    }
  }

  public getApp(): FastifyInstance {
    return this.app;
  }
}