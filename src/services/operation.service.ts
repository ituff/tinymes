import { Operation, OperationStatus } from '../types/business';
import { CreateOperationRequest, ErrorCodes, MESError } from '../types/api';
import { OperationRepository, OperationFilters } from '../repositories/operation.repository';
import { WorkOrderService } from './work-order.service';

export interface OperationService {
  createOperation(request: CreateOperationRequest): Promise<Operation>;
  getOperation(workOrderNumber: string, operationNumber: string): Promise<Operation>;
  updateOperationStatus(workOrderNumber: string, operationNumber: string, status: OperationStatus): Promise<Operation>;
  listOperations(workOrderNumber: string): Promise<Operation[]>;
  listAllOperations(filters?: OperationFilters): Promise<Operation[]>;
  validateOperationExists(workOrderNumber: string, operationNumber: string): Promise<void>;
  deleteOperation(workOrderNumber: string, operationNumber: string): Promise<void>;
  
  // Status management operations
  releaseOperation(workOrderNumber: string, operationNumber: string): Promise<Operation>;
  holdOperation(workOrderNumber: string, operationNumber: string): Promise<Operation>;
  startOperation(workOrderNumber: string, operationNumber: string): Promise<Operation>;
  completeOperation(workOrderNumber: string, operationNumber: string): Promise<Operation>;
  
  // Quantity management
  updateOperationQuantities(
    workOrderNumber: string, 
    operationNumber: string, 
    confirmedQuantity?: number, 
    scrapQuantity?: number
  ): Promise<Operation>;
  
  // Work center management
  getOperationsByWorkCenter(workCenter: string): Promise<Operation[]>;
  getAvailableWorkCenters(): Promise<string[]>;
}

export class OperationServiceImpl implements OperationService {
  // Predefined work centers for operation assignment (Requirement 4.2)
  private static readonly VALID_WORK_CENTERS = [
    'WC001', // Assembly Line 1
    'WC002', // Assembly Line 2
    'WC003', // Machining Center 1
    'WC004', // Machining Center 2
    'WC005', // Quality Control
    'WC006', // Packaging
    'WC007', // Welding Station
    'WC008', // Painting Station
    'WC009', // Testing Station
    'WC010', // Final Inspection
  ] as const;

  constructor(
    private operationRepository: OperationRepository,
    private workOrderService: WorkOrderService
  ) {}

  async createOperation(request: CreateOperationRequest): Promise<Operation> {
    // Validate input data
    this.validateCreateOperationRequest(request);
    
    // Validate work order exists (Requirement 4.1)
    await this.workOrderService.validateWorkOrderExists(request.workOrderNumber);
    
    // Validate work center (Requirement 4.2)
    this.validateWorkCenter(request.workCenter);

    try {
      // Create operation with validated data
      const operation = await this.operationRepository.create({
        workOrderNumber: request.workOrderNumber.trim(),
        operationNumber: request.operationNumber.trim(),
        workCenter: request.workCenter.trim().toUpperCase(),
        plannedQuantity: request.plannedQuantity,
      });

      return operation;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to create operation',
        error
      );
    }
  }

  async getOperation(workOrderNumber: string, operationNumber: string): Promise<Operation> {
    if (!workOrderNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Work order number is required'
      );
    }

    if (!operationNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Operation number is required'
      );
    }

    // Validate operation number format
    this.validateOperationNumber(operationNumber);

    const operation = await this.operationRepository.findByKey(
      workOrderNumber.trim(),
      operationNumber.trim()
    );

    if (!operation) {
      throw new MESError(
        ErrorCodes.OPERATION_NOT_FOUND,
        `Operation ${operationNumber} not found for work order ${workOrderNumber}`
      );
    }

    return operation;
  }

  async updateOperationStatus(
    workOrderNumber: string, 
    operationNumber: string, 
    status: OperationStatus
  ): Promise<Operation> {
    // Get current operation to validate state transition
    const operation = await this.getOperation(workOrderNumber, operationNumber);
    
    // Validate status transition (Requirement 4.3)
    this.validateStatusTransition(operation.status, status);

    try {
      const updatedOperation = await this.operationRepository.update(
        workOrderNumber.trim(),
        operationNumber.trim(),
        { status }
      );
      
      return updatedOperation;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        `Failed to update operation status`,
        error
      );
    }
  }

  async listOperations(workOrderNumber: string): Promise<Operation[]> {
    if (!workOrderNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Work order number is required'
      );
    }

    // Validate work order exists
    await this.workOrderService.validateWorkOrderExists(workOrderNumber);

    try {
      return await this.operationRepository.findByWorkOrder(workOrderNumber.trim());
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to retrieve operations',
        error
      );
    }
  }

  async listAllOperations(filters?: OperationFilters): Promise<Operation[]> {
    try {
      // Validate filters if provided
      if (filters?.status && !Object.values(OperationStatus).includes(filters.status)) {
        throw new MESError(
          ErrorCodes.VALIDATION_FAILED,
          `Invalid operation status: ${filters.status}`
        );
      }

      if (filters?.workCenter) {
        this.validateWorkCenter(filters.workCenter);
        filters.workCenter = filters.workCenter.trim().toUpperCase();
      }

      if (filters?.workOrderNumber) {
        await this.workOrderService.validateWorkOrderExists(filters.workOrderNumber);
        filters.workOrderNumber = filters.workOrderNumber.trim();
      }

      return await this.operationRepository.findAll(filters);
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to retrieve operations',
        error
      );
    }
  }

  async validateOperationExists(workOrderNumber: string, operationNumber: string): Promise<void> {
    if (!workOrderNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Work order number is required'
      );
    }

    if (!operationNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Operation number is required'
      );
    }

    this.validateOperationNumber(operationNumber);

    const exists = await this.operationRepository.exists(
      workOrderNumber.trim(),
      operationNumber.trim()
    );

    if (!exists) {
      throw new MESError(
        ErrorCodes.OPERATION_NOT_FOUND,
        `Operation ${operationNumber} not found for work order ${workOrderNumber}`
      );
    }
  }

  async deleteOperation(workOrderNumber: string, operationNumber: string): Promise<void> {
    if (!workOrderNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Work order number is required'
      );
    }

    if (!operationNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Operation number is required'
      );
    }

    this.validateOperationNumber(operationNumber);

    try {
      const deleted = await this.operationRepository.delete(
        workOrderNumber.trim(),
        operationNumber.trim()
      );

      if (!deleted) {
        throw new MESError(
          ErrorCodes.OPERATION_NOT_FOUND,
          `Operation ${operationNumber} not found for work order ${workOrderNumber}`
        );
      }
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to delete operation',
        error
      );
    }
  }

  // Status management operations

  /**
   * Release operation (Open → Release)
   */
  async releaseOperation(workOrderNumber: string, operationNumber: string): Promise<Operation> {
    return this.updateOperationStatus(workOrderNumber, operationNumber, OperationStatus.RELEASE);
  }

  /**
   * Hold operation (Release/On Process → Holding)
   */
  async holdOperation(workOrderNumber: string, operationNumber: string): Promise<Operation> {
    return this.updateOperationStatus(workOrderNumber, operationNumber, OperationStatus.HOLDING);
  }

  /**
   * Start operation (Release/Holding → On Process)
   */
  async startOperation(workOrderNumber: string, operationNumber: string): Promise<Operation> {
    return this.updateOperationStatus(workOrderNumber, operationNumber, OperationStatus.ON_PROCESS);
  }

  /**
   * Complete operation (On Process → Complete)
   */
  async completeOperation(workOrderNumber: string, operationNumber: string): Promise<Operation> {
    return this.updateOperationStatus(workOrderNumber, operationNumber, OperationStatus.COMPLETE);
  }

  // Quantity management (Requirement 4.5)

  async updateOperationQuantities(
    workOrderNumber: string, 
    operationNumber: string, 
    confirmedQuantity?: number, 
    scrapQuantity?: number
  ): Promise<Operation> {
    // Get current operation
    const operation = await this.getOperation(workOrderNumber, operationNumber);

    // Validate quantities
    if (confirmedQuantity !== undefined) {
      this.validateQuantity(confirmedQuantity, 'Confirmed quantity');
    }

    if (scrapQuantity !== undefined) {
      this.validateQuantity(scrapQuantity, 'Scrap quantity');
    }

    // Validate total quantities don't exceed planned quantity
    const newConfirmedQuantity = confirmedQuantity ?? operation.confirmedQuantity;
    const newScrapQuantity = scrapQuantity ?? operation.scrapQuantity;
    
    if (newConfirmedQuantity + newScrapQuantity > operation.plannedQuantity) {
      throw new MESError(
        ErrorCodes.QUANTITY_EXCEEDED,
        `Total confirmed and scrap quantities (${newConfirmedQuantity + newScrapQuantity}) cannot exceed planned quantity (${operation.plannedQuantity})`
      );
    }

    try {
      const updates: Partial<Operation> = {};
      
      if (confirmedQuantity !== undefined) {
        updates.confirmedQuantity = confirmedQuantity;
      }
      
      if (scrapQuantity !== undefined) {
        updates.scrapQuantity = scrapQuantity;
      }

      const updatedOperation = await this.operationRepository.update(
        workOrderNumber.trim(),
        operationNumber.trim(),
        updates
      );
      
      return updatedOperation;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to update operation quantities',
        error
      );
    }
  }

  // Work center management

  async getOperationsByWorkCenter(workCenter: string): Promise<Operation[]> {
    if (!workCenter?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Work center is required'
      );
    }

    this.validateWorkCenter(workCenter);

    try {
      return await this.operationRepository.findAll({
        workCenter: workCenter.trim().toUpperCase()
      });
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to retrieve operations by work center',
        error
      );
    }
  }

  async getAvailableWorkCenters(): Promise<string[]> {
    return [...OperationServiceImpl.VALID_WORK_CENTERS];
  }

  // Private validation methods

  private validateCreateOperationRequest(request: CreateOperationRequest): void {
    if (!request.workOrderNumber?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Work order number is required'
      );
    }

    if (!request.operationNumber?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Operation number is required'
      );
    }

    if (!request.workCenter?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Work center is required'
      );
    }

    if (!request.plannedQuantity || request.plannedQuantity <= 0) {
      throw new MESError(
        ErrorCodes.NEGATIVE_QUANTITY,
        'Planned quantity must be greater than 0'
      );
    }

    // Validate operation number format
    this.validateOperationNumber(request.operationNumber);
  }

  private validateOperationNumber(operationNumber: string): void {
    const trimmed = operationNumber.trim();
    
    if (trimmed.length === 0 || trimmed.length > 10) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Operation number must be between 1 and 10 characters'
      );
    }

    // Check for valid characters (alphanumeric)
    if (!/^[A-Za-z0-9]+$/.test(trimmed)) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Operation number can only contain letters and numbers'
      );
    }
  }

  private validateWorkCenter(workCenter: string): void {
    if (!workCenter?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Work center is required'
      );
    }

    const upperWorkCenter = workCenter.trim().toUpperCase();
    
    if (!OperationServiceImpl.VALID_WORK_CENTERS.includes(upperWorkCenter as any)) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        `Invalid work center. Valid work centers are: ${OperationServiceImpl.VALID_WORK_CENTERS.join(', ')}`
      );
    }
  }

  private validateQuantity(quantity: number, fieldName: string): void {
    if (quantity < 0) {
      throw new MESError(
        ErrorCodes.NEGATIVE_QUANTITY,
        `${fieldName} cannot be negative`
      );
    }
  }

  private validateStatusTransition(currentStatus: OperationStatus, newStatus: OperationStatus): void {
    // Define valid status transitions (Requirement 4.3)
    const validTransitions: Record<OperationStatus, OperationStatus[]> = {
      [OperationStatus.OPEN]: [OperationStatus.RELEASE],
      [OperationStatus.RELEASE]: [OperationStatus.HOLDING, OperationStatus.ON_PROCESS],
      [OperationStatus.HOLDING]: [OperationStatus.RELEASE, OperationStatus.ON_PROCESS],
      [OperationStatus.ON_PROCESS]: [OperationStatus.HOLDING, OperationStatus.COMPLETE],
      [OperationStatus.COMPLETE]: [], // No transitions allowed from Complete
    };

    const allowedTransitions = validTransitions[currentStatus] || [];
    
    if (!allowedTransitions.includes(newStatus)) {
      throw new MESError(
        ErrorCodes.INVALID_STATE_TRANSITION,
        `Invalid status transition from ${currentStatus} to ${newStatus}. Allowed transitions: ${allowedTransitions.join(', ')}`
      );
    }
  }
}