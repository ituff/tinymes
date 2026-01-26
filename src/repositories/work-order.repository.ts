import { Kysely } from 'kysely';
import { DatabaseSchema, WorkOrderHeaderTable } from '../types/database';
import { WorkOrder, WorkOrderStatus, BUSINESS_CONSTANTS } from '../types/business';
import { ErrorCodes, MESError } from '../types/api';

export interface WorkOrderFilters {
  status?: WorkOrderStatus;
  materialNumber?: string;
  plant?: string;
  orderType?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export interface WorkOrderRepository {
  create(workOrder: Omit<WorkOrder, 'workOrderNumber' | 'plant' | 'orderType' | 'confirmedQuantity' | 'scrapQuantity' | 'status' | 'createdAt' | 'updatedAt'>): Promise<WorkOrder>;
  findByWorkOrderNumber(workOrderNumber: string): Promise<WorkOrder | null>;
  update(workOrderNumber: string, updates: Partial<Omit<WorkOrder, 'workOrderNumber' | 'plant' | 'orderType' | 'createdAt'>>): Promise<WorkOrder>;
  findAll(filters?: WorkOrderFilters): Promise<WorkOrder[]>;
  exists(workOrderNumber: string): Promise<boolean>;
  generateWorkOrderNumber(): Promise<string>;
}

export class KyselyWorkOrderRepository implements WorkOrderRepository {
  constructor(private db: Kysely<DatabaseSchema>) {}

  async create(workOrder: Omit<WorkOrder, 'workOrderNumber' | 'plant' | 'orderType' | 'confirmedQuantity' | 'scrapQuantity' | 'status' | 'createdAt' | 'updatedAt'>): Promise<WorkOrder> {
    try {
      const now = new Date().toISOString();
      
      // Generate work order number
      const workOrderNumber = await this.generateWorkOrderNumber();
      
      const workOrderRow: Omit<WorkOrderHeaderTable, 'created_at' | 'updated_at'> & {
        created_at: string;
        updated_at: string;
      } = {
        work_order_number: workOrderNumber,
        plant: BUSINESS_CONSTANTS.PLANT_CODE, // Fixed as 'SZ01' per requirement 2.2
        order_type: BUSINESS_CONSTANTS.ORDER_TYPE, // Fixed as 'PP01' per requirement 2.2
        material_number: workOrder.materialNumber,
        planned_quantity: workOrder.plannedQuantity,
        confirmed_quantity: 0, // Initial value
        scrap_quantity: 0, // Initial value
        status: WorkOrderStatus.OPEN, // Initial status per requirement 2.4
        created_at: now,
        updated_at: now,
      };

      await this.db
        .insertInto('wo_headers')
        .values(workOrderRow)
        .execute();

      return this.mapToBusinessEntity(workOrderRow);
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      // Handle SQLite constraint violations
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        throw new MESError(
          ErrorCodes.DUPLICATE_KEY,
          `Work order already exists`
        );
      }
      
      if (error instanceof Error && error.message.includes('FOREIGN KEY constraint failed')) {
        throw new MESError(
          ErrorCodes.FOREIGN_KEY_VIOLATION,
          `Material number ${workOrder.materialNumber} does not exist`
        );
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to create work order',
        error
      );
    }
  }

  async findByWorkOrderNumber(workOrderNumber: string): Promise<WorkOrder | null> {
    try {
      const result = await this.db
        .selectFrom('wo_headers')
        .selectAll()
        .where('work_order_number', '=', workOrderNumber)
        .executeTakeFirst();

      return result ? this.mapToBusinessEntity(result) : null;
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to find work order',
        error
      );
    }
  }

  async update(
    workOrderNumber: string,
    updates: Partial<Omit<WorkOrder, 'workOrderNumber' | 'plant' | 'orderType' | 'createdAt'>>
  ): Promise<WorkOrder> {
    try {
      // Check if work order exists
      const existing = await this.findByWorkOrderNumber(workOrderNumber);
      if (!existing) {
        throw new MESError(
          ErrorCodes.WORK_ORDER_NOT_FOUND,
          `Work order ${workOrderNumber} not found`
        );
      }

      // Check if work order is locked (status is CLOSED)
      if (existing.status === WorkOrderStatus.CLOSED) {
        throw new MESError(
          ErrorCodes.WORK_ORDER_LOCKED,
          `Work order ${workOrderNumber} is closed and cannot be modified`
        );
      }

      const now = new Date().toISOString();
      const updateData: Partial<WorkOrderHeaderTable> = {
        updated_at: now,
      };

      if (updates.materialNumber !== undefined) {
        updateData.material_number = updates.materialNumber;
      }
      if (updates.plannedQuantity !== undefined) {
        updateData.planned_quantity = updates.plannedQuantity;
      }
      if (updates.confirmedQuantity !== undefined) {
        updateData.confirmed_quantity = updates.confirmedQuantity;
      }
      if (updates.scrapQuantity !== undefined) {
        updateData.scrap_quantity = updates.scrapQuantity;
      }
      if (updates.status !== undefined) {
        updateData.status = updates.status;
      }

      await this.db
        .updateTable('wo_headers')
        .set(updateData)
        .where('work_order_number', '=', workOrderNumber)
        .execute();

      // Return the updated work order
      const updated = await this.findByWorkOrderNumber(workOrderNumber);
      if (!updated) {
        throw new MESError(
          ErrorCodes.DATABASE_ERROR,
          'Failed to retrieve updated work order'
        );
      }

      return updated;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      if (error instanceof Error && error.message.includes('FOREIGN KEY constraint failed')) {
        throw new MESError(
          ErrorCodes.FOREIGN_KEY_VIOLATION,
          `Material number does not exist`
        );
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to update work order',
        error
      );
    }
  }

  async findAll(filters?: WorkOrderFilters): Promise<WorkOrder[]> {
    try {
      let query = this.db
        .selectFrom('wo_headers')
        .selectAll();

      if (filters) {
        if (filters.status) {
          query = query.where('status', '=', filters.status);
        }
        
        if (filters.materialNumber) {
          query = query.where('material_number', '=', filters.materialNumber);
        }
        
        if (filters.plant) {
          query = query.where('plant', '=', filters.plant);
        }
        
        if (filters.orderType) {
          query = query.where('order_type', '=', filters.orderType);
        }
        
        if (filters.dateFrom) {
          query = query.where('created_at', '>=', filters.dateFrom.toISOString());
        }
        
        if (filters.dateTo) {
          query = query.where('created_at', '<=', filters.dateTo.toISOString());
        }
      }

      const results = await query
        .orderBy('created_at', 'desc')
        .execute();

      return results.map(row => this.mapToBusinessEntity(row));
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to retrieve work orders',
        error
      );
    }
  }

  async exists(workOrderNumber: string): Promise<boolean> {
    try {
      const result = await this.db
        .selectFrom('wo_headers')
        .select('work_order_number')
        .where('work_order_number', '=', workOrderNumber)
        .executeTakeFirst();

      return result !== undefined;
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to check work order existence',
        error
      );
    }
  }

  async generateWorkOrderNumber(): Promise<string> {
    try {
      // Generate work order number in YYYYMMDDXXXX format per requirement 2.1
      const today = new Date();
      const year = today.getFullYear();
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      const datePrefix = `${year}${month}${day}`;

      // Find the highest sequence number for today
      const existingWorkOrders = await this.db
        .selectFrom('wo_headers')
        .select('work_order_number')
        .where('work_order_number', 'like', `${datePrefix}%`)
        .orderBy('work_order_number', 'desc')
        .execute();

      let nextSequence = 1;
      if (existingWorkOrders.length > 0) {
        const lastWorkOrderNumber = existingWorkOrders[0].work_order_number;
        const lastSequence = parseInt(lastWorkOrderNumber.slice(-4), 10);
        nextSequence = lastSequence + 1;
      }

      // Ensure sequence doesn't exceed 9999
      if (nextSequence > 9999) {
        throw new MESError(
          ErrorCodes.CONSTRAINT_VIOLATION,
          `Maximum work orders for date ${datePrefix} exceeded`
        );
      }

      const sequenceStr = String(nextSequence).padStart(4, '0');
      return `${datePrefix}${sequenceStr}`;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to generate work order number',
        error
      );
    }
  }

  private mapToBusinessEntity(row: WorkOrderHeaderTable): WorkOrder {
    return {
      workOrderNumber: row.work_order_number,
      plant: row.plant,
      orderType: row.order_type,
      materialNumber: row.material_number,
      plannedQuantity: row.planned_quantity,
      confirmedQuantity: row.confirmed_quantity,
      scrapQuantity: row.scrap_quantity,
      status: row.status as WorkOrderStatus,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}