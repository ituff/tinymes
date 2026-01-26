import { WorkOrderStatus } from '../types/business';
import { ErrorCodes, MESError } from '../types/api';

/**
 * Work Order State Machine Manager
 * 
 * Manages work order status transitions according to requirements 3.1-3.5:
 * - Open → Release (下达)
 * - Release → On Process (开始)
 * - On Process → Complete (完工)
 * - Complete → Closed (关闭)
 * - Closed state is locked (不可修改)
 */
export class WorkOrderStateMachine {
  // Define valid state transitions
  private static readonly VALID_TRANSITIONS: Map<WorkOrderStatus, WorkOrderStatus[]> = new Map([
    [WorkOrderStatus.OPEN, [WorkOrderStatus.RELEASE]],
    [WorkOrderStatus.RELEASE, [WorkOrderStatus.ON_PROCESS]],
    [WorkOrderStatus.ON_PROCESS, [WorkOrderStatus.COMPLETE]],
    [WorkOrderStatus.COMPLETE, [WorkOrderStatus.CLOSED]],
    [WorkOrderStatus.CLOSED, []], // No transitions allowed from CLOSED
  ]);

  /**
   * Validates if a state transition is allowed
   * @param fromStatus Current status
   * @param toStatus Target status
   * @throws MESError if transition is invalid
   */
  static validateTransition(fromStatus: WorkOrderStatus, toStatus: WorkOrderStatus): void {
    // Check if work order is locked (Requirement 3.5)
    if (fromStatus === WorkOrderStatus.CLOSED) {
      throw new MESError(
        ErrorCodes.WORK_ORDER_LOCKED,
        `Work order is closed and cannot be modified`
      );
    }

    const allowedTransitions = this.VALID_TRANSITIONS.get(fromStatus);
    
    if (!allowedTransitions || !allowedTransitions.includes(toStatus)) {
      throw new MESError(
        ErrorCodes.INVALID_STATE_TRANSITION,
        `Invalid state transition from ${fromStatus} to ${toStatus}`
      );
    }
  }

  /**
   * Gets the next allowed statuses for a given current status
   * @param currentStatus Current work order status
   * @returns Array of allowed next statuses
   */
  static getAllowedTransitions(currentStatus: WorkOrderStatus): WorkOrderStatus[] {
    return this.VALID_TRANSITIONS.get(currentStatus) || [];
  }

  /**
   * Checks if a work order can be released (Open → Release)
   * @param currentStatus Current work order status
   * @returns true if release operation is allowed
   */
  static canRelease(currentStatus: WorkOrderStatus): boolean {
    return currentStatus === WorkOrderStatus.OPEN;
  }

  /**
   * Checks if a work order can be started (Release → On Process)
   * @param currentStatus Current work order status
   * @returns true if start operation is allowed
   */
  static canStart(currentStatus: WorkOrderStatus): boolean {
    return currentStatus === WorkOrderStatus.RELEASE;
  }

  /**
   * Checks if a work order can be completed (On Process → Complete)
   * @param currentStatus Current work order status
   * @param confirmedQuantity Current confirmed quantity
   * @param plannedQuantity Planned quantity
   * @returns true if complete operation is allowed
   */
  static canComplete(
    currentStatus: WorkOrderStatus,
    confirmedQuantity: number,
    plannedQuantity: number
  ): boolean {
    // Must be in ON_PROCESS status and have confirmed quantity validation
    // Note: Quantity validation logic can be enhanced based on business rules
    return currentStatus === WorkOrderStatus.ON_PROCESS;
  }

  /**
   * Checks if a work order can be closed (Complete → Closed)
   * @param currentStatus Current work order status
   * @returns true if close operation is allowed
   */
  static canClose(currentStatus: WorkOrderStatus): boolean {
    return currentStatus === WorkOrderStatus.COMPLETE;
  }

  /**
   * Checks if a work order is locked (status is CLOSED)
   * @param currentStatus Current work order status
   * @returns true if work order is locked
   */
  static isLocked(currentStatus: WorkOrderStatus): boolean {
    return currentStatus === WorkOrderStatus.CLOSED;
  }

  /**
   * Gets the operation name for a state transition
   * @param fromStatus Current status
   * @param toStatus Target status
   * @returns Operation name in Chinese
   */
  static getOperationName(fromStatus: WorkOrderStatus, toStatus: WorkOrderStatus): string {
    if (fromStatus === WorkOrderStatus.OPEN && toStatus === WorkOrderStatus.RELEASE) {
      return '下达';
    }
    if (fromStatus === WorkOrderStatus.RELEASE && toStatus === WorkOrderStatus.ON_PROCESS) {
      return '开始';
    }
    if (fromStatus === WorkOrderStatus.ON_PROCESS && toStatus === WorkOrderStatus.COMPLETE) {
      return '完工';
    }
    if (fromStatus === WorkOrderStatus.COMPLETE && toStatus === WorkOrderStatus.CLOSED) {
      return '关闭';
    }
    return '状态转换';
  }

  /**
   * Validates work order status transition with business rules
   * @param fromStatus Current status
   * @param toStatus Target status
   * @param workOrderData Additional work order data for validation
   */
  static validateBusinessRules(
    fromStatus: WorkOrderStatus,
    toStatus: WorkOrderStatus,
    workOrderData?: {
      confirmedQuantity?: number;
      plannedQuantity?: number;
      scrapQuantity?: number;
    }
  ): void {
    // First validate the basic state transition
    this.validateTransition(fromStatus, toStatus);

    // Additional business rule validations can be added here
    // For example, quantity validations for completion
    if (toStatus === WorkOrderStatus.COMPLETE && workOrderData) {
      // Future enhancement: Add quantity validation rules
      // This could include checking if confirmed quantity meets minimum requirements
    }
  }
}