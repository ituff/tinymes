# Database Schema Documentation

## Overview

The Light MES Core system uses SQLite with WAL (Write-Ahead Logging) mode for data persistence. The database schema is designed to support core manufacturing execution system functionality including material management, work order management, operation management, and confirmation tracking.

## Architecture

- **Database Engine**: SQLite with better-sqlite3
- **Query Builder**: Kysely for type-safe database operations
- **Journal Mode**: WAL (Write-Ahead Logging) for better concurrency
- **Migration System**: Version-controlled schema migrations

## Tables

### 1. materials
Stores material master data including material numbers, descriptions, types, and units.

```sql
CREATE TABLE materials (
  material_number TEXT PRIMARY KEY CHECK (length(material_number) > 0),
  description TEXT NOT NULL CHECK (length(description) > 0),
  material_type TEXT NOT NULL CHECK (length(material_type) > 0),
  unit TEXT NOT NULL CHECK (length(unit) > 0),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

**Constraints:**
- Primary key on `material_number`
- All text fields must be non-empty
- All required fields are NOT NULL

**Indexes:**
- `idx_materials_type` - For filtering by material type
- `idx_materials_unit` - For filtering by unit

### 2. wo_headers
Stores work order header information including material references, quantities, and status.

```sql
CREATE TABLE wo_headers (
  work_order_number TEXT PRIMARY KEY CHECK (length(work_order_number) > 0),
  plant TEXT NOT NULL DEFAULT 'SZ01' CHECK (length(plant) > 0),
  order_type TEXT NOT NULL DEFAULT 'PP01' CHECK (length(order_type) > 0),
  material_number TEXT NOT NULL CHECK (length(material_number) > 0),
  planned_quantity REAL NOT NULL CHECK (planned_quantity > 0),
  confirmed_quantity REAL NOT NULL DEFAULT 0 CHECK (confirmed_quantity >= 0),
  scrap_quantity REAL NOT NULL DEFAULT 0 CHECK (scrap_quantity >= 0),
  status TEXT NOT NULL DEFAULT 'Open',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (material_number) REFERENCES materials(material_number),
  CHECK (status IN ('Open', 'Release', 'On Process', 'Complete', 'Closed')),
  CHECK (confirmed_quantity + scrap_quantity <= planned_quantity * 1.1)
);
```

**Constraints:**
- Primary key on `work_order_number`
- Foreign key reference to `materials.material_number`
- Status must be one of: 'Open', 'Release', 'On Process', 'Complete', 'Closed'
- Planned quantity must be positive
- Confirmed and scrap quantities must be non-negative
- Total confirmed + scrap cannot exceed 110% of planned quantity
- Default plant is 'SZ01', default order type is 'PP01'

**Indexes:**
- `idx_wo_headers_material` - For filtering by material
- `idx_wo_headers_status` - For filtering by status
- `idx_wo_headers_created_at` - For date-based queries
- `idx_wo_headers_plant_type` - For filtering by plant and order type

### 3. wo_components
Stores work order component requirements and issued quantities.

```sql
CREATE TABLE wo_components (
  work_order_number TEXT NOT NULL CHECK (length(work_order_number) > 0),
  component_number TEXT NOT NULL CHECK (length(component_number) > 0),
  required_quantity REAL NOT NULL CHECK (required_quantity > 0),
  issued_quantity REAL NOT NULL DEFAULT 0 CHECK (issued_quantity >= 0),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (work_order_number, component_number),
  FOREIGN KEY (work_order_number) REFERENCES wo_headers(work_order_number),
  FOREIGN KEY (component_number) REFERENCES materials(material_number),
  CHECK (issued_quantity <= required_quantity * 1.1)
);
```

**Constraints:**
- Composite primary key on `(work_order_number, component_number)`
- Foreign key references to work orders and materials
- Required quantity must be positive
- Issued quantity cannot exceed 110% of required quantity

**Indexes:**
- `idx_wo_components_component` - For filtering by component
- `idx_wo_components_wo_comp` - For composite lookups

### 4. wo_operations
Stores work order operation details including work centers, quantities, and status.

```sql
CREATE TABLE wo_operations (
  work_order_number TEXT NOT NULL CHECK (length(work_order_number) > 0),
  operation_number TEXT NOT NULL CHECK (length(operation_number) > 0),
  work_center TEXT NOT NULL CHECK (length(work_center) > 0),
  planned_quantity REAL NOT NULL CHECK (planned_quantity > 0),
  confirmed_quantity REAL NOT NULL DEFAULT 0 CHECK (confirmed_quantity >= 0),
  scrap_quantity REAL NOT NULL DEFAULT 0 CHECK (scrap_quantity >= 0),
  status TEXT NOT NULL DEFAULT 'Open',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (work_order_number, operation_number),
  FOREIGN KEY (work_order_number) REFERENCES wo_headers(work_order_number),
  CHECK (status IN ('Open', 'Release', 'Holding', 'On Process', 'Complete')),
  CHECK (confirmed_quantity + scrap_quantity <= planned_quantity * 1.1)
);
```

**Constraints:**
- Composite primary key on `(work_order_number, operation_number)`
- Foreign key reference to work orders
- Status must be one of: 'Open', 'Release', 'Holding', 'On Process', 'Complete'
- Planned quantity must be positive
- Total confirmed + scrap cannot exceed 110% of planned quantity

**Indexes:**
- `idx_wo_operations_work_center` - For filtering by work center
- `idx_wo_operations_status` - For filtering by status
- `idx_wo_operations_wo_op` - For composite lookups

### 5. wo_confirmations
Stores work order confirmation records for tracking production progress.

```sql
CREATE TABLE wo_confirmations (
  id TEXT PRIMARY KEY CHECK (length(id) > 0),
  work_order_number TEXT NOT NULL CHECK (length(work_order_number) > 0),
  operation_number TEXT NOT NULL CHECK (length(operation_number) > 0),
  confirmation_type TEXT NOT NULL,
  confirmed_quantity REAL NOT NULL DEFAULT 0 CHECK (confirmed_quantity >= 0),
  scrap_quantity REAL NOT NULL DEFAULT 0 CHECK (scrap_quantity >= 0),
  confirmed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (work_order_number, operation_number) REFERENCES wo_operations(work_order_number, operation_number),
  CHECK (confirmation_type IN ('Start', 'Pause', 'Complete'))
);
```

**Constraints:**
- Primary key on `id`
- Foreign key reference to operations
- Confirmation type must be one of: 'Start', 'Pause', 'Complete'
- Quantities must be non-negative

**Indexes:**
- `idx_wo_confirmations_confirmed_at` - For time-based queries
- `idx_wo_confirmations_type` - For filtering by confirmation type
- `idx_wo_confirmations_wo_op` - For operation-based lookups

## Migration System

The database uses a version-controlled migration system:

1. **Migration Files**: Located in `src/database/sql/`
2. **Naming Convention**: `001_description.sql`, `002_description.sql`, etc.
3. **Structure**: Each file contains `-- UP` and `-- DOWN` sections
4. **Tracking**: Applied migrations are tracked in the `migrations` table

### Running Migrations

```bash
# Apply all pending migrations
npm run db:migrate up

# Check migration status
npm run db:migrate status

# Rollback migrations
npm run db:migrate down [target_version]
```

## Performance Considerations

### Indexes
All tables have appropriate indexes for common query patterns:
- Primary key lookups
- Foreign key joins
- Status filtering
- Date-based queries
- Work center assignments

### WAL Mode Benefits
- Better read concurrency
- Reduced blocking between readers and writers
- Atomic commits
- Better crash recovery

### Query Optimization
- Use prepared statements (handled by Kysely)
- Leverage indexes for WHERE clauses
- Use composite indexes for multi-column filters
- Consider query patterns when adding new indexes

## Data Integrity

### Referential Integrity
- All foreign keys are properly defined
- Cascading deletes are not used to prevent accidental data loss
- Manual cleanup procedures should be implemented for data archival

### Business Rules
- Work order numbers must follow specific format (enforced at application level)
- Status transitions follow defined state machine (enforced at application level)
- Quantity validations prevent negative values and excessive overruns

### Audit Trail
- All tables include `created_at` and `updated_at` timestamps
- Confirmation records provide detailed operation history
- Consider implementing triggers for automatic `updated_at` maintenance

## Security Considerations

### Access Control
- Database file permissions should be restricted
- Connection strings should be secured
- Consider encryption at rest for sensitive data

### SQL Injection Prevention
- Use Kysely's type-safe query builder
- Never concatenate user input into SQL strings
- Validate all input data before database operations

## Backup and Recovery

### Backup Strategy
- Regular database file backups
- WAL file inclusion in backups
- Point-in-time recovery capabilities
- Test restore procedures regularly

### Disaster Recovery
- Offsite backup storage
- Recovery time objectives (RTO)
- Recovery point objectives (RPO)
- Documentation of recovery procedures

## Monitoring and Maintenance

### Performance Monitoring
- Query execution times
- Index usage statistics
- Database file size growth
- WAL file size and checkpoint frequency

### Maintenance Tasks
- Regular VACUUM operations
- Index rebuilding if needed
- Statistics updates
- Log file rotation

## Future Considerations

### Scalability
- Monitor database size growth
- Consider partitioning strategies for large datasets
- Evaluate migration to PostgreSQL if needed
- Implement read replicas for reporting

### Schema Evolution
- Plan for backward compatibility
- Version control all schema changes
- Test migrations thoroughly
- Document breaking changes

### Integration
- API versioning for schema changes
- Data export/import capabilities
- Integration with external systems
- Real-time data synchronization needs