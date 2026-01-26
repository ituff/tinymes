-- UP
-- Create materials table
CREATE TABLE materials (
  material_number TEXT PRIMARY KEY CHECK (length(material_number) > 0),
  description TEXT NOT NULL CHECK (length(description) > 0),
  material_type TEXT NOT NULL CHECK (length(material_type) > 0),
  unit TEXT NOT NULL CHECK (length(unit) > 0),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Create work order headers table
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
  CHECK (confirmed_quantity + scrap_quantity <= planned_quantity * 1.1) -- Allow 10% overrun
);

-- Create work order components table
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
  CHECK (issued_quantity <= required_quantity * 1.1) -- Allow 10% overrun
);

-- Create work order operations table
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
  CHECK (confirmed_quantity + scrap_quantity <= planned_quantity * 1.1) -- Allow 10% overrun
);

-- Create work order confirmations table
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

-- DOWN
DROP TABLE IF EXISTS wo_confirmations;
DROP TABLE IF EXISTS wo_operations;
DROP TABLE IF EXISTS wo_components;
DROP TABLE IF EXISTS wo_headers;
DROP TABLE IF EXISTS materials;