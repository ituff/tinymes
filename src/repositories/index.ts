import { Kysely } from 'kysely';
import { DatabaseSchema } from '../types/database';
import { MaterialRepository, KyselyMaterialRepository } from './material.repository';
import { WorkOrderRepository, KyselyWorkOrderRepository } from './work-order.repository';
import { OperationRepository, KyselyOperationRepository } from './operation.repository';

export interface RepositoryContainer {
  material: MaterialRepository;
  workOrder: WorkOrderRepository;
  operation: OperationRepository;
}

export class RepositoryFactory {
  private static instance: RepositoryFactory;
  private repositories: RepositoryContainer;

  private constructor(db: Kysely<DatabaseSchema>) {
    this.repositories = {
      material: new KyselyMaterialRepository(db),
      workOrder: new KyselyWorkOrderRepository(db),
      operation: new KyselyOperationRepository(db),
    };
  }

  public static getInstance(db: Kysely<DatabaseSchema>): RepositoryFactory {
    if (!RepositoryFactory.instance) {
      RepositoryFactory.instance = new RepositoryFactory(db);
    }
    return RepositoryFactory.instance;
  }

  public static resetInstance(): void {
    RepositoryFactory.instance = null as any;
  }

  public getRepositories(): RepositoryContainer {
    return this.repositories;
  }
}

// Export repository interfaces and implementations
export { MaterialRepository, KyselyMaterialRepository } from './material.repository';
export { WorkOrderRepository, KyselyWorkOrderRepository } from './work-order.repository';
export { OperationRepository, KyselyOperationRepository } from './operation.repository';
export type { MaterialFilters } from './material.repository';
export type { WorkOrderFilters } from './work-order.repository';
export type { OperationFilters } from './operation.repository';