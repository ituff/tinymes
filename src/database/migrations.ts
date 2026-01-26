import { DatabaseManager } from '../config/database';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

export interface Migration {
  version: string;
  name: string;
  up: string;
  down: string;
  checksum?: string;
}

export interface MigrationRecord {
  version: string;
  name: string;
  checksum: string;
  applied_at: string;
}

export interface MigrationStatus {
  applied: MigrationRecord[];
  pending: Migration[];
  total: number;
  appliedCount: number;
  pendingCount: number;
}

export class MigrationManager {
  private dbManager: DatabaseManager;
  private migrationsPath: string;

  constructor(dbManager: DatabaseManager, migrationsPath?: string) {
    this.dbManager = dbManager;
    this.migrationsPath = migrationsPath || path.join(__dirname, 'sql');
  }

  public async initialize(): Promise<void> {
    const db = this.dbManager.getRawDatabase();
    
    // Create migrations table if it doesn't exist with enhanced schema
    db.exec(`
      CREATE TABLE IF NOT EXISTS migrations (
        version TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        checksum TEXT NOT NULL DEFAULT '',
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        execution_time_ms INTEGER DEFAULT 0
      )
    `);

    // Add checksum column if it doesn't exist (for backward compatibility)
    try {
      db.exec(`ALTER TABLE migrations ADD COLUMN checksum TEXT DEFAULT ''`);
    } catch (error) {
      // Column already exists, ignore error
    }

    try {
      db.exec(`ALTER TABLE migrations ADD COLUMN execution_time_ms INTEGER DEFAULT 0`);
    } catch (error) {
      // Column already exists, ignore error
    }
  }

  public async getAppliedMigrations(): Promise<MigrationRecord[]> {
    const db = this.dbManager.getRawDatabase();
    const stmt = db.prepare(`
      SELECT version, name, COALESCE(checksum, '') as checksum, applied_at 
      FROM migrations 
      ORDER BY version
    `);
    return stmt.all() as MigrationRecord[];
  }

  public async getAppliedMigrationVersions(): Promise<string[]> {
    const applied = await this.getAppliedMigrations();
    return applied.map(record => record.version);
  }

  public async getPendingMigrations(): Promise<Migration[]> {
    const allMigrations = await this.loadMigrations();
    const appliedVersions = await this.getAppliedMigrationVersions();
    
    return allMigrations.filter(migration => 
      !appliedVersions.includes(migration.version)
    );
  }

  public async getStatus(): Promise<MigrationStatus> {
    const applied = await this.getAppliedMigrations();
    const pending = await this.getPendingMigrations();
    const allMigrations = await this.loadMigrations();

    return {
      applied,
      pending,
      total: allMigrations.length,
      appliedCount: applied.length,
      pendingCount: pending.length,
    };
  }

  public async migrate(): Promise<void> {
    const pendingMigrations = await this.getPendingMigrations();
    
    if (pendingMigrations.length === 0) {
      console.log('No pending migrations');
      return;
    }

    console.log(`Found ${pendingMigrations.length} pending migrations`);
    const db = this.dbManager.getRawDatabase();
    
    for (const migration of pendingMigrations) {
      console.log(`Applying migration: ${migration.version} - ${migration.name}`);
      
      const startTime = Date.now();
      
      try {
        const transaction = db.transaction(() => {
          // Execute migration SQL
          db.exec(migration.up);
          
          // Record migration as applied with checksum
          const stmt = db.prepare(`
            INSERT INTO migrations (version, name, checksum, execution_time_ms) 
            VALUES (?, ?, ?, ?)
          `);
          const executionTime = Date.now() - startTime;
          stmt.run(migration.version, migration.name, migration.checksum || '', executionTime);
        });
        
        transaction();
        console.log(`Migration ${migration.version} applied successfully (${Date.now() - startTime}ms)`);
      } catch (error) {
        console.error(`Migration ${migration.version} failed:`, error);
        throw new Error(`Migration ${migration.version} failed: ${error}`);
      }
    }
    
    console.log(`Successfully applied ${pendingMigrations.length} migrations`);
  }

  public async rollback(targetVersion?: string): Promise<void> {
    const appliedVersions = await this.getAppliedMigrationVersions();
    const allMigrations = await this.loadMigrations();
    
    if (appliedVersions.length === 0) {
      console.log('No migrations to rollback');
      return;
    }

    const db = this.dbManager.getRawDatabase();
    let migrationsToRollback: string[];

    if (targetVersion) {
      // Rollback to specific version (exclusive)
      const targetIndex = appliedVersions.indexOf(targetVersion);
      if (targetIndex === -1) {
        throw new Error(`Target version ${targetVersion} not found in applied migrations`);
      }
      migrationsToRollback = appliedVersions.slice(targetIndex + 1).reverse();
    } else {
      // Rollback only the last migration
      const lastVersion = appliedVersions[appliedVersions.length - 1];
      if (!lastVersion) {
        console.log('No migrations to rollback');
        return;
      }
      migrationsToRollback = [lastVersion];
    }

    if (migrationsToRollback.length === 0) {
      console.log('No migrations to rollback');
      return;
    }

    console.log(`Rolling back ${migrationsToRollback.length} migrations`);

    for (const version of migrationsToRollback) {
      const migration = allMigrations.find(m => m.version === version);
      if (!migration) {
        throw new Error(`Migration ${version} not found`);
      }

      if (!migration.down || migration.down.trim() === '') {
        throw new Error(`Migration ${version} has no rollback script`);
      }

      console.log(`Rolling back migration: ${migration.version} - ${migration.name}`);
      
      try {
        const transaction = db.transaction(() => {
          // Execute rollback SQL
          db.exec(migration.down);
          
          // Remove migration record
          const stmt = db.prepare('DELETE FROM migrations WHERE version = ?');
          stmt.run(migration.version);
        });
        
        transaction();
        console.log(`Migration ${migration.version} rolled back successfully`);
      } catch (error) {
        console.error(`Rollback of migration ${migration.version} failed:`, error);
        throw new Error(`Rollback of migration ${migration.version} failed: ${error}`);
      }
    }
    
    console.log(`Successfully rolled back ${migrationsToRollback.length} migrations`);
  }

  public async validateMigrations(): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];
    
    try {
      const allMigrations = await this.loadMigrations();
      const appliedRecords = await this.getAppliedMigrations();
      
      // Check for missing migration files
      for (const record of appliedRecords) {
        const migration = allMigrations.find(m => m.version === record.version);
        if (!migration) {
          errors.push(`Applied migration ${record.version} not found in migration files`);
        } else if (migration.checksum && record.checksum && migration.checksum !== record.checksum) {
          errors.push(`Migration ${record.version} checksum mismatch - file may have been modified`);
        }
      }
      
      // Check for duplicate versions
      const versions = allMigrations.map(m => m.version);
      const duplicates = versions.filter((version, index) => versions.indexOf(version) !== index);
      if (duplicates.length > 0) {
        errors.push(`Duplicate migration versions found: ${duplicates.join(', ')}`);
      }
      
      // Check migration file format
      for (const migration of allMigrations) {
        if (!migration.up || migration.up.trim() === '') {
          errors.push(`Migration ${migration.version} has empty UP section`);
        }
        if (!migration.down || migration.down.trim() === '') {
          errors.push(`Migration ${migration.version} has empty DOWN section`);
        }
      }
      
    } catch (error) {
      errors.push(`Validation failed: ${error}`);
    }
    
    return {
      valid: errors.length === 0,
      errors,
    };
  }

  public async dryRun(): Promise<{ migrations: Migration[]; errors: string[] }> {
    const errors: string[] = [];
    const pendingMigrations = await this.getPendingMigrations();
    
    // Validate each pending migration
    for (const migration of pendingMigrations) {
      try {
        // Basic SQL syntax validation (very basic)
        if (!migration.up.trim()) {
          errors.push(`Migration ${migration.version}: Empty UP section`);
        }
        if (!migration.down.trim()) {
          errors.push(`Migration ${migration.version}: Empty DOWN section`);
        }
      } catch (error) {
        errors.push(`Migration ${migration.version}: ${error}`);
      }
    }
    
    return {
      migrations: pendingMigrations,
      errors,
    };
  }

  private calculateChecksum(content: string): string {
    return crypto.createHash('md5').update(content).digest('hex');
  }

  private async loadMigrations(): Promise<Migration[]> {
    try {
      const files = await fs.readdir(this.migrationsPath);
      const migrationFiles = files
        .filter(file => file.endsWith('.sql'))
        .sort();

      const migrations: Migration[] = [];

      for (const file of migrationFiles) {
        const filePath = path.join(this.migrationsPath, file);
        const content = await fs.readFile(filePath, 'utf-8');
        
        // Parse migration file (expecting -- UP and -- DOWN sections)
        const upMatch = content.match(/-- UP\s*\n([\s\S]*?)(?=-- DOWN|\s*$)/i);
        const downMatch = content.match(/-- DOWN\s*\n([\s\S]*?)$/i);
        
        if (!upMatch) {
          throw new Error(`Migration ${file} missing UP section`);
        }

        const version = file.replace('.sql', '');
        const name = version.replace(/^\d+[-_]/, '').replace(/[-_]/g, ' ');
        const checksum = this.calculateChecksum(content);

        migrations.push({
          version,
          name,
          up: upMatch[1].trim(),
          down: downMatch ? downMatch[1].trim() : '',
          checksum,
        });
      }

      return migrations;
    } catch (error) {
      throw new Error(`Failed to load migrations: ${error}`);
    }
  }
}