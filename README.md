# Light MES Core

A lightweight Manufacturing Execution System (MES) designed for small to medium-sized manufacturing enterprises. This system provides core production management functionality including material management, work order management, operation management, and production confirmation systems.

## Features

- **Material Management**: Maintain material master data with type and unit classification
- **Work Order Management**: Create and manage production work orders with status flow control
- **Operation Management**: Define and manage work order operations with work center assignments
- **Production Confirmation**: Record production progress and quantities through confirmation system
- **Database Management**: SQLite with WAL mode for reliable data storage
- **Type Safety**: Full TypeScript implementation with Kysely query builder

## Architecture

The system follows a modular monolithic architecture with clear separation of concerns:

- **Controller Layer**: HTTP request handling and API endpoints
- **Service Layer**: Business logic implementation and validation
- **Repository Layer**: Data access abstraction
- **Database Layer**: SQLite storage with WAL mode

## Technology Stack

- **Runtime**: Node.js 18+
- **Language**: TypeScript
- **Web Framework**: Fastify
- **Database**: SQLite with better-sqlite3
- **Query Builder**: Kysely (type-safe)
- **Testing**: Jest + fast-check (property-based testing)
- **Code Quality**: ESLint + Prettier

## Quick Start

### Prerequisites

- Node.js 18 or higher
- npm or yarn

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd light-mes-core

# Install dependencies
npm install

# Run database migrations
npm run db:migrate

# Start development server
npm run dev
```

### Production Deployment

```bash
# Build the application
npm run build

# Start production server
npm start
```

## Development

### Project Structure

```
src/
├── config/          # Configuration files
├── database/        # Database migrations and management
├── middleware/      # Fastify middleware
├── server/          # Application server setup
├── test/           # Test utilities and setup
├── types/          # TypeScript type definitions
└── index.ts        # Application entry point
```

### Available Scripts

- `npm run build` - Build TypeScript to JavaScript
- `npm run dev` - Start development server with hot reload
- `npm run test` - Run test suite
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Run tests with coverage report
- `npm run lint` - Run ESLint
- `npm run format` - Format code with Prettier
- `npm run db:migrate` - Run database migrations

### Database Management

The system uses SQLite with WAL (Write-Ahead Logging) mode for improved concurrency and reliability.

```bash
# Run migrations
npm run db:migrate

# Check migration status
tsx src/database/migrate.ts status

# Rollback migrations
tsx src/database/migrate.ts rollback
```

### Testing

The project uses a dual testing approach:

- **Unit Tests**: Specific examples and edge cases using Jest
- **Property-Based Tests**: Universal properties using fast-check

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

## API Documentation

### Health Check

```http
GET /health
```

Returns server health status and database connection information.

### API Information

```http
GET /api/v1/info
```

Returns API version and environment information.

## Configuration

### Environment Variables

- `NODE_ENV` - Environment (development, test, production)
- `HOST` - Server host (default: 0.0.0.0)
- `PORT` - Server port (default: 3000)
- `DATABASE_PATH` - Database file path
- `CORS_ORIGIN` - CORS allowed origins
- `RATE_LIMIT_MAX` - Rate limit maximum requests
- `RATE_LIMIT_WINDOW` - Rate limit time window

### Database Configuration

The database is automatically configured with:

- WAL mode enabled for better concurrency
- Optimized pragma settings for performance
- Automatic migration system
- Transaction support

## Business Rules

### Work Order Status Flow

Work orders follow a strict status progression:

1. **Open** → **Release** (下达)
2. **Release** → **On Process** (开始)
3. **On Process** → **Complete** (完工)
4. **Complete** → **Closed** (关闭)

### Data Validation

- All quantities must be non-negative
- Material numbers must be unique
- Work order numbers follow YYYYMMDDXXXX format
- Foreign key relationships are enforced

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.