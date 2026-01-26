import { DatabaseManager, createDatabaseConfig } from '../config/database';
import { MigrationManager } from '../database/migrations';
import path from 'path';
import fs from 'fs';

// Global test setup
beforeAll(async () => {
  // Ensure test data directory exists
  const testDataDir = path.join(process.cwd(), 'data', 'test');
  if (!fs.existsSync(testDataDir)) {
    fs.mkdirSync(testDataDir, { recursive: true });
  }
});

// Test database utilities
export async function createTestDatabase(): Promise<DatabaseManager> {
  const testDbPath = path.join(process.cwd(), 'data', 'test', `test-${Date.now()}.db`);
  const config = createDatabaseConfig(testDbPath);
  
  const dbManager = DatabaseManager.getInstance(config);
  
  // Run migrations
  const migrationManager = new MigrationManager(dbManager);
  await migrationManager.initialize();
  await migrationManager.migrate();
  
  return dbManager;
}

export async function cleanupTestDatabase(dbManager: DatabaseManager): Promise<void> {
  const dbPath = dbManager.getRawDatabase().name;
  await dbManager.close();
  
  // Clean up test database file
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
  
  // Clean up WAL and SHM files
  const walPath = `${dbPath}-wal`;
  const shmPath = `${dbPath}-shm`;
  
  if (fs.existsSync(walPath)) {
    fs.unlinkSync(walPath);
  }
  
  if (fs.existsSync(shmPath)) {
    fs.unlinkSync(shmPath);
  }
}

// Fast-check configuration
export const FC_CONFIG = {
  numRuns: 100,
  verbose: process.env.NODE_ENV === 'test' ? false : true,
};