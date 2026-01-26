// Database table interfaces for Kysely
export interface MaterialTable {
  material_number: string;
  description: string;
  material_type: string;
  unit: string;
  created_at: string;
  updated_at: string;
}

export interface WorkOrderHeaderTable {
  work_order_number: string;
  plant: string;
  order_type: string;
  material_number: string;
  planned_quantity: number;
  confirmed_quantity: number;
  scrap_quantity: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface WorkOrderComponentTable {
  work_order_number: string;
  component_number: string;
  required_quantity: number;
  issued_quantity: number;
  created_at: string;
  updated_at: string;
}

export interface WorkOrderOperationTable {
  work_order_number: string;
  operation_number: string;
  work_center: string;
  planned_quantity: number;
  confirmed_quantity: number;
  scrap_quantity: number;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface WorkOrderConfirmationTable {
  id: string;
  work_order_number: string;
  operation_number: string;
  confirmation_type: string;
  confirmed_quantity: number;
  scrap_quantity: number;
  confirmed_at: string;
}

// Complete database schema
export interface DatabaseSchema {
  materials: MaterialTable;
  wo_headers: WorkOrderHeaderTable;
  wo_components: WorkOrderComponentTable;
  wo_operations: WorkOrderOperationTable;
  wo_confirmations: WorkOrderConfirmationTable;
}