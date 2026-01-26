import { WorkOrderStateMachine } from './work-order-state-machine';
import { WorkOrderStatus } from '../types/business';
import { ErrorCodes, MESError } from '../types/api';

describe('WorkOrderStateMachine', () => {
  describe('validateTransition', () => {
    it('should allow valid transitions', () => {
      expect(() => {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.OPEN, WorkOrderStatus.RELEASE);
      }).not.toThrow();

      expect(() => {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.RELEASE, WorkOrderStatus.ON_PROCESS);
      }).not.toThrow();

      expect(() => {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.ON_PROCESS, WorkOrderStatus.COMPLETE);
      }).not.toThrow();

      expect(() => {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.COMPLETE, WorkOrderStatus.CLOSED);
      }).not.toThrow();
    });

    it('should reject invalid transitions', () => {
      expect(() => {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.OPEN, WorkOrderStatus.ON_PROCESS);
      }).toThrow(MESError);

      expect(() => {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.RELEASE, WorkOrderStatus.COMPLETE);
      }).toThrow(MESError);

      expect(() => {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.ON_PROCESS, WorkOrderStatus.CLOSED);
      }).toThrow(MESError);
    });

    it('should reject transitions from CLOSED status', () => {
      expect(() => {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.CLOSED, WorkOrderStatus.OPEN);
      }).toThrow(MESError);

      const error = (() => {
        try {
          WorkOrderStateMachine.validateTransition(WorkOrderStatus.CLOSED, WorkOrderStatus.RELEASE);
        } catch (e) {
          return e as MESError;
        }
      })();

      expect(error).toBeInstanceOf(MESError);
      expect(error?.code).toBe(ErrorCodes.WORK_ORDER_LOCKED);
    });

    it('should throw correct error for invalid transitions', () => {
      try {
        WorkOrderStateMachine.validateTransition(WorkOrderStatus.OPEN, WorkOrderStatus.COMPLETE);
      } catch (error) {
        expect(error).toBeInstanceOf(MESError);
        expect((error as MESError).code).toBe(ErrorCodes.INVALID_STATE_TRANSITION);
        expect((error as MESError).message).toContain('Invalid state transition');
      }
    });
  });

  describe('getAllowedTransitions', () => {
    it('should return correct allowed transitions for each status', () => {
      expect(WorkOrderStateMachine.getAllowedTransitions(WorkOrderStatus.OPEN))
        .toEqual([WorkOrderStatus.RELEASE]);

      expect(WorkOrderStateMachine.getAllowedTransitions(WorkOrderStatus.RELEASE))
        .toEqual([WorkOrderStatus.ON_PROCESS]);

      expect(WorkOrderStateMachine.getAllowedTransitions(WorkOrderStatus.ON_PROCESS))
        .toEqual([WorkOrderStatus.COMPLETE]);

      expect(WorkOrderStateMachine.getAllowedTransitions(WorkOrderStatus.COMPLETE))
        .toEqual([WorkOrderStatus.CLOSED]);

      expect(WorkOrderStateMachine.getAllowedTransitions(WorkOrderStatus.CLOSED))
        .toEqual([]);
    });
  });

  describe('status check methods', () => {
    it('should correctly identify when release is allowed', () => {
      expect(WorkOrderStateMachine.canRelease(WorkOrderStatus.OPEN)).toBe(true);
      expect(WorkOrderStateMachine.canRelease(WorkOrderStatus.RELEASE)).toBe(false);
      expect(WorkOrderStateMachine.canRelease(WorkOrderStatus.ON_PROCESS)).toBe(false);
      expect(WorkOrderStateMachine.canRelease(WorkOrderStatus.COMPLETE)).toBe(false);
      expect(WorkOrderStateMachine.canRelease(WorkOrderStatus.CLOSED)).toBe(false);
    });

    it('should correctly identify when start is allowed', () => {
      expect(WorkOrderStateMachine.canStart(WorkOrderStatus.OPEN)).toBe(false);
      expect(WorkOrderStateMachine.canStart(WorkOrderStatus.RELEASE)).toBe(true);
      expect(WorkOrderStateMachine.canStart(WorkOrderStatus.ON_PROCESS)).toBe(false);
      expect(WorkOrderStateMachine.canStart(WorkOrderStatus.COMPLETE)).toBe(false);
      expect(WorkOrderStateMachine.canStart(WorkOrderStatus.CLOSED)).toBe(false);
    });

    it('should correctly identify when complete is allowed', () => {
      expect(WorkOrderStateMachine.canComplete(WorkOrderStatus.OPEN, 10, 100)).toBe(false);
      expect(WorkOrderStateMachine.canComplete(WorkOrderStatus.RELEASE, 10, 100)).toBe(false);
      expect(WorkOrderStateMachine.canComplete(WorkOrderStatus.ON_PROCESS, 10, 100)).toBe(true);
      expect(WorkOrderStateMachine.canComplete(WorkOrderStatus.COMPLETE, 10, 100)).toBe(false);
      expect(WorkOrderStateMachine.canComplete(WorkOrderStatus.CLOSED, 10, 100)).toBe(false);
    });

    it('should correctly identify when close is allowed', () => {
      expect(WorkOrderStateMachine.canClose(WorkOrderStatus.OPEN)).toBe(false);
      expect(WorkOrderStateMachine.canClose(WorkOrderStatus.RELEASE)).toBe(false);
      expect(WorkOrderStateMachine.canClose(WorkOrderStatus.ON_PROCESS)).toBe(false);
      expect(WorkOrderStateMachine.canClose(WorkOrderStatus.COMPLETE)).toBe(true);
      expect(WorkOrderStateMachine.canClose(WorkOrderStatus.CLOSED)).toBe(false);
    });

    it('should correctly identify locked status', () => {
      expect(WorkOrderStateMachine.isLocked(WorkOrderStatus.OPEN)).toBe(false);
      expect(WorkOrderStateMachine.isLocked(WorkOrderStatus.RELEASE)).toBe(false);
      expect(WorkOrderStateMachine.isLocked(WorkOrderStatus.ON_PROCESS)).toBe(false);
      expect(WorkOrderStateMachine.isLocked(WorkOrderStatus.COMPLETE)).toBe(false);
      expect(WorkOrderStateMachine.isLocked(WorkOrderStatus.CLOSED)).toBe(true);
    });
  });

  describe('getOperationName', () => {
    it('should return correct operation names', () => {
      expect(WorkOrderStateMachine.getOperationName(WorkOrderStatus.OPEN, WorkOrderStatus.RELEASE))
        .toBe('下达');
      
      expect(WorkOrderStateMachine.getOperationName(WorkOrderStatus.RELEASE, WorkOrderStatus.ON_PROCESS))
        .toBe('开始');
      
      expect(WorkOrderStateMachine.getOperationName(WorkOrderStatus.ON_PROCESS, WorkOrderStatus.COMPLETE))
        .toBe('完工');
      
      expect(WorkOrderStateMachine.getOperationName(WorkOrderStatus.COMPLETE, WorkOrderStatus.CLOSED))
        .toBe('关闭');
      
      expect(WorkOrderStateMachine.getOperationName(WorkOrderStatus.OPEN, WorkOrderStatus.ON_PROCESS))
        .toBe('状态转换');
    });
  });

  describe('validateBusinessRules', () => {
    it('should validate basic state transitions', () => {
      expect(() => {
        WorkOrderStateMachine.validateBusinessRules(
          WorkOrderStatus.OPEN,
          WorkOrderStatus.RELEASE
        );
      }).not.toThrow();
    });

    it('should reject invalid transitions with business rules', () => {
      expect(() => {
        WorkOrderStateMachine.validateBusinessRules(
          WorkOrderStatus.CLOSED,
          WorkOrderStatus.OPEN
        );
      }).toThrow(MESError);
    });

    it('should accept completion with work order data', () => {
      expect(() => {
        WorkOrderStateMachine.validateBusinessRules(
          WorkOrderStatus.ON_PROCESS,
          WorkOrderStatus.COMPLETE,
          {
            confirmedQuantity: 100,
            plannedQuantity: 100,
            scrapQuantity: 0
          }
        );
      }).not.toThrow();
    });
  });
});