import { Kysely } from 'kysely';
import { DatabaseSchema, WorkOrderOperationTable } from '../types/database';
import { Operation, OperationStatus } from '../types/business';
import { ErrorCodes, MESError } from '../types/api';

export interface OperationFilters {
  status?: OperationStatus;
  workCenter?: string;
  workOrderNumber?: string;
  dateFrom?: Date;
  dateTo?: Date;
}

export interface OperationRepository {
  create(operation: Omit<Operation, 'confirmedQuantity' | 'scrapQuantity' | 'status' | 'createdAt' | 'updatedAt'>): Promise<Operation>;
  findByKey(workOrderNumber: string, operationNumber: string): Promise<Operation | null>;
  update(workOrderNumber: string, operationNumber: string, updates: Partial<Omit<Operation, 'workOrderNumber' | 'operationNumber' | 'createdAt'>>): Promise<Operation>;
  findByWorkOrder(workOrderNumber: string): Promise<Operation[]>;
  findAll(filters?: OperationFilters): Promise<Operation[]>;
  exists(workOrderNumber: string, operationNumber: string): Promise<boolean>;
  delete(workOrderNumber: string, operationNumber: string): Promise<boolean>;
}

export class KyselyOperationRepository implements OperationRepository {
  constructor(private db: Kysely<DatabaseSchema>) {}

  async create(operation: Omit<Operation, 'confirmedQuantity' | 'scrapQuantity' | 'status' | 'createdAt' | 'updatedAt'>): Promise<Operation> {
    try {
      const now = new Date().toISOString();
      
      // Check if operation already exists
      const existing = await this.exists(operation.workOrderNumber, operation.operationNumber);
      if (existing) {
        throw new MESError(
          ErrorCodes.DUPLICATE_KEY,
          `Operation ${operation.operationNumber} already exists for work order ${operation.workOrderNumber}`
        );
      }

      const operationRow: Omit<WorkOrderOperationTable, 'created_at' | 'updated_at'> & {
        created_at: string;
        updated_at: string;
      } = {
        work_order_number: operation.workOrderNumber,
        operation_number: operation.operationNumber,
        work_center: operation.workCenter,
        planned_quantity: operation.plannedQuantity,
        confirmed_quantity: 0, // Initial value
        scrap_quantity: 0, // Initial value
        status: OperationStatus.OPEN, // Initial status per requirement 4.4
        created_at: now,
        updated_at: now,
      };

      await this.db
        .insertInto('wo_operations')
        .values(operationRow)
        .execute();

      return this.mapToBusinessEntity(operationRow);
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      // Handle SQLite constraint violations
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        throw new MESError(
          ErrorCodes.DUPLICATE_KEY,
          `Operation ${operation.operationNumber} already exists for work order ${operation.workOrderNumber}`
        );
      }
      
      if (error instanceof Error && error.message.includes('FOREIGN KEY constraint failed')) {
        throw new MESError(
          ErrorCodes.FOREIGN_KEY_VIOLATION,
          `Work order ${operation.workOrderNumber} does not exist`
        );
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to create operation',
        error
      );
    }
  }

  async findByKey(workOrderNumber: string, operationNumber: string): Promise<Operation | null> {
    try {
      const result = await this.db
        .selectFrom('wo_operations')
        .selectAll()
        .where('work_order_number', '=', workOrderNumber)
        .where('operation_number', '=', operationNumber)
        .executeTakeFirst();

      return result ? this.mapToBusinessEntity(result) : null;
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to find operation',
        error
      );
    }
  }

  async update(
    workOrderNumber: string,
    operationNumber: string,
    updates: Partial<Omit<Operation, 'workOrderNumber' | 'operationNumber' | 'createdAt'>>
  ): Promise<Operation> {
    try {
      // Check if operation exists
      const existing = await this.findByKey(workOrderNumber, operationNumber);
      if (!existing) {
        throw new MESError(
          ErrorCodes.OPERATION_NOT_FOUND,
          `Operation ${operationNumber} not found for work order ${workOrderNumber}`
        );
      }

      const now = new Date().toISOString();
      const updateData: Partial<WorkOrderOperationTable> = {
        updated_at: now,
      };

      if (updates.workCenter !== undefined) {
        updateData.work_center = updates.workCenter;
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
        .updateTable('wo_operations')
        .set(updateData)
        .where('work_order_number', '=', workOrderNumber)
        .where('operation_number', '=', operationNumber)
        .execute();

      // Return the updated operation
      const updated = await this.findByKey(workOrderNumber, operationNumber);
      if (!updated) {
        throw new MESError(
          ErrorCodes.DATABASE_ERROR,
          'Failed to retrieve updated operation'
        );
      }

      return updated;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to update operation',
        error
      );
    }
  }

  async findByWorkOrder(workOrderNumber: string): Promise<Operation[]> {
    try {
      const results = await this.db
        .selectFrom('wo_operations')
        .selectAll()
        .where('work_order_number', '=', workOrderNumber)
        .orderBy('operation_number', 'asc')
        .execute();

      return results.map(row => this.mapToBusinessEntity(row));
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to retrieve operations for work order',
        error
      );
    }
  }

  async findAll(filters?: OperationFilters): Promise<Operation[]> {
    try {
      let query = this.db
        .selectFrom('wo_operations')
        .selectAll();

      if (filters) {
        if (filters.status) {
          query = query.where('status', '=', filters.status);
        }
        
        if (filters.workCenter) {
          query = query.where('work_center', '=', filters.workCenter);
        }
        
        if (filters.workOrderNumber) {
          query = query.where('work_order_number', '=', filters.workOrderNumber);
        }
        
        if (filters.dateFrom) {
          query = query.where('created_at', '>=', filters.dateFrom.toISOString());
        }
        
        if (filters.dateTo) {
          query = query.where('created_at', '<=', filters.dateTo.toISOString());
        }
      }

      const results = await query
        .orderBy('work_order_number', 'asc')
        .orderBy('operation_number', 'asc')
        .execute();

      return results.map(row => this.mapToBusinessEntity(row));
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to retrieve operations',
        error
      );
    }
  }

  async exists(workOrderNumber: string, operationNumber: string): Promise<boolean> {
    try {
      const result = await this.db
        .selectFrom('wo_operations')
        .select(['work_order_number', 'operation_number'])
        .where('work_order_number', '=', workOrderNumber)
        .where('operation_number', '=', operationNumber)
        .executeTakeFirst();

      return result !== undefined;
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to check operation existence',
        error
      );
    }
  }

  async delete(workOrderNumber: string, operationNumber: string): Promise<boolean> {
    try {
      // Check if operation exists
      const existing = await this.exists(workOrderNumber, operationNumber);
      if (!existing) {
        return false;
      }

      const result = await this.db
        .deleteFrom('wo_operations')
        .where('work_order_number', '=', workOrderNumber)
        .where('operation_number', '=', operationNumber)
        .execute();

      return result.length > 0 && result[0].numDeletedRows > 0;
    } catch (error) {
      // Handle foreign key constraint violations
      if (error instanceof Error && error.message.includes('FOREIGN KEY constraint failed')) {
        throw new MESError(
          ErrorCodes.FOREIGN_KEY_VIOLATION,
          `Cannot delete operation ${operationNumber} as it is referenced by other records`
        );
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to delete operation',
        error
      );
    }
  }

  private mapToBusinessEntity(row: WorkOrderOperationTable): Operation {
    return {
      workOrderNumber: row.work_order_number,
      operationNumber: row.operation_number,
      workCenter: row.work_center,
      plannedQuantity: row.planned_quantity,
      confirmedQuantity: row.confirmed_quantity,
      scrapQuantity: row.scrap_quantity,
      status: row.status as OperationStatus,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}