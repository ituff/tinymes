import { WorkOrderServiceImpl } from './work-order.service';
import { MaterialService } from './material.service';
import { WorkOrderRepository } from '../repositories/work-order.repository';
import { WorkOrder, WorkOrderStatus, BUSINESS_CONSTANTS } from '../types/business';
import { CreateWorkOrderRequest, ErrorCodes, MESError } from '../types/api';

// Mock implementations
class MockWorkOrderRepository implements WorkOrderRepository {
  private workOrders: Map<string, WorkOrder> = new Map();
  private sequenceCounter = 1;

  async create(workOrder: Omit<WorkOrder, 'workOrderNumber' | 'plant' | 'orderType' | 'confirmedQuantity' | 'scrapQuantity' | 'status' | 'createdAt' | 'updatedAt'>): Promise<WorkOrder> {
    const workOrderNumber = await this.generateWorkOrderNumber();
    const now = new Date();
    
    const newWorkOrder: WorkOrder = {
      workOrderNumber,
      plant: BUSINESS_CONSTANTS.PLANT_CODE,
      orderType: BUSINESS_CONSTANTS.ORDER_TYPE,
      materialNumber: workOrder.materialNumber,
      plannedQuantity: workOrder.plannedQuantity,
      confirmedQuantity: 0,
      scrapQuantity: 0,
      status: WorkOrderStatus.OPEN,
      createdAt: now,
      updatedAt: now,
    };

    this.workOrders.set(workOrderNumber, newWorkOrder);
    return newWorkOrder;
  }

  async findByWorkOrderNumber(workOrderNumber: string): Promise<WorkOrder | null> {
    return this.workOrders.get(workOrderNumber) || null;
  }

  async update(workOrderNumber: string, updates: Partial<Omit<WorkOrder, 'workOrderNumber' | 'plant' | 'orderType' | 'createdAt'>>): Promise<WorkOrder> {
    const existing = this.workOrders.get(workOrderNumber);
    if (!existing) {
      throw new MESError(ErrorCodes.WORK_ORDER_NOT_FOUND, `Work order ${workOrderNumber} not found`);
    }

    // Check if work order is locked (status is CLOSED)
    if (existing.status === WorkOrderStatus.CLOSED) {
      throw new MESError(ErrorCodes.WORK_ORDER_LOCKED, `Work order ${workOrderNumber} is closed and cannot be modified`);
    }

    const updated = { ...existing, ...updates, updatedAt: new Date() };
    this.workOrders.set(workOrderNumber, updated);
    return updated;
  }

  async findAll(): Promise<WorkOrder[]> {
    return Array.from(this.workOrders.values());
  }

  async exists(workOrderNumber: string): Promise<boolean> {
    return this.workOrders.has(workOrderNumber);
  }

  async generateWorkOrderNumber(): Promise<string> {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const sequence = String(this.sequenceCounter++).padStart(4, '0');
    return `${year}${month}${day}${sequence}`;
  }
}

class MockMaterialService implements MaterialService {
  private validMaterials = new Set(['MAT001', 'MAT002', 'INVALID']);

  async createMaterial(): Promise<any> { throw new Error('Not implemented'); }
  async getMaterial(): Promise<any> { throw new Error('Not implemented'); }
  async updateMaterial(): Promise<any> { throw new Error('Not implemented'); }
  async deleteMaterial(): Promise<void> { throw new Error('Not implemented'); }
  async listMaterials(): Promise<any[]> { throw new Error('Not implemented'); }
  async getMaterialTypes(): Promise<string[]> { throw new Error('Not implemented'); }
  async getMaterialUnits(): Promise<string[]> { throw new Error('Not implemented'); }

  async validateMaterialExists(materialNumber: string): Promise<void> {
    if (!this.validMaterials.has(materialNumber)) {
      throw new MESError(ErrorCodes.MATERIAL_NOT_FOUND, `Material ${materialNumber} not found`);
    }
  }
}

describe('WorkOrderService', () => {
  let workOrderService: WorkOrderServiceImpl;
  let mockWorkOrderRepository: MockWorkOrderRepository;
  let mockMaterialService: MockMaterialService;

  beforeEach(() => {
    mockWorkOrderRepository = new MockWorkOrderRepository();
    mockMaterialService = new MockMaterialService();
    workOrderService = new WorkOrderServiceImpl(mockWorkOrderRepository, mockMaterialService);
  });

  describe('createWorkOrder', () => {
    it('should create work order with valid data', async () => {
      const request: CreateWorkOrderRequest = {
        materialNumber: 'MAT001',
        plannedQuantity: 100,
      };

      const result = await workOrderService.createWorkOrder(request);

      expect(result.materialNumber).toBe('MAT001');
      expect(result.plannedQuantity).toBe(100);
      expect(result.plant).toBe(BUSINESS_CONSTANTS.PLANT_CODE);
      expect(result.orderType).toBe(BUSINESS_CONSTANTS.ORDER_TYPE);
      expect(result.status).toBe(WorkOrderStatus.OPEN);
      expect(result.confirmedQuantity).toBe(0);
      expect(result.scrapQuantity).toBe(0);
      expect(result.workOrderNumber).toMatch(/^\d{12}$/);
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });

    it('should reject work order with invalid material number', async () => {
      const request: CreateWorkOrderRequest = {
        materialNumber: 'NONEXISTENT',
        plannedQuantity: 100,
      };

      await expect(workOrderService.createWorkOrder(request))
        .rejects
        .toThrow(MESError);
    });

    it('should reject work order with negative planned quantity', async () => {
      const request: CreateWorkOrderRequest = {
        materialNumber: 'MAT001',
        plannedQuantity: -10,
      };

      await expect(workOrderService.createWorkOrder(request))
        .rejects
        .toThrow(MESError);
    });

    it('should reject work order with zero planned quantity', async () => {
      const request: CreateWorkOrderRequest = {
        materialNumber: 'MAT001',
        plannedQuantity: 0,
      };

      await expect(workOrderService.createWorkOrder(request))
        .rejects
        .toThrow(MESError);
    });

    it('should reject work order with empty material number', async () => {
      const request: CreateWorkOrderRequest = {
        materialNumber: '',
        plannedQuantity: 100,
      };

      await expect(workOrderService.createWorkOrder(request))
        .rejects
        .toThrow(MESError);
    });
  });

  describe('getWorkOrder', () => {
    it('should retrieve existing work order', async () => {
      // First create a work order
      const createRequest: CreateWorkOrderRequest = {
        materialNumber: 'MAT001',
        plannedQuantity: 100,
      };
      const created = await workOrderService.createWorkOrder(createRequest);

      // Then retrieve it
      const retrieved = await workOrderService.getWorkOrder(created.workOrderNumber);

      expect(retrieved.workOrderNumber).toBe(created.workOrderNumber);
      expect(retrieved.materialNumber).toBe('MAT001');
      expect(retrieved.plannedQuantity).toBe(100);
    });

    it('should throw error for non-existent work order', async () => {
      await expect(workOrderService.getWorkOrder('202401010001'))
        .rejects
        .toThrow(MESError);
    });

    it('should reject invalid work order number format', async () => {
      await expect(workOrderService.getWorkOrder('INVALID'))
        .rejects
        .toThrow(MESError);
    });

    it('should reject empty work order number', async () => {
      await expect(workOrderService.getWorkOrder(''))
        .rejects
        .toThrow(MESError);
    });
  });

  describe('validateWorkOrderExists', () => {
    it('should pass validation for existing work order', async () => {
      // First create a work order
      const createRequest: CreateWorkOrderRequest = {
        materialNumber: 'MAT001',
        plannedQuantity: 100,
      };
      const created = await workOrderService.createWorkOrder(createRequest);

      // Validation should pass
      await expect(workOrderService.validateWorkOrderExists(created.workOrderNumber))
        .resolves
        .not.toThrow();
    });

    it('should throw error for non-existent work order', async () => {
      await expect(workOrderService.validateWorkOrderExists('202401010001'))
        .rejects
        .toThrow(MESError);
    });
  });

  describe('listWorkOrders', () => {
    it('should return empty list when no work orders exist', async () => {
      const result = await workOrderService.listWorkOrders();
      expect(result).toEqual([]);
    });

    it('should return all work orders when no filters applied', async () => {
      // Create multiple work orders
      await workOrderService.createWorkOrder({ materialNumber: 'MAT001', plannedQuantity: 100 });
      await workOrderService.createWorkOrder({ materialNumber: 'MAT002', plannedQuantity: 200 });

      const result = await workOrderService.listWorkOrders();
      expect(result).toHaveLength(2);
    });
  });

  describe('State Management Operations', () => {
    let workOrder: WorkOrder;

    beforeEach(async () => {
      // Create a work order for state management tests
      const createRequest: CreateWorkOrderRequest = {
        materialNumber: 'MAT001',
        plannedQuantity: 100,
      };
      workOrder = await workOrderService.createWorkOrder(createRequest);
    });

    describe('releaseWorkOrder', () => {
      it('should release work order from Open to Release status', async () => {
        expect(workOrder.status).toBe(WorkOrderStatus.OPEN);

        const released = await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);

        expect(released.status).toBe(WorkOrderStatus.RELEASE);
        expect(released.workOrderNumber).toBe(workOrder.workOrderNumber);
      });

      it('should reject release from non-Open status', async () => {
        // First release the work order
        await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);

        // Try to release again - should fail
        await expect(workOrderService.releaseWorkOrder(workOrder.workOrderNumber))
          .rejects
          .toThrow(MESError);
      });

      it('should reject release of non-existent work order', async () => {
        await expect(workOrderService.releaseWorkOrder('202401010999'))
          .rejects
          .toThrow(MESError);
      });
    });

    describe('startWorkOrder', () => {
      it('should start work order from Release to On Process status', async () => {
        // First release the work order
        await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);

        const started = await workOrderService.startWorkOrder(workOrder.workOrderNumber);

        expect(started.status).toBe(WorkOrderStatus.ON_PROCESS);
        expect(started.workOrderNumber).toBe(workOrder.workOrderNumber);
      });

      it('should reject start from Open status', async () => {
        await expect(workOrderService.startWorkOrder(workOrder.workOrderNumber))
          .rejects
          .toThrow(MESError);
      });

      it('should reject start of non-existent work order', async () => {
        await expect(workOrderService.startWorkOrder('202401010999'))
          .rejects
          .toThrow(MESError);
      });
    });

    describe('completeWorkOrder', () => {
      it('should complete work order from On Process to Complete status', async () => {
        // Progress work order to On Process
        await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);
        await workOrderService.startWorkOrder(workOrder.workOrderNumber);

        const completed = await workOrderService.completeWorkOrder(workOrder.workOrderNumber);

        expect(completed.status).toBe(WorkOrderStatus.COMPLETE);
        expect(completed.workOrderNumber).toBe(workOrder.workOrderNumber);
      });

      it('should reject complete from Open status', async () => {
        await expect(workOrderService.completeWorkOrder(workOrder.workOrderNumber))
          .rejects
          .toThrow(MESError);
      });

      it('should reject complete of non-existent work order', async () => {
        await expect(workOrderService.completeWorkOrder('202401010999'))
          .rejects
          .toThrow(MESError);
      });
    });

    describe('closeWorkOrder', () => {
      it('should close work order from Complete to Closed status', async () => {
        // Progress work order to Complete
        await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);
        await workOrderService.startWorkOrder(workOrder.workOrderNumber);
        await workOrderService.completeWorkOrder(workOrder.workOrderNumber);

        const closed = await workOrderService.closeWorkOrder(workOrder.workOrderNumber);

        expect(closed.status).toBe(WorkOrderStatus.CLOSED);
        expect(closed.workOrderNumber).toBe(workOrder.workOrderNumber);
      });

      it('should reject close from Open status', async () => {
        await expect(workOrderService.closeWorkOrder(workOrder.workOrderNumber))
          .rejects
          .toThrow(MESError);
      });

      it('should reject close of non-existent work order', async () => {
        await expect(workOrderService.closeWorkOrder('202401010999'))
          .rejects
          .toThrow(MESError);
      });
    });

    describe('getWorkOrderStatus', () => {
      it('should return current work order status', async () => {
        const status = await workOrderService.getWorkOrderStatus(workOrder.workOrderNumber);
        expect(status).toBe(WorkOrderStatus.OPEN);

        // Change status and verify
        await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);
        const newStatus = await workOrderService.getWorkOrderStatus(workOrder.workOrderNumber);
        expect(newStatus).toBe(WorkOrderStatus.RELEASE);
      });

      it('should reject status query for non-existent work order', async () => {
        await expect(workOrderService.getWorkOrderStatus('202401010999'))
          .rejects
          .toThrow(MESError);
      });
    });

    describe('getAllowedTransitions', () => {
      it('should return correct allowed transitions for Open status', async () => {
        const transitions = await workOrderService.getAllowedTransitions(workOrder.workOrderNumber);
        expect(transitions).toEqual([WorkOrderStatus.RELEASE]);
      });

      it('should return correct allowed transitions for Release status', async () => {
        await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);
        const transitions = await workOrderService.getAllowedTransitions(workOrder.workOrderNumber);
        expect(transitions).toEqual([WorkOrderStatus.ON_PROCESS]);
      });

      it('should return empty array for Closed status', async () => {
        // Progress to Closed
        await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);
        await workOrderService.startWorkOrder(workOrder.workOrderNumber);
        await workOrderService.completeWorkOrder(workOrder.workOrderNumber);
        await workOrderService.closeWorkOrder(workOrder.workOrderNumber);

        const transitions = await workOrderService.getAllowedTransitions(workOrder.workOrderNumber);
        expect(transitions).toEqual([]);
      });

      it('should reject transitions query for non-existent work order', async () => {
        await expect(workOrderService.getAllowedTransitions('202401010999'))
          .rejects
          .toThrow(MESError);
      });
    });

    describe('Full State Transition Flow', () => {
      it('should allow complete state transition flow', async () => {
        // Initial state
        expect(workOrder.status).toBe(WorkOrderStatus.OPEN);

        // Open → Release
        const released = await workOrderService.releaseWorkOrder(workOrder.workOrderNumber);
        expect(released.status).toBe(WorkOrderStatus.RELEASE);

        // Release → On Process
        const started = await workOrderService.startWorkOrder(workOrder.workOrderNumber);
        expect(started.status).toBe(WorkOrderStatus.ON_PROCESS);

        // On Process → Complete
        const completed = await workOrderService.completeWorkOrder(workOrder.workOrderNumber);
        expect(completed.status).toBe(WorkOrderStatus.COMPLETE);

        // Complete → Closed
        const closed = await workOrderService.closeWorkOrder(workOrder.workOrderNumber);
        expect(closed.status).toBe(WorkOrderStatus.CLOSED);

        // Verify no further transitions allowed
        const transitions = await workOrderService.getAllowedTransitions(workOrder.workOrderNumber);
        expect(transitions).toEqual([]);
      });
    });
  });
});