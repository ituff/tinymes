import { Kysely } from 'kysely';
import { DatabaseSchema, MaterialTable } from '../types/database';
import { Material } from '../types/business';
import { ErrorCodes, MESError } from '../types/api';

export interface MaterialFilters {
  materialType?: string;
  unit?: string;
  search?: string; // Search in material number or description
}

export interface MaterialRepository {
  create(material: Omit<Material, 'createdAt' | 'updatedAt'>): Promise<Material>;
  findByMaterialNumber(materialNumber: string): Promise<Material | null>;
  update(materialNumber: string, updates: Partial<Omit<Material, 'materialNumber' | 'createdAt' | 'updatedAt'>>): Promise<Material>;
  delete(materialNumber: string): Promise<boolean>;
  findAll(filters?: MaterialFilters): Promise<Material[]>;
  exists(materialNumber: string): Promise<boolean>;
}

export class KyselyMaterialRepository implements MaterialRepository {
  constructor(private db: Kysely<DatabaseSchema>) {}

  async create(material: Omit<Material, 'createdAt' | 'updatedAt'>): Promise<Material> {
    try {
      const now = new Date().toISOString();
      
      // Check if material already exists
      const existing = await this.exists(material.materialNumber);
      if (existing) {
        throw new MESError(
          ErrorCodes.DUPLICATE_KEY,
          `Material with number ${material.materialNumber} already exists`
        );
      }

      const materialRow: Omit<MaterialTable, 'created_at' | 'updated_at'> & {
        created_at: string;
        updated_at: string;
      } = {
        material_number: material.materialNumber,
        description: material.description,
        material_type: material.materialType,
        unit: material.unit,
        created_at: now,
        updated_at: now,
      };

      await this.db
        .insertInto('materials')
        .values(materialRow)
        .execute();

      return this.mapToBusinessEntity(materialRow);
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      // Handle SQLite constraint violations
      if (error instanceof Error && error.message.includes('UNIQUE constraint failed')) {
        throw new MESError(
          ErrorCodes.DUPLICATE_KEY,
          `Material with number ${material.materialNumber} already exists`
        );
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to create material',
        error
      );
    }
  }

  async findByMaterialNumber(materialNumber: string): Promise<Material | null> {
    try {
      const result = await this.db
        .selectFrom('materials')
        .selectAll()
        .where('material_number', '=', materialNumber)
        .executeTakeFirst();

      return result ? this.mapToBusinessEntity(result) : null;
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to find material',
        error
      );
    }
  }

  async update(
    materialNumber: string,
    updates: Partial<Omit<Material, 'materialNumber' | 'createdAt' | 'updatedAt'>>
  ): Promise<Material> {
    try {
      // Check if material exists
      const existing = await this.findByMaterialNumber(materialNumber);
      if (!existing) {
        throw new MESError(
          ErrorCodes.MATERIAL_NOT_FOUND,
          `Material with number ${materialNumber} not found`
        );
      }

      const now = new Date().toISOString();
      const updateData: Partial<MaterialTable> = {
        updated_at: now,
      };

      if (updates.description !== undefined) {
        updateData.description = updates.description;
      }
      if (updates.materialType !== undefined) {
        updateData.material_type = updates.materialType;
      }
      if (updates.unit !== undefined) {
        updateData.unit = updates.unit;
      }

      await this.db
        .updateTable('materials')
        .set(updateData)
        .where('material_number', '=', materialNumber)
        .execute();

      // Return the updated material
      const updated = await this.findByMaterialNumber(materialNumber);
      if (!updated) {
        throw new MESError(
          ErrorCodes.DATABASE_ERROR,
          'Failed to retrieve updated material'
        );
      }

      return updated;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to update material',
        error
      );
    }
  }

  async delete(materialNumber: string): Promise<boolean> {
    try {
      // Check if material exists
      const existing = await this.exists(materialNumber);
      if (!existing) {
        return false;
      }

      const result = await this.db
        .deleteFrom('materials')
        .where('material_number', '=', materialNumber)
        .execute();

      return result.length > 0 && result[0].numDeletedRows > 0;
    } catch (error) {
      // Handle foreign key constraint violations
      if (error instanceof Error && error.message.includes('FOREIGN KEY constraint failed')) {
        throw new MESError(
          ErrorCodes.FOREIGN_KEY_VIOLATION,
          `Cannot delete material ${materialNumber} as it is referenced by other records`
        );
      }
      
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to delete material',
        error
      );
    }
  }

  async findAll(filters?: MaterialFilters): Promise<Material[]> {
    try {
      let query = this.db
        .selectFrom('materials')
        .selectAll();

      if (filters) {
        if (filters.materialType) {
          query = query.where('material_type', '=', filters.materialType);
        }
        
        if (filters.unit) {
          query = query.where('unit', '=', filters.unit);
        }
        
        if (filters.search) {
          const searchTerm = `%${filters.search}%`;
          query = query.where((eb) =>
            eb.or([
              eb('material_number', 'like', searchTerm),
              eb('description', 'like', searchTerm),
            ])
          );
        }
      }

      const results = await query
        .orderBy('material_number', 'asc')
        .execute();

      return results.map(row => this.mapToBusinessEntity(row));
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to retrieve materials',
        error
      );
    }
  }

  async exists(materialNumber: string): Promise<boolean> {
    try {
      const result = await this.db
        .selectFrom('materials')
        .select('material_number')
        .where('material_number', '=', materialNumber)
        .executeTakeFirst();

      return result !== undefined;
    } catch (error) {
      throw new MESError(
        ErrorCodes.DATABASE_ERROR,
        'Failed to check material existence',
        error
      );
    }
  }

  private mapToBusinessEntity(row: MaterialTable): Material {
    return {
      materialNumber: row.material_number,
      description: row.description,
      materialType: row.material_type,
      unit: row.unit,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    };
  }
}