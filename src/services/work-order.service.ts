import { WorkOrder, WorkOrderStatus } from '../types/business';
import { CreateWorkOrderRequest, ErrorCodes, MESError } from '../types/api';
import { WorkOrderRepository, WorkOrderFilters } from '../repositories/work-order.repository';
import { MaterialService } from './material.service';
import { WorkOrderStateMachine } from './work-order-state-machine';

export interface WorkOrderService {
  createWorkOrder(request: CreateWorkOrderRequest): Promise<WorkOrder>;
  getWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
  listWorkOrders(filters?: WorkOrderFilters): Promise<WorkOrder[]>;
  validateWorkOrderExists(workOrderNumber: string): Promise<void>;
  
  // State management operations (Requirements 3.1-3.5)
  releaseWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
  startWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
  completeWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
  closeWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
  
  // Status query methods
  getWorkOrderStatus(workOrderNumber: string): Promise<WorkOrderStatus>;
  getAllowedTransitions(workOrderNumber: string): Promise<WorkOrderStatus[]>;
}

export class WorkOrderServiceImpl implements WorkOrderService {
  constructor(
    private workOrderRepository: WorkOrderRepository,
    private materialService: MaterialService
  ) {}

  async createWorkOrder(request: CreateWorkOrderRequest): Promise<WorkOrder> {
    // Validate input data
    this.validateCreateWorkOrderRequest(request);
    
    // Validate material number exists (Requirement 2.3)
    await this.materialService.validateMaterialExists(request.materialNumber);

    try {
      // Create work order with validated data
      const workOrder = await this.workOrderRepository.create({
        materialNumber: request.materialNumber.trim().toUpperCase(),
        plannedQuantity: request.plannedQuantity,
      });

      return workOrder;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to create work order',
        error
      );
    }
  }

  async getWorkOrder(workOrderNumber: string): Promise<WorkOrder> {
    if (!workOrderNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Work order number is required'
      );
    }

    // Validate work order number format
    this.validateWorkOrderNumber(workOrderNumber);

    const workOrder = await this.workOrderRepository.findByWorkOrderNumber(
      workOrderNumber.trim()
    );

    if (!workOrder) {
      throw new MESError(
        ErrorCodes.WORK_ORDER_NOT_FOUND,
        `Work order ${workOrderNumber} not found`
      );
    }

    return workOrder;
  }

  async listWorkOrders(filters?: WorkOrderFilters): Promise<WorkOrder[]> {
    try {
      // Validate filters if provided
      if (filters?.status && !Object.values(WorkOrderStatus).includes(filters.status)) {
        throw new MESError(
          ErrorCodes.VALIDATION_FAILED,
          `Invalid work order status: ${filters.status}`
        );
      }

      if (filters?.materialNumber) {
        // Validate material exists if filtering by material number
        await this.materialService.validateMaterialExists(filters.materialNumber);
        filters.materialNumber = filters.materialNumber.trim().toUpperCase();
      }

      return await this.workOrderRepository.findAll(filters);
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to retrieve work orders',
        error
      );
    }
  }

  async validateWorkOrderExists(workOrderNumber: string): Promise<void> {
    if (!workOrderNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Work order number is required'
      );
    }

    this.validateWorkOrderNumber(workOrderNumber);

    const exists = await this.workOrderRepository.exists(
      workOrderNumber.trim()
    );

    if (!exists) {
      throw new MESError(
        ErrorCodes.WORK_ORDER_NOT_FOUND,
        `Work order ${workOrderNumber} not found`
      );
    }
  }

  // State management operations (Requirements 3.1-3.5)

  /**
   * Release work order (Open → Release) - Requirement 3.1
   */
  async releaseWorkOrder(workOrderNumber: string): Promise<WorkOrder> {
    const workOrder = await this.getWorkOrder(workOrderNumber);
    
    // Validate state transition
    WorkOrderStateMachine.validateTransition(workOrder.status, WorkOrderStatus.RELEASE);
    
    try {
      const updatedWorkOrder = await this.workOrderRepository.update(workOrderNumber, {
        status: WorkOrderStatus.RELEASE
      });
      
      return updatedWorkOrder;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        `Failed to release work order ${workOrderNumber}`,
        error
      );
    }
  }

  /**
   * Start work order (Release → On Process) - Requirement 3.2
   */
  async startWorkOrder(workOrderNumber: string): Promise<WorkOrder> {
    const workOrder = await this.getWorkOrder(workOrderNumber);
    
    // Validate state transition
    WorkOrderStateMachine.validateTransition(workOrder.status, WorkOrderStatus.ON_PROCESS);
    
    try {
      const updatedWorkOrder = await this.workOrderRepository.update(workOrderNumber, {
        status: WorkOrderStatus.ON_PROCESS
      });
      
      return updatedWorkOrder;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        `Failed to start work order ${workOrderNumber}`,
        error
      );
    }
  }

  /**
   * Complete work order (On Process → Complete) - Requirement 3.3
   */
  async completeWorkOrder(workOrderNumber: string): Promise<WorkOrder> {
    const workOrder = await this.getWorkOrder(workOrderNumber);
    
    // Validate state transition with quantity validation
    WorkOrderStateMachine.validateBusinessRules(
      workOrder.status,
      WorkOrderStatus.COMPLETE,
      {
        confirmedQuantity: workOrder.confirmedQuantity,
        plannedQuantity: workOrder.plannedQuantity,
        scrapQuantity: workOrder.scrapQuantity
      }
    );
    
    try {
      const updatedWorkOrder = await this.workOrderRepository.update(workOrderNumber, {
        status: WorkOrderStatus.COMPLETE
      });
      
      return updatedWorkOrder;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        `Failed to complete work order ${workOrderNumber}`,
        error
      );
    }
  }

  /**
   * Close work order (Complete → Closed) - Requirement 3.4
   */
  async closeWorkOrder(workOrderNumber: string): Promise<WorkOrder> {
    const workOrder = await this.getWorkOrder(workOrderNumber);
    
    // Validate state transition
    WorkOrderStateMachine.validateTransition(workOrder.status, WorkOrderStatus.CLOSED);
    
    try {
      const updatedWorkOrder = await this.workOrderRepository.update(workOrderNumber, {
        status: WorkOrderStatus.CLOSED
      });
      
      return updatedWorkOrder;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        `Failed to close work order ${workOrderNumber}`,
        error
      );
    }
  }

  /**
   * Get current work order status
   */
  async getWorkOrderStatus(workOrderNumber: string): Promise<WorkOrderStatus> {
    const workOrder = await this.getWorkOrder(workOrderNumber);
    return workOrder.status;
  }

  /**
   * Get allowed status transitions for a work order
   */
  async getAllowedTransitions(workOrderNumber: string): Promise<WorkOrderStatus[]> {
    const workOrder = await this.getWorkOrder(workOrderNumber);
    return WorkOrderStateMachine.getAllowedTransitions(workOrder.status);
  }

  private validateCreateWorkOrderRequest(request: CreateWorkOrderRequest): void {
    if (!request.materialNumber?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Material number is required'
      );
    }

    if (!request.plannedQuantity || request.plannedQuantity <= 0) {
      throw new MESError(
        ErrorCodes.NEGATIVE_QUANTITY,
        'Planned quantity must be greater than 0'
      );
    }

    // Validate material number format
    this.validateMaterialNumber(request.materialNumber);
  }

  private validateWorkOrderNumber(workOrderNumber: string): void {
    const trimmed = workOrderNumber.trim();
    
    // Validate work order number format (YYYYMMDDXXXX - 12 digits)
    if (!/^\d{12}$/.test(trimmed)) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Work order number must be in YYYYMMDDXXXX format (12 digits)'
      );
    }

    // Validate date part (first 8 digits)
    const dateStr = trimmed.substring(0, 8);
    const year = parseInt(dateStr.substring(0, 4), 10);
    const month = parseInt(dateStr.substring(4, 6), 10);
    const day = parseInt(dateStr.substring(6, 8), 10);

    // Basic date validation
    if (year < 2000 || year > 2099) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Work order number contains invalid year'
      );
    }

    if (month < 1 || month > 12) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Work order number contains invalid month'
      );
    }

    if (day < 1 || day > 31) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Work order number contains invalid day'
      );
    }

    // Validate sequence part (last 4 digits)
    const sequence = parseInt(trimmed.substring(8, 12), 10);
    if (sequence < 1 || sequence > 9999) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Work order number contains invalid sequence'
      );
    }
  }

  private validateMaterialNumber(materialNumber: string): void {
    if (!materialNumber?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Material number is required'
      );
    }

    const trimmed = materialNumber.trim();
    
    if (trimmed.length === 0 || trimmed.length > 18) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Material number must be between 1 and 18 characters'
      );
    }

    // Check for valid characters (alphanumeric and some special characters)
    if (!/^[A-Za-z0-9\-_]+$/.test(trimmed)) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Material number can only contain letters, numbers, hyphens, and underscores'
      );
    }
  }
}