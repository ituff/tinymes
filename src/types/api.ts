import { z } from 'zod';
import { WorkOrderStatus, OperationStatus, ConfirmationType } from './business';

// Validation schemas using Zod
export const CreateMaterialSchema = z.object({
  materialNumber: z.string().min(1).max(18),
  description: z.string().min(1).max(100),
  materialType: z.string().min(1).max(20),
  unit: z.string().min(1).max(10),
});

export const UpdateMaterialSchema = z.object({
  description: z.string().min(1).max(100).optional(),
  materialType: z.string().min(1).max(20).optional(),
  unit: z.string().min(1).max(10).optional(),
});

export const CreateWorkOrderSchema = z.object({
  materialNumber: z.string().min(1).max(18),
  plannedQuantity: z.number().positive(),
});

export const CreateOperationSchema = z.object({
  workOrderNumber: z.string().min(1),
  operationNumber: z.string().min(1).max(10),
  workCenter: z.string().min(1).max(20),
  plannedQuantity: z.number().positive(),
});

export const CreateConfirmationSchema = z.object({
  workOrderNumber: z.string().min(1),
  operationNumber: z.string().min(1).max(10),
  confirmationType: z.nativeEnum(ConfirmationType),
  confirmedQuantity: z.number().min(0),
  scrapQuantity: z.number().min(0).default(0),
});

// Request/Response DTOs
export type CreateMaterialRequest = z.infer<typeof CreateMaterialSchema>;
export type UpdateMaterialRequest = z.infer<typeof UpdateMaterialSchema>;
export type CreateWorkOrderRequest = z.infer<typeof CreateWorkOrderSchema>;
export type CreateOperationRequest = z.infer<typeof CreateOperationSchema>;
export type CreateConfirmationRequest = z.infer<typeof CreateConfirmationSchema>;

// API Response types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Error codes
export enum ErrorCodes {
  // Validation errors (1000-1999)
  VALIDATION_FAILED = 'MES-1001',
  REQUIRED_FIELD_MISSING = 'MES-1002',
  INVALID_FORMAT = 'MES-1003',
  NEGATIVE_QUANTITY = 'MES-1004',
  
  // Business logic errors (2000-2999)
  INVALID_STATE_TRANSITION = 'MES-2001',
  WORK_ORDER_LOCKED = 'MES-2002',
  QUANTITY_EXCEEDED = 'MES-2003',
  MATERIAL_NOT_FOUND = 'MES-2004',
  WORK_ORDER_NOT_FOUND = 'MES-2005',
  OPERATION_NOT_FOUND = 'MES-2006',
  
  // Data integrity errors (3000-3999)
  DUPLICATE_KEY = 'MES-3001',
  FOREIGN_KEY_VIOLATION = 'MES-3002',
  CONSTRAINT_VIOLATION = 'MES-3003',
  
  // System errors (4000-4999)
  DATABASE_ERROR = 'MES-4001',
  TRANSACTION_FAILED = 'MES-4002',
  CONCURRENCY_CONFLICT = 'MES-4003',
  INTERNAL_SERVER_ERROR = 'MES-4004',
}

export class MESError extends Error {
  constructor(
    public code: ErrorCodes,
    message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'MESError';
  }
}