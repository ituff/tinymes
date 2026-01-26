import { MigrationManager } from './migrations';
import { createTestDatabase, cleanupTestDatabase } from '../test/setup';
import { DatabaseManager } from '../config/database';
import fs from 'fs/promises';
import path from 'path';

describe('MigrationManager', () => {
  let dbManager: DatabaseManager;
  let migrationManager: MigrationManager;
  let testMigrationsPath: string;

  beforeEach(async () => {
    dbManager = await createTestDatabase();
    
    // Create a temporary migrations directory for testing
    testMigrationsPath = path.join(process.cwd(), 'data', 'test', `migrations-${Date.now()}`);
    await fs.mkdir(testMigrationsPath, { recursive: true });
    
    migrationManager = new MigrationManager(dbManager, testMigrationsPath);
  });

  afterEach(async () => {
    await cleanupTestDatabase(dbManager);
    
    // Clean up test migrations directory
    try {
      await fs.rm(testMigrationsPath, { recursive: true, force: true });
    } catch (error) {
      // Ignore cleanup errors
    }
  });

  describe('initialization', () => {
    it('should initialize migrations table with enhanced schema', async () => {
      await migrationManager.initialize();
      
      const db = dbManager.getRawDatabase();
      const result = db.prepare(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name='migrations'
      `).get();
      
      expect(result).toBeDefined();
      
      // Check that all columns exist
      const columns = db.prepare(`PRAGMA table_info(migrations)`).all() as any[];
      const columnNames = columns.map(col => col.name);
      
      expect(columnNames).toContain('version');
      expect(columnNames).toContain('name');
      expect(columnNames).toContain('checksum');
      expect(columnNames).toContain('applied_at');
      expect(columnNames).toContain('execution_time_ms');
    });
  });

  describe('migration tracking', () => {
    beforeEach(async () => {
      await migrationManager.initialize();
    });

    it('should track applied migrations with metadata', async () => {
      // Create a test migration file
      const migrationContent = `-- UP
CREATE TABLE test_table (id INTEGER PRIMARY KEY);

-- DOWN
DROP TABLE test_table;`;
      
      await fs.writeFile(
        path.join(testMigrationsPath, '001_test_migration.sql'),
        migrationContent
      );
      
      await migrationManager.migrate();
      
      const appliedMigrations = await migrationManager.getAppliedMigrations();
      expect(appliedMigrations.length).toBe(1);
      expect(appliedMigrations[0].version).toBe('001_test_migration');
      expect(appliedMigrations[0].name).toBe('test migration');
      expect(appliedMigrations[0].checksum).toBeDefined();
      expect(appliedMigrations[0].applied_at).toBeDefined();
    });

    it('should identify pending migrations correctly', async () => {
      // Create test migration files
      await fs.writeFile(
        path.join(testMigrationsPath, '001_first.sql'),
        '-- UP\nCREATE TABLE first (id INTEGER);\n-- DOWN\nDROP TABLE first;'
      );
      
      await fs.writeFile(
        path.join(testMigrationsPath, '002_second.sql'),
        '-- UP\nCREATE TABLE second (id INTEGER);\n-- DOWN\nDROP TABLE second;'
      );
      
      const pendingMigrations = await migrationManager.getPendingMigrations();
      expect(pendingMigrations.length).toBe(2);
      expect(pendingMigrations[0].version).toBe('001_first');
      expect(pendingMigrations[1].version).toBe('002_second');
    });

    it('should provide comprehensive migration status', async () => {
      // Create and apply one migration
      await fs.writeFile(
        path.join(testMigrationsPath, '001_applied.sql'),
        '-- UP\nCREATE TABLE applied (id INTEGER);\n-- DOWN\nDROP TABLE applied;'
      );
      
      await migrationManager.migrate();
      
      // Create another pending migration
      await fs.writeFile(
        path.join(testMigrationsPath, '002_pending.sql'),
        '-- UP\nCREATE TABLE pending (id INTEGER);\n-- DOWN\nDROP TABLE pending;'
      );
      
      const status = await migrationManager.getStatus();
      expect(status.total).toBe(2);
      expect(status.appliedCount).toBe(1);
      expect(status.pendingCount).toBe(1);
      expect(status.applied[0].version).toBe('001_applied');
      expect(status.pending[0].version).toBe('002_pending');
    });
  });

  describe('migration execution', () => {
    beforeEach(async () => {
      await migrationManager.initialize();
    });

    it('should apply migrations successfully', async () => {
      const migrationContent = `-- UP
CREATE TABLE migration_test (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

-- DOWN
DROP TABLE migration_test;`;
      
      await fs.writeFile(
        path.join(testMigrationsPath, '001_create_test_table.sql'),
        migrationContent
      );
      
      await migrationManager.migrate();
      
      // Verify table was created
      const db = dbManager.getRawDatabase();
      const result = db.prepare(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name='migration_test'
      `).get();
      
      expect(result).toBeDefined();
      
      // Verify migration was recorded
      const appliedMigrations = await migrationManager.getAppliedMigrations();
      expect(appliedMigrations.length).toBe(1);
      expect(appliedMigrations[0].version).toBe('001_create_test_table');
    });

    it('should handle migration failures gracefully', async () => {
      const invalidMigrationContent = `-- UP
CREATE TABLE invalid_syntax (
  id INTEGER PRIMARY KEY,
  INVALID SQL SYNTAX HERE
);

-- DOWN
DROP TABLE invalid_syntax;`;
      
      await fs.writeFile(
        path.join(testMigrationsPath, '001_invalid.sql'),
        invalidMigrationContent
      );
      
      await expect(migrationManager.migrate()).rejects.toThrow();
      
      // Verify no migration was recorded
      const appliedMigrations = await migrationManager.getAppliedMigrations();
      expect(appliedMigrations.length).toBe(0);
    });
  });

  describe('rollback functionality', () => {
    beforeEach(async () => {
      await migrationManager.initialize();
    });

    it('should rollback the last migration', async () => {
      // Create and apply a migration
      const migrationContent = `-- UP
CREATE TABLE rollback_test (id INTEGER PRIMARY KEY);

-- DOWN
DROP TABLE rollback_test;`;
      
      await fs.writeFile(
        path.join(testMigrationsPath, '001_rollback_test.sql'),
        migrationContent
      );
      
      await migrationManager.migrate();
      
      // Verify table exists
      const db = dbManager.getRawDatabase();
      let result = db.prepare(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name='rollback_test'
      `).get();
      expect(result).toBeDefined();
      
      // Rollback
      await migrationManager.rollback();
      
      // Verify table was dropped
      result = db.prepare(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name='rollback_test'
      `).get();
      expect(result).toBeUndefined();
      
      // Verify migration record was removed
      const appliedMigrations = await migrationManager.getAppliedMigrations();
      expect(appliedMigrations.length).toBe(0);
    });

    it('should rollback to a specific version', async () => {
      // Create and apply multiple migrations
      await fs.writeFile(
        path.join(testMigrationsPath, '001_first.sql'),
        '-- UP\nCREATE TABLE first (id INTEGER);\n-- DOWN\nDROP TABLE first;'
      );
      
      await fs.writeFile(
        path.join(testMigrationsPath, '002_second.sql'),
        '-- UP\nCREATE TABLE second (id INTEGER);\n-- DOWN\nDROP TABLE second;'
      );
      
      await fs.writeFile(
        path.join(testMigrationsPath, '003_third.sql'),
        '-- UP\nCREATE TABLE third (id INTEGER);\n-- DOWN\nDROP TABLE third;'
      );
      
      await migrationManager.migrate();
      
      // Rollback to version 001
      await migrationManager.rollback('001_first');
      
      const appliedMigrations = await migrationManager.getAppliedMigrations();
      expect(appliedMigrations.length).toBe(1);
      expect(appliedMigrations[0].version).toBe('001_first');
    });

    it('should fail rollback when no DOWN section exists', async () => {
      const migrationContent = `-- UP
CREATE TABLE no_rollback (id INTEGER PRIMARY KEY);

-- DOWN
`;
      
      await fs.writeFile(
        path.join(testMigrationsPath, '001_no_rollback.sql'),
        migrationContent
      );
      
      await migrationManager.migrate();
      
      await expect(migrationManager.rollback()).rejects.toThrow('has no rollback script');
    });
  });

  describe('validation', () => {
    beforeEach(async () => {
      await migrationManager.initialize();
    });

    it('should validate migration files', async () => {
      // Create valid migration
      await fs.writeFile(
        path.join(testMigrationsPath, '001_valid.sql'),
        '-- UP\nCREATE TABLE valid (id INTEGER);\n-- DOWN\nDROP TABLE valid;'
      );
      
      const validation = await migrationManager.validateMigrations();
      expect(validation.valid).toBe(true);
      expect(validation.errors).toHaveLength(0);
    });

    it('should detect missing UP section', async () => {
      await fs.writeFile(
        path.join(testMigrationsPath, '001_invalid.sql'),
        '-- DOWN\nDROP TABLE invalid;'
      );
      
      const validation = await migrationManager.validateMigrations();
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(error => error.includes('missing UP section'))).toBe(true);
    });

    it('should detect empty DOWN section', async () => {
      await fs.writeFile(
        path.join(testMigrationsPath, '001_no_down.sql'),
        '-- UP\nCREATE TABLE no_down (id INTEGER);\n-- DOWN\n'
      );
      
      const validation = await migrationManager.validateMigrations();
      expect(validation.valid).toBe(false);
      expect(validation.errors.some(error => error.includes('empty DOWN section'))).toBe(true);
    });

    it('should perform dry run validation', async () => {
      await fs.writeFile(
        path.join(testMigrationsPath, '001_dry_run.sql'),
        '-- UP\nCREATE TABLE dry_run (id INTEGER);\n-- DOWN\nDROP TABLE dry_run;'
      );
      
      const dryRun = await migrationManager.dryRun();
      expect(dryRun.migrations.length).toBe(1);
      expect(dryRun.errors.length).toBe(0);
      expect(dryRun.migrations[0].version).toBe('001_dry_run');
    });
  });

  describe('checksum validation', () => {
    beforeEach(async () => {
      await migrationManager.initialize();
    });

    it('should calculate and store checksums', async () => {
      const migrationContent = `-- UP
CREATE TABLE checksum_test (id INTEGER PRIMARY KEY);

-- DOWN
DROP TABLE checksum_test;`;
      
      await fs.writeFile(
        path.join(testMigrationsPath, '001_checksum.sql'),
        migrationContent
      );
      
      await migrationManager.migrate();
      
      const appliedMigrations = await migrationManager.getAppliedMigrations();
      expect(appliedMigrations[0].checksum).toBeDefined();
      expect(appliedMigrations[0].checksum.length).toBe(32); // MD5 hash length
    });
  });
});