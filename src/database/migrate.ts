#!/usr/bin/env tsx

import { DatabaseManager, getDatabaseConfig } from '../config/database';
import { MigrationManager } from './migrations';
import path from 'path';
import fs from 'fs';

async function main(): Promise<void> {
  const command = process.argv[2];
  const targetVersion = process.argv[3];

  // Ensure data directory exists
  const config = getDatabaseConfig();
  const dataDir = path.dirname(config.filename);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // Initialize database manager
  const dbManager = DatabaseManager.getInstance(config);
  const migrationManager = new MigrationManager(dbManager);

  try {
    await migrationManager.initialize();

    switch (command) {
      case 'up':
      case 'migrate':
        console.log('Running migration validation...');
        const validation = await migrationManager.validateMigrations();
        if (!validation.valid) {
          console.error('Migration validation failed:');
          validation.errors.forEach(error => console.error(`  ❌ ${error}`));
          process.exit(1);
        }
        console.log('✅ Migration validation passed');
        await migrationManager.migrate();
        break;
      
      case 'down':
      case 'rollback':
        await migrationManager.rollback(targetVersion);
        break;
      
      case 'status':
        const status = await migrationManager.getStatus();
        
        console.log(`\n📊 Migration Status:`);
        console.log(`Total migrations: ${status.total}`);
        console.log(`Applied: ${status.appliedCount}`);
        console.log(`Pending: ${status.pendingCount}\n`);
        
        if (status.applied.length > 0) {
          console.log('✅ Applied migrations:');
          status.applied.forEach(record => {
            const date = new Date(record.applied_at).toLocaleString();
            console.log(`  ${record.version}: ${record.name} (${date})`);
          });
        }
        
        if (status.pending.length > 0) {
          console.log('\n⏳ Pending migrations:');
          status.pending.forEach(migration => {
            console.log(`  ${migration.version}: ${migration.name}`);
          });
        }
        
        if (status.pending.length === 0 && status.applied.length > 0) {
          console.log('\n🎉 All migrations are up to date!');
        }
        break;
      
      case 'validate':
        const validationResult = await migrationManager.validateMigrations();
        if (validationResult.valid) {
          console.log('✅ All migrations are valid');
        } else {
          console.error('❌ Migration validation failed:');
          validationResult.errors.forEach(error => console.error(`  ${error}`));
          process.exit(1);
        }
        break;
      
      case 'dry-run':
        const dryRunResult = await migrationManager.dryRun();
        console.log(`\n🔍 Dry run results:`);
        console.log(`Migrations to apply: ${dryRunResult.migrations.length}`);
        
        if (dryRunResult.migrations.length > 0) {
          console.log('\nMigrations that would be applied:');
          dryRunResult.migrations.forEach(migration => {
            console.log(`  ${migration.version}: ${migration.name}`);
          });
        }
        
        if (dryRunResult.errors.length > 0) {
          console.error('\n❌ Validation errors found:');
          dryRunResult.errors.forEach(error => console.error(`  ${error}`));
          process.exit(1);
        } else {
          console.log('\n✅ No validation errors found');
        }
        break;
      
      default:
        console.log('Usage: tsx migrate.ts <command> [target_version]');
        console.log('Commands:');
        console.log('  up|migrate    - Apply all pending migrations');
        console.log('  down|rollback - Rollback migrations (optionally to target version)');
        console.log('  status        - Show migration status');
        console.log('  validate      - Validate migration files');
        console.log('  dry-run       - Show what migrations would be applied');
        console.log('\nExamples:');
        console.log('  tsx migrate.ts up                    # Apply all pending migrations');
        console.log('  tsx migrate.ts down                  # Rollback last migration');
        console.log('  tsx migrate.ts down 001_initial      # Rollback to specific version');
        console.log('  tsx migrate.ts status                # Show current status');
        console.log('  tsx migrate.ts validate              # Validate all migrations');
        console.log('  tsx migrate.ts dry-run               # Preview pending migrations');
        process.exit(1);
    }
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    await dbManager.close();
  }
}

if (require.main === module) {
  main().catch(console.error);
}