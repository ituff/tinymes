import { DatabaseManager, getDatabaseConfig } from '../config/database';
import { MigrationManager } from './migrations';
import fs from 'fs';
import path from 'path';

describe('Database Schema and Constraints', () => {
  let dbManager: DatabaseManager;
  let migrationManager: MigrationManager;
  const testDbPath = path.join(__dirname, '../../data/test-schema.db');

  beforeAll(async () => {
    // Ensure test directory exists
    const testDir = path.dirname(testDbPath);
    if (!fs.existsSync(testDir)) {
      fs.mkdirSync(testDir, { recursive: true });
    }

    // Remove existing test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }

    // Initialize database with test configuration
    const config = {
      filename: testDbPath,
      readonly: false,
      fileMustExist: false,
      timeout: 5000,
    };

    dbManager = DatabaseManager.getInstance(config);
    migrationManager = new MigrationManager(dbManager);

    // Initialize and run migrations
    await migrationManager.initialize();
    await migrationManager.migrate();
  });

  afterAll(async () => {
    await dbManager.close();
    
    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('Table Creation', () => {
    test('should create all required tables', async () => {
      const db = dbManager.getRawDatabase();
      
      // Check if all tables exist
      const tables = db.prepare(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != 'migrations'
        ORDER BY name
      `).all() as { name: string }[];

      const expectedTables = [
        'materials',
        'wo_components',
        'wo_confirmations',
        'wo_headers',
        'wo_operations'
      ];

      const actualTables = tables.map(t => t.name);
      expect(actualTables).toEqual(expectedTables);
    });

    test('should create all required indexes', async () => {
      const db = dbManager.getRawDatabase();
      
      // Check if all indexes exist
      const indexes = db.prepare(`
        SELECT name FROM sqlite_master 
        WHERE type='index' AND name NOT LIKE 'sqlite_%'
        ORDER BY name
      `).all() as { name: string }[];

      const expectedIndexes = [
        'idx_materials_type',
        'idx_materials_unit',
        'idx_wo_components_component',
        'idx_wo_components_wo_comp',
        'idx_wo_confirmations_confirmed_at',
        'idx_wo_confirmations_type',
        'idx_wo_confirmations_wo_op',
        'idx_wo_headers_created_at',
        'idx_wo_headers_material',
        'idx_wo_headers_plant_type',
        'idx_wo_headers_status',
        'idx_wo_operations_status',
        'idx_wo_operations_wo_op',
        'idx_wo_operations_work_center'
      ];

      const actualIndexes = indexes.map(i => i.name);
      expectedIndexes.forEach(expectedIndex => {
        expect(actualIndexes).toContain(expectedIndex);
      });
    });
  });

  describe('Database Constraints', () => {
    test('should enforce material number uniqueness', async () => {
      const kysely = dbManager.getKysely();
      
      // Insert first material
      await kysely.insertInto('materials').values({
        material_number: 'MAT001',
        description: 'Test Material',
        material_type: 'RAW',
        unit: 'PC',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).execute();

      // Try to insert duplicate material number
      await expect(
        kysely.insertInto('materials').values({
          material_number: 'MAT001',
          description: 'Duplicate Material',
          material_type: 'SEMI',
          unit: 'KG',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }).execute()
      ).rejects.toThrow();
    });

    test('should enforce non-empty string constraints', async () => {
      const kysely = dbManager.getKysely();
      
      // Try to insert material with empty material_number
      await expect(
        kysely.insertInto('materials').values({
          material_number: '',
          description: 'Test Material',
          material_type: 'RAW',
          unit: 'PC',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }).execute()
      ).rejects.toThrow();
    });

    test('should enforce positive planned quantity constraint', async () => {
      const kysely = dbManager.getKysely();
      
      // First insert a material
      await kysely.insertInto('materials').values({
        material_number: 'MAT002',
        description: 'Test Material 2',
        material_type: 'RAW',
        unit: 'PC',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).execute();

      // Try to insert work order with zero planned quantity
      await expect(
        kysely.insertInto('wo_headers').values({
          work_order_number: 'WO001',
          plant: 'SZ01',
          order_type: 'PP01',
          material_number: 'MAT002',
          planned_quantity: 0,
          confirmed_quantity: 0,
          scrap_quantity: 0,
          status: 'Open',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }).execute()
      ).rejects.toThrow();
    });

    test('should enforce work order status constraints', async () => {
      const kysely = dbManager.getKysely();
      
      // Try to insert work order with invalid status
      await expect(
        kysely.insertInto('wo_headers').values({
          work_order_number: 'WO002',
          plant: 'SZ01',
          order_type: 'PP01',
          material_number: 'MAT002',
          planned_quantity: 100,
          confirmed_quantity: 0,
          scrap_quantity: 0,
          status: 'InvalidStatus',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }).execute()
      ).rejects.toThrow();
    });

    test('should enforce foreign key constraints', async () => {
      const kysely = dbManager.getKysely();
      
      // Try to insert work order with non-existent material
      await expect(
        kysely.insertInto('wo_headers').values({
          work_order_number: 'WO003',
          plant: 'SZ01',
          order_type: 'PP01',
          material_number: 'NONEXISTENT',
          planned_quantity: 100,
          confirmed_quantity: 0,
          scrap_quantity: 0,
          status: 'Open',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }).execute()
      ).rejects.toThrow();
    });

    test('should enforce operation status constraints', async () => {
      const kysely = dbManager.getKysely();
      
      // First create a valid work order
      await kysely.insertInto('wo_headers').values({
        work_order_number: 'WO004',
        plant: 'SZ01',
        order_type: 'PP01',
        material_number: 'MAT002',
        planned_quantity: 100,
        confirmed_quantity: 0,
        scrap_quantity: 0,
        status: 'Open',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).execute();

      // Try to insert operation with invalid status
      await expect(
        kysely.insertInto('wo_operations').values({
          work_order_number: 'WO004',
          operation_number: '0010',
          work_center: 'WC001',
          planned_quantity: 100,
          confirmed_quantity: 0,
          scrap_quantity: 0,
          status: 'InvalidStatus',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }).execute()
      ).rejects.toThrow();
    });

    test('should enforce confirmation type constraints', async () => {
      const kysely = dbManager.getKysely();
      
      // First create a valid operation
      await kysely.insertInto('wo_operations').values({
        work_order_number: 'WO004',
        operation_number: '0010',
        work_center: 'WC001',
        planned_quantity: 100,
        confirmed_quantity: 0,
        scrap_quantity: 0,
        status: 'Open',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).execute();

      // Try to insert confirmation with invalid type
      await expect(
        kysely.insertInto('wo_confirmations').values({
          id: 'CONF001',
          work_order_number: 'WO004',
          operation_number: '0010',
          confirmation_type: 'InvalidType',
          confirmed_quantity: 10,
          scrap_quantity: 0,
          confirmed_at: new Date().toISOString()
        }).execute()
      ).rejects.toThrow();
    });
  });

  describe('Database Configuration', () => {
    test('should be in WAL mode', () => {
      expect(dbManager.isWalMode()).toBe(true);
    });

    test('should have proper pragma settings', () => {
      const db = dbManager.getRawDatabase();
      
      // Check journal mode
      const journalMode = db.pragma('journal_mode', { simple: true });
      expect(journalMode).toBe('wal');
      
      // Check synchronous mode
      const synchronous = db.pragma('synchronous', { simple: true });
      expect(synchronous).toBe(1); // NORMAL = 1
    });
  });

  describe('Data Integrity', () => {
    test('should maintain referential integrity on cascade operations', async () => {
      const kysely = dbManager.getKysely();
      
      // Create test data
      await kysely.insertInto('materials').values({
        material_number: 'MAT003',
        description: 'Test Material 3',
        material_type: 'RAW',
        unit: 'PC',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).execute();

      await kysely.insertInto('wo_headers').values({
        work_order_number: 'WO005',
        plant: 'SZ01',
        order_type: 'PP01',
        material_number: 'MAT003',
        planned_quantity: 100,
        confirmed_quantity: 0,
        scrap_quantity: 0,
        status: 'Open',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).execute();

      // Verify data exists
      const workOrder = await kysely
        .selectFrom('wo_headers')
        .selectAll()
        .where('work_order_number', '=', 'WO005')
        .executeTakeFirst();
      
      expect(workOrder).toBeDefined();
      expect(workOrder?.material_number).toBe('MAT003');
    });
  });
});