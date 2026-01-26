import Database from 'better-sqlite3';
import { Kysely, SqliteDialect } from 'kysely';
import path from 'path';
import { DatabaseSchema } from '../types/database';

export interface DatabaseConfig {
  filename: string;
  readonly: boolean;
  fileMustExist: boolean;
  timeout: number;
  verbose?: (message?: unknown, ...additionalArgs: unknown[]) => void;
}

export class DatabaseManager {
  private static instance: DatabaseManager;
  private db: Database.Database;
  private kysely: Kysely<DatabaseSchema>;

  private constructor(config: DatabaseConfig) {
    // Initialize better-sqlite3 with WAL mode forced
    this.db = new Database(config.filename, {
      readonly: config.readonly,
      fileMustExist: config.fileMustExist,
      timeout: config.timeout,
      verbose: config.verbose,
    });

    // Force WAL mode as per requirement 6.2
    this.db.pragma('journal_mode = WAL');
    this.db.pragma('synchronous = NORMAL');
    this.db.pragma('cache_size = 1000');
    this.db.pragma('temp_store = memory');
    this.db.pragma('mmap_size = 268435456'); // 256MB

    // Initialize Kysely with the SQLite dialect
    this.kysely = new Kysely<DatabaseSchema>({
      dialect: new SqliteDialect({
        database: this.db,
      }),
    });
  }

  public static getInstance(config?: DatabaseConfig): DatabaseManager {
    if (!DatabaseManager.instance) {
      if (!config) {
        throw new Error('Database configuration required for first initialization');
      }
      DatabaseManager.instance = new DatabaseManager(config);
    }
    return DatabaseManager.instance;
  }

  public getKysely(): Kysely<DatabaseSchema> {
    return this.kysely;
  }

  public getRawDatabase(): Database.Database {
    return this.db;
  }

  public async close(): Promise<void> {
    await this.kysely.destroy();
    this.db.close();
  }

  public isWalMode(): boolean {
    const result = this.db.pragma('journal_mode', { simple: true });
    return result === 'wal';
  }

  public async transaction<T>(fn: (trx: Kysely<DatabaseSchema>) => Promise<T>): Promise<T> {
    return await this.kysely.transaction().execute(fn);
  }
}

// Default configuration factory
export function createDatabaseConfig(
  filename: string = path.join(process.cwd(), 'data', 'mes.db'),
  options: Partial<DatabaseConfig> = {}
): DatabaseConfig {
  return {
    filename,
    readonly: false,
    fileMustExist: false,
    timeout: 5000,
    ...options,
  };
}

// Environment-based configuration
export function getDatabaseConfig(): DatabaseConfig {
  const env = process.env.NODE_ENV || 'development';
  const dbPath = process.env.DATABASE_PATH || path.join(process.cwd(), 'data');
  
  const configs = {
    development: createDatabaseConfig(path.join(dbPath, 'mes-dev.db')),
    test: createDatabaseConfig(path.join(dbPath, 'mes-test.db')),
    production: createDatabaseConfig(path.join(dbPath, 'mes.db')),
  };

  return configs[env as keyof typeof configs] || configs.development;
}