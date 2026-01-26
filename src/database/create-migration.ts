#!/usr/bin/env tsx

import fs from 'fs/promises';
import path from 'path';

async function createMigration(name: string): Promise<void> {
  if (!name) {
    console.error('Usage: tsx create-migration.ts <migration_name>');
    console.error('Example: tsx create-migration.ts add_user_table');
    process.exit(1);
  }

  // Generate version number based on timestamp
  const now = new Date();
  const version = String(now.getFullYear()).slice(-2) +
                  String(now.getMonth() + 1).padStart(2, '0') +
                  String(now.getDate()).padStart(2, '0') +
                  String(now.getHours()).padStart(2, '0') +
                  String(now.getMinutes()).padStart(2, '0');

  // Clean up the name
  const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const filename = `${version}_${cleanName}.sql`;

  // Migration template
  const template = `-- UP
-- Add your migration SQL here
-- Example:
-- CREATE TABLE example_table (
--   id INTEGER PRIMARY KEY,
--   name TEXT NOT NULL,
--   created_at DATETIME DEFAULT CURRENT_TIMESTAMP
-- );

-- DOWN
-- Add your rollback SQL here
-- Example:
-- DROP TABLE IF EXISTS example_table;
`;

  const migrationsDir = path.join(__dirname, 'sql');
  const filePath = path.join(migrationsDir, filename);

  try {
    // Ensure migrations directory exists
    await fs.mkdir(migrationsDir, { recursive: true });

    // Check if file already exists
    try {
      await fs.access(filePath);
      console.error(`Migration file ${filename} already exists`);
      process.exit(1);
    } catch (error) {
      // File doesn't exist, which is what we want
    }

    // Write the migration file
    await fs.writeFile(filePath, template);

    console.log(`✅ Created migration: ${filename}`);
    console.log(`📁 Location: ${filePath}`);
    console.log('\n📝 Next steps:');
    console.log('1. Edit the migration file to add your SQL');
    console.log('2. Test your migration with: tsx migrate.ts dry-run');
    console.log('3. Apply the migration with: tsx migrate.ts up');
  } catch (error) {
    console.error('❌ Failed to create migration:', error);
    process.exit(1);
  }
}

const migrationName = process.argv[2];
createMigration(migrationName).catch(console.error);