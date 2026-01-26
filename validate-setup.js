// Simple validation script to check project structure
const fs = require('fs');
const path = require('path');

const requiredFiles = [
  'package.json',
  'tsconfig.json',
  'jest.config.js',
  '.eslintrc.js',
  '.prettierrc',
  '.gitignore',
  'README.md',
  'src/index.ts',
  'src/config/database.ts',
  'src/config/server.ts',
  'src/server/app.ts',
  'src/middleware/error-handler.ts',
  'src/middleware/request-logger.ts',
  'src/database/migrations.ts',
  'src/database/migrate.ts',
  'src/database/sql/001_initial_schema.sql',
  'src/database/sql/002_indexes.sql',
  'src/types/database.ts',
  'src/types/business.ts',
  'src/types/api.ts',
  'src/test/setup.ts'
];

const requiredDirectories = [
  'src',
  'src/config',
  'src/server',
  'src/middleware',
  'src/database',
  'src/database/sql',
  'src/types',
  'src/test'
];

console.log('Validating project structure...\n');

// Check directories
console.log('Checking directories:');
requiredDirectories.forEach(dir => {
  if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
    console.log(`✓ ${dir}`);
  } else {
    console.log(`✗ ${dir} - MISSING`);
  }
});

console.log('\nChecking files:');
requiredFiles.forEach(file => {
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    console.log(`✓ ${file}`);
  } else {
    console.log(`✗ ${file} - MISSING`);
  }
});

// Check package.json content
console.log('\nValidating package.json:');
try {
  const packageJson = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  
  const requiredDeps = [
    'fastify',
    '@fastify/cors',
    '@fastify/helmet',
    '@fastify/rate-limit',
    'better-sqlite3',
    'kysely',
    'uuid',
    'zod'
  ];
  
  const requiredDevDeps = [
    '@types/better-sqlite3',
    '@types/jest',
    '@types/node',
    '@types/uuid',
    'eslint',
    'fast-check',
    'jest',
    'prettier',
    'ts-jest',
    'tsx',
    'typescript'
  ];
  
  console.log('Dependencies:');
  requiredDeps.forEach(dep => {
    if (packageJson.dependencies && packageJson.dependencies[dep]) {
      console.log(`✓ ${dep}`);
    } else {
      console.log(`✗ ${dep} - MISSING`);
    }
  });
  
  console.log('Dev Dependencies:');
  requiredDevDeps.forEach(dep => {
    if (packageJson.devDependencies && packageJson.devDependencies[dep]) {
      console.log(`✓ ${dep}`);
    } else {
      console.log(`✗ ${dep} - MISSING`);
    }
  });
  
} catch (error) {
  console.log('✗ Error reading package.json:', error.message);
}

console.log('\nProject structure validation complete!');