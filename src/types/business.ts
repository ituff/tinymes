// Business entity enums
export enum WorkOrderStatus {
  OPEN = 'Open',
  RELEASE = 'Release',
  ON_PROCESS = 'On Process',
  COMPLETE = 'Complete',
  CLOSED = 'Closed',
}

export enum OperationStatus {
  OPEN = 'Open',
  RELEASE = 'Release',
  HOLDING = 'Holding',
  ON_PROCESS = 'On Process',
  COMPLETE = 'Complete',
}

export enum ConfirmationType {
  START = 'Start',
  PAUSE = 'Pause',
  COMPLETE = 'Complete',
}

// Business entity interfaces
export interface Material {
  materialNumber: string;
  description: string;
  materialType: string;
  unit: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkOrder {
  workOrderNumber: string;
  plant: string;
  orderType: string;
  materialNumber: string;
  plannedQuantity: number;
  confirmedQuantity: number;
  scrapQuantity: number;
  status: WorkOrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkOrderComponent {
  workOrderNumber: string;
  componentNumber: string;
  requiredQuantity: number;
  issuedQuantity: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Operation {
  workOrderNumber: string;
  operationNumber: string;
  workCenter: string;
  plannedQuantity: number;
  confirmedQuantity: number;
  scrapQuantity: number;
  status: OperationStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface Confirmation {
  id: string;
  workOrderNumber: string;
  operationNumber: string;
  confirmationType: ConfirmationType;
  confirmedQuantity: number;
  scrapQuantity: number;
  confirmedAt: Date;
}

// Business constants
export const BUSINESS_CONSTANTS = {
  PLANT_CODE: 'SZ01',
  ORDER_TYPE: 'PP01',
  WORK_ORDER_NUMBER_FORMAT: /^\d{8}\d{4}$/,
} as const;