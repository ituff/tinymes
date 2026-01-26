import { WorkOrderController } from './work-order.controller';
import { WorkOrderService } from '../services/work-order.service';
import { WorkOrder, WorkOrderStatus } from '../types/business';
import { CreateWorkOrderRequest, ErrorCodes, MESError } from '../types/api';

// Mock Fastify request and reply objects
const mockRequest = (body?: any, params?: any, query?: any) => ({
  body,
  params,
  query,
});

const mockReply = () => {
  const reply = {
    code: jest.fn().mockReturnThis(),
    send: jest.fn().mockReturnThis(),
  };
  return reply;
};

// Mock WorkOrderService
const mockWorkOrderService: jest.Mocked<WorkOrderService> = {
  createWorkOrder: jest.fn(),
  getWorkOrder: jest.fn(),
  listWorkOrders: jest.fn(),
  validateWorkOrderExists: jest.fn(),
  releaseWorkOrder: jest.fn(),
  startWorkOrder: jest.fn(),
  completeWorkOrder: jest.fn(),
  closeWorkOrder: jest.fn(),
  getWorkOrderStatus: jest.fn(),
  getAllowedTransitions: jest.fn(),
};

describe('WorkOrderController', () => {
  let controller: WorkOrderController;

  beforeEach(() => {
    controller = new WorkOrderController(mockWorkOrderService);
    jest.clearAllMocks();
  });

  describe('createWorkOrder', () => {
    it('should create work order successfully', async () => {
      const request = mockRequest({
        materialNumber: 'MAT001',
        plannedQuantity: 100,
      });
      const reply = mockReply();

      const mockWorkOrder: WorkOrder = {
        workOrderNumber: '202401230001',
        plant: 'SZ01',
        orderType: 'PP01',
        materialNumber: 'MAT001',
        plannedQuantity: 100,
        confirmedQuantity: 0,
        scrapQuantity: 0,
        status: WorkOrderStatus.OPEN,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockWorkOrderService.createWorkOrder.mockResolvedValue(mockWorkOrder);

      await controller.createWorkOrder(request as any, reply as any);

      expect(mockWorkOrderService.createWorkOrder).toHaveBeenCalledWith({
        materialNumber: 'MAT001',
        plannedQuantity: 100,
      });
      expect(reply.code).toHaveBeenCalledWith(201);
      expect(reply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockWorkOrder,
        })
      );
    });

    it('should handle validation errors', async () => {
      const request = mockRequest({
        materialNumber: '',
        plannedQuantity: -1,
      });
      const reply = mockReply();

      const validationError = new Error('Validation failed');
      (validationError as any).issues = [{ message: 'Invalid input' }];

      // Mock Zod validation error by throwing during service call
      mockWorkOrderService.createWorkOrder.mockRejectedValue(validationError);

      await controller.createWorkOrder(request as any, reply as any);

      expect(reply.code).toHaveBeenCalledWith(400);
      expect(reply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.VALIDATION_FAILED,
          }),
        })
      );
    });
  });

  describe('getWorkOrder', () => {
    it('should get work order successfully', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230001' });
      const reply = mockReply();

      const mockWorkOrder: WorkOrder = {
        workOrderNumber: '202401230001',
        plant: 'SZ01',
        orderType: 'PP01',
        materialNumber: 'MAT001',
        plannedQuantity: 100,
        confirmedQuantity: 0,
        scrapQuantity: 0,
        status: WorkOrderStatus.OPEN,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockWorkOrderService.getWorkOrder.mockResolvedValue(mockWorkOrder);

      await controller.getWorkOrder(request as any, reply as any);

      expect(mockWorkOrderService.getWorkOrder).toHaveBeenCalledWith('202401230001');
      expect(reply.code).toHaveBeenCalledWith(200);
      expect(reply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockWorkOrder,
        })
      );
    });

    it('should handle work order not found', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230999' });
      const reply = mockReply();

      mockWorkOrderService.getWorkOrder.mockRejectedValue(
        new MESError(ErrorCodes.WORK_ORDER_NOT_FOUND, 'Work order not found')
      );

      await controller.getWorkOrder(request as any, reply as any);

      expect(reply.code).toHaveBeenCalledWith(404);
      expect(reply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.WORK_ORDER_NOT_FOUND,
          }),
        })
      );
    });
  });

  describe('State Transition Methods', () => {
    const mockWorkOrder: WorkOrder = {
      workOrderNumber: '202401230001',
      plant: 'SZ01',
      orderType: 'PP01',
      materialNumber: 'MAT001',
      plannedQuantity: 100,
      confirmedQuantity: 0,
      scrapQuantity: 0,
      status: WorkOrderStatus.RELEASE,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    it('should release work order successfully', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230001' });
      const reply = mockReply();

      mockWorkOrderService.releaseWorkOrder.mockResolvedValue(mockWorkOrder);

      await controller.releaseWorkOrder(request as any, reply as any);

      expect(mockWorkOrderService.releaseWorkOrder).toHaveBeenCalledWith('202401230001');
      expect(reply.code).toHaveBeenCalledWith(200);
    });

    it('should start work order successfully', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230001' });
      const reply = mockReply();

      mockWorkOrderService.startWorkOrder.mockResolvedValue({
        ...mockWorkOrder,
        status: WorkOrderStatus.ON_PROCESS,
      });

      await controller.startWorkOrder(request as any, reply as any);

      expect(mockWorkOrderService.startWorkOrder).toHaveBeenCalledWith('202401230001');
      expect(reply.code).toHaveBeenCalledWith(200);
    });

    it('should complete work order successfully', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230001' });
      const reply = mockReply();

      mockWorkOrderService.completeWorkOrder.mockResolvedValue({
        ...mockWorkOrder,
        status: WorkOrderStatus.COMPLETE,
      });

      await controller.completeWorkOrder(request as any, reply as any);

      expect(mockWorkOrderService.completeWorkOrder).toHaveBeenCalledWith('202401230001');
      expect(reply.code).toHaveBeenCalledWith(200);
    });

    it('should close work order successfully', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230001' });
      const reply = mockReply();

      mockWorkOrderService.closeWorkOrder.mockResolvedValue({
        ...mockWorkOrder,
        status: WorkOrderStatus.CLOSED,
      });

      await controller.closeWorkOrder(request as any, reply as any);

      expect(mockWorkOrderService.closeWorkOrder).toHaveBeenCalledWith('202401230001');
      expect(reply.code).toHaveBeenCalledWith(200);
    });

    it('should handle invalid state transition', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230001' });
      const reply = mockReply();

      mockWorkOrderService.releaseWorkOrder.mockRejectedValue(
        new MESError(ErrorCodes.INVALID_STATE_TRANSITION, 'Invalid state transition')
      );

      await controller.releaseWorkOrder(request as any, reply as any);

      expect(reply.code).toHaveBeenCalledWith(422);
      expect(reply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: false,
          error: expect.objectContaining({
            code: ErrorCodes.INVALID_STATE_TRANSITION,
          }),
        })
      );
    });
  });

  describe('Status Query Methods', () => {
    it('should get work order status successfully', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230001' });
      const reply = mockReply();

      mockWorkOrderService.getWorkOrderStatus.mockResolvedValue(WorkOrderStatus.RELEASE);

      await controller.getWorkOrderStatus(request as any, reply as any);

      expect(mockWorkOrderService.getWorkOrderStatus).toHaveBeenCalledWith('202401230001');
      expect(reply.code).toHaveBeenCalledWith(200);
      expect(reply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: { status: WorkOrderStatus.RELEASE },
        })
      );
    });

    it('should get allowed transitions successfully', async () => {
      const request = mockRequest(null, { workOrderNumber: '202401230001' });
      const reply = mockReply();

      const allowedTransitions = [WorkOrderStatus.ON_PROCESS];
      mockWorkOrderService.getAllowedTransitions.mockResolvedValue(allowedTransitions);

      await controller.getAllowedTransitions(request as any, reply as any);

      expect(mockWorkOrderService.getAllowedTransitions).toHaveBeenCalledWith('202401230001');
      expect(reply.code).toHaveBeenCalledWith(200);
      expect(reply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: { allowedTransitions },
        })
      );
    });
  });

  describe('listWorkOrders', () => {
    it('should list work orders with filters', async () => {
      const request = mockRequest(null, null, {
        status: 'Open',
        materialNumber: 'MAT001',
      });
      const reply = mockReply();

      const mockWorkOrders: WorkOrder[] = [
        {
          workOrderNumber: '202401230001',
          plant: 'SZ01',
          orderType: 'PP01',
          materialNumber: 'MAT001',
          plannedQuantity: 100,
          confirmedQuantity: 0,
          scrapQuantity: 0,
          status: WorkOrderStatus.OPEN,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ];

      mockWorkOrderService.listWorkOrders.mockResolvedValue(mockWorkOrders);

      await controller.listWorkOrders(request as any, reply as any);

      expect(mockWorkOrderService.listWorkOrders).toHaveBeenCalledWith({
        status: 'Open',
        materialNumber: 'MAT001',
      });
      expect(reply.code).toHaveBeenCalledWith(200);
      expect(reply.send).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          data: mockWorkOrders,
        })
      );
    });
  });
});