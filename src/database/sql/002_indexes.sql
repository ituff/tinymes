-- UP
-- Performance optimization indexes for core tables

-- Materials table indexes
CREATE INDEX idx_materials_type ON materials(material_type);
CREATE INDEX idx_materials_unit ON materials(unit);

-- Work order headers indexes
CREATE INDEX idx_wo_headers_material ON wo_headers(material_number);
CREATE INDEX idx_wo_headers_status ON wo_headers(status);
CREATE INDEX idx_wo_headers_created_at ON wo_headers(created_at);
CREATE INDEX idx_wo_headers_plant_type ON wo_headers(plant, order_type);

-- Work order components indexes
CREATE INDEX idx_wo_components_component ON wo_components(component_number);
CREATE INDEX idx_wo_components_wo_comp ON wo_components(work_order_number, component_number);

-- Work order operations indexes
CREATE INDEX idx_wo_operations_work_center ON wo_operations(work_center);
CREATE INDEX idx_wo_operations_status ON wo_operations(status);
CREATE INDEX idx_wo_operations_wo_op ON wo_operations(work_order_number, operation_number);

-- Work order confirmations indexes
CREATE INDEX idx_wo_confirmations_confirmed_at ON wo_confirmations(confirmed_at);
CREATE INDEX idx_wo_confirmations_type ON wo_confirmations(confirmation_type);
CREATE INDEX idx_wo_confirmations_wo_op ON wo_confirmations(work_order_number, operation_number);

-- DOWN
-- Drop all performance indexes
DROP INDEX IF EXISTS idx_wo_confirmations_wo_op;
DROP INDEX IF EXISTS idx_wo_confirmations_type;
DROP INDEX IF EXISTS idx_wo_confirmations_confirmed_at;
DROP INDEX IF EXISTS idx_wo_operations_wo_op;
DROP INDEX IF EXISTS idx_wo_operations_status;
DROP INDEX IF EXISTS idx_wo_operations_work_center;
DROP INDEX IF EXISTS idx_wo_components_wo_comp;
DROP INDEX IF EXISTS idx_wo_components_component;
DROP INDEX IF EXISTS idx_wo_headers_plant_type;
DROP INDEX IF EXISTS idx_wo_headers_created_at;
DROP INDEX IF EXISTS idx_wo_headers_status;
DROP INDEX IF EXISTS idx_wo_headers_material;
DROP INDEX IF EXISTS idx_materials_unit;
DROP INDEX IF EXISTS idx_materials_type;