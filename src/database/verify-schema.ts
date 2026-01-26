#!/usr/bin/env tsx

import { DatabaseManager } from '../config/database';
import { MigrationManager } from './migrations';
import fs from 'fs';
import path from 'path';

async function verifySchema(): Promise<void> {
  const testDbPath = path.join(__dirname, '../../data/verify-schema.db');
  
  try {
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

    const dbManager = DatabaseManager.getInstance(config);
    const migrationManager = new MigrationManager(dbManager);

    console.log('🔧 Initializing database and running migrations...');
    
    // Initialize and run migrations
    await migrationManager.initialize();
    await migrationManager.migrate();

    console.log('✅ Migrations completed successfully');

    // Verify WAL mode
    const isWalMode = dbManager.isWalMode();
    console.log(`📊 WAL Mode: ${isWalMode ? '✅ Enabled' : '❌ Disabled'}`);

    const db = dbManager.getRawDatabase();

    // Check tables
    console.log('\n📋 Checking tables...');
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

    expectedTables.forEach(tableName => {
      const exists = tables.some(t => t.name === tableName);
      console.log(`  ${tableName}: ${exists ? '✅' : '❌'}`);
    });

    // Check indexes
    console.log('\n🔍 Checking indexes...');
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

    expectedIndexes.forEach(indexName => {
      const exists = indexes.some(i => i.name === indexName);
      console.log(`  ${indexName}: ${exists ? '✅' : '❌'}`);
    });

    // Test basic constraints
    console.log('\n🛡️  Testing constraints...');
    
    try {
      // Test material insertion
      await dbManager.getKysely().insertInto('materials').values({
        material_number: 'MAT001',
        description: 'Test Material',
        material_type: 'RAW',
        unit: 'PC',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).execute();
      console.log('  Material insertion: ✅');

      // Test work order insertion
      await dbManager.getKysely().insertInto('wo_headers').values({
        work_order_number: 'WO001',
        plant: 'SZ01',
        order_type: 'PP01',
        material_number: 'MAT001',
        planned_quantity: 100,
        confirmed_quantity: 0,
        scrap_quantity: 0,
        status: 'Open',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }).execute();
      console.log('  Work order insertion: ✅');

      // Test constraint violation (duplicate material)
      try {
        await dbManager.getKysely().insertInto('materials').values({
          material_number: 'MAT001', // Duplicate
          description: 'Duplicate Material',
          material_type: 'SEMI',
          unit: 'KG',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }).execute();
        console.log('  Duplicate constraint: ❌ (should have failed)');
      } catch (error) {
        console.log('  Duplicate constraint: ✅ (correctly rejected)');
      }

      // Test foreign key constraint
      try {
        await dbManager.getKysely().insertInto('wo_headers').values({
          work_order_number: 'WO002',
          plant: 'SZ01',
          order_type: 'PP01',
          material_number: 'NONEXISTENT', // Invalid foreign key
          planned_quantity: 100,
          confirmed_quantity: 0,
          scrap_quantity: 0,
          status: 'Open',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        }).execute();
        console.log('  Foreign key constraint: ❌ (should have failed)');
      } catch (error) {
        console.log('  Foreign key constraint: ✅ (correctly rejected)');
      }

    } catch (error) {
      console.error('  Constraint testing failed:', error);
    }

    console.log('\n🎉 Schema verification completed!');

    await dbManager.close();

    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }

  } catch (error) {
    console.error('❌ Schema verification failed:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  verifySchema().catch(console.error);
}