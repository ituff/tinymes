import { MESApplication } from './server/app';
import { DatabaseManager, getDatabaseConfig } from './config/database';
import { getServerConfig } from './config/server';
import { MigrationManager } from './database/migrations';
import path from 'path';
import fs from 'fs';

async function bootstrap(): Promise<void> {
  try {
    // Ensure data directory exists
    const dbConfig = getDatabaseConfig();
    const dataDir = path.dirname(dbConfig.filename);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Initialize database
    const dbManager = DatabaseManager.getInstance(dbConfig);
    
    // Run migrations
    const migrationManager = new MigrationManager(dbManager);
    await migrationManager.initialize();
    
    const pendingMigrations = await migrationManager.getPendingMigrations();
    if (pendingMigrations.length > 0) {
      console.log(`Running ${pendingMigrations.length} pending migrations...`);
      await migrationManager.migrate();
      console.log('Migrations completed successfully');
    }

    // Initialize and start server
    const serverConfig = getServerConfig();
    const app = new MESApplication(serverConfig, dbManager);
    
    // Graceful shutdown handling
    const shutdown = async (signal: string): Promise<void> => {
      console.log(`Received ${signal}, shutting down gracefully...`);
      try {
        await app.stop();
        process.exit(0);
      } catch (error) {
        console.error('Error during shutdown:', error);
        process.exit(1);
      }
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    // Start the server
    await app.start();
  } catch (error) {
    console.error('Failed to start MES application:', error);
    process.exit(1);
  }
}

// Start the application
if (require.main === module) {
  bootstrap().catch(console.error);
}

export { MESApplication };