import { DatabaseManager, createDatabaseConfig } from './database';
import { createTestDatabase, cleanupTestDatabase } from '../test/setup';
import path from 'path';

describe('DatabaseManager', () => {
  let dbManager: DatabaseManager;

  beforeEach(async () => {
    dbManager = await createTestDatabase();
  });

  afterEach(async () => {
    await cleanupTestDatabase(dbManager);
  });

  describe('WAL mode configuration', () => {
    it('should enforce WAL mode as per requirement 6.2', () => {
      expect(dbManager.isWalMode()).toBe(true);
    });

    it('should provide Kysely query builder instance', () => {
      const kysely = dbManager.getKysely();
      expect(kysely).toBeDefined();
      expect(typeof kysely.selectFrom).toBe('function');
    });

    it('should provide raw database instance', () => {
      const rawDb = dbManager.getRawDatabase();
      expect(rawDb).toBeDefined();
      expect(typeof rawDb.prepare).toBe('function');
    });
  });

  describe('transaction support', () => {
    it('should support database transactions', async () => {
      const result = await dbManager.transaction(async (trx) => {
        // Simple transaction test
        return 'transaction_success';
      });

      expect(result).toBe('transaction_success');
    });
  });

  describe('configuration', () => {
    it('should create valid database configuration', () => {
      const config = createDatabaseConfig('/test/path/test.db');
      
      expect(config.filename).toBe('/test/path/test.db');
      expect(config.readonly).toBe(false);
      expect(config.fileMustExist).toBe(false);
      expect(config.timeout).toBe(5000);
    });

    it('should merge custom options with defaults', () => {
      const config = createDatabaseConfig('/test/path/test.db', {
        readonly: true,
        timeout: 10000,
      });
      
      expect(config.readonly).toBe(true);
      expect(config.timeout).toBe(10000);
      expect(config.fileMustExist).toBe(false); // Should keep default
    });
  });
});