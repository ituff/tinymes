import { MESApplication } from './app';
import { getServerConfig } from '../config/server';
import { createTestDatabase, cleanupTestDatabase } from '../test/setup';
import { DatabaseManager } from '../config/database';

describe('MESApplication', () => {
  let app: MESApplication;
  let dbManager: DatabaseManager;

  beforeEach(async () => {
    dbManager = await createTestDatabase();
    const config = getServerConfig();
    app = new MESApplication(config, dbManager);
  });

  afterEach(async () => {
    await app.stop();
    await cleanupTestDatabase(dbManager);
  });

  describe('server initialization', () => {
    it('should create Fastify application instance', () => {
      const fastifyApp = app.getApp();
      expect(fastifyApp).toBeDefined();
      expect(typeof fastifyApp.listen).toBe('function');
    });

    it('should register health check endpoint', async () => {
      const fastifyApp = app.getApp();
      
      const response = await fastifyApp.inject({
        method: 'GET',
        url: '/health'
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.status).toBe('healthy');
      expect(body.data.database).toContain('WAL mode');
    });

    it('should register API info endpoint', async () => {
      const fastifyApp = app.getApp();
      
      const response = await fastifyApp.inject({
        method: 'GET',
        url: '/api/v1/info'
      });

      expect(response.statusCode).toBe(200);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.data.version).toBe('1.0.0');
      expect(body.data.environment).toBeDefined();
    });

    it('should handle 404 errors with proper format', async () => {
      const fastifyApp = app.getApp();
      
      const response = await fastifyApp.inject({
        method: 'GET',
        url: '/nonexistent'
      });

      expect(response.statusCode).toBe(404);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error).toBeDefined();
      expect(body.error.code).toBe('MES-1001');
      expect(body.timestamp).toBeDefined();
    });
  });

  describe('middleware integration', () => {
    it('should add security headers', async () => {
      const fastifyApp = app.getApp();
      
      const response = await fastifyApp.inject({
        method: 'GET',
        url: '/health'
      });

      // Check for security headers added by helmet
      expect(response.headers['x-frame-options']).toBeDefined();
      expect(response.headers['x-content-type-options']).toBeDefined();
    });

    it('should add response time header', async () => {
      const fastifyApp = app.getApp();
      
      const response = await fastifyApp.inject({
        method: 'GET',
        url: '/health'
      });

      expect(response.headers['x-response-time']).toBeDefined();
      expect(response.headers['x-response-time']).toMatch(/\d+ms/);
    });
  });
});