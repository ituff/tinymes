import { MaterialServiceImpl } from './material.service';
import { MaterialRepository, MaterialFilters } from '../repositories/material.repository';
import { Material } from '../types/business';
import { CreateMaterialRequest, UpdateMaterialRequest, ErrorCodes, MESError } from '../types/api';
import * as fc from 'fast-check';

// Mock repository for testing
class MockMaterialRepository implements MaterialRepository {
  private materials: Map<string, Material> = new Map();

  async create(material: Omit<Material, 'createdAt' | 'updatedAt'>): Promise<Material> {
    if (this.materials.has(material.materialNumber)) {
      throw new MESError(ErrorCodes.DUPLICATE_KEY, 'Material already exists');
    }

    const now = new Date();
    const newMaterial: Material = {
      ...material,
      createdAt: now,
      updatedAt: now,
    };

    this.materials.set(material.materialNumber, newMaterial);
    return newMaterial;
  }

  async findByMaterialNumber(materialNumber: string): Promise<Material | null> {
    return this.materials.get(materialNumber) || null;
  }

  async update(
    materialNumber: string,
    updates: Partial<Omit<Material, 'materialNumber' | 'createdAt' | 'updatedAt'>>
  ): Promise<Material> {
    const existing = this.materials.get(materialNumber);
    if (!existing) {
      throw new MESError(ErrorCodes.MATERIAL_NOT_FOUND, 'Material not found');
    }

    const updated: Material = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };

    this.materials.set(materialNumber, updated);
    return updated;
  }

  async delete(materialNumber: string): Promise<boolean> {
    return this.materials.delete(materialNumber);
  }

  async findAll(filters?: MaterialFilters): Promise<Material[]> {
    let results = Array.from(this.materials.values());
    
    if (filters) {
      if (filters.materialType) {
        results = results.filter(m => m.materialType === filters.materialType);
      }
      
      if (filters.unit) {
        results = results.filter(m => m.unit === filters.unit);
      }
      
      if (filters.search) {
        const searchTerm = filters.search.toLowerCase();
        results = results.filter(m => 
          m.materialNumber.toLowerCase().includes(searchTerm) ||
          m.description.toLowerCase().includes(searchTerm)
        );
      }
    }
    
    return results.sort((a, b) => a.materialNumber.localeCompare(b.materialNumber));
  }

  async exists(materialNumber: string): Promise<boolean> {
    return this.materials.has(materialNumber);
  }
}

describe('MaterialService', () => {
  let materialService: MaterialServiceImpl;
  let mockRepository: MockMaterialRepository;

  beforeEach(() => {
    mockRepository = new MockMaterialRepository();
    materialService = new MaterialServiceImpl(mockRepository);
  });

  describe('createMaterial', () => {
    it('should create a material with valid data', async () => {
      const request: CreateMaterialRequest = {
        materialNumber: 'MAT001',
        description: 'Test Material',
        materialType: 'RAW',
        unit: 'PC',
      };

      const result = await materialService.createMaterial(request);

      expect(result.materialNumber).toBe('MAT001');
      expect(result.description).toBe('Test Material');
      expect(result.materialType).toBe('RAW');
      expect(result.unit).toBe('PC');
      expect(result.createdAt).toBeInstanceOf(Date);
      expect(result.updatedAt).toBeInstanceOf(Date);
    });

    it('should normalize material number and type to uppercase', async () => {
      const request: CreateMaterialRequest = {
        materialNumber: 'mat001',
        description: 'Test Material',
        materialType: 'raw',
        unit: 'pc',
      };

      const result = await materialService.createMaterial(request);

      expect(result.materialNumber).toBe('MAT001');
      expect(result.materialType).toBe('RAW');
      expect(result.unit).toBe('PC');
    });

    it('should reject invalid material type', async () => {
      const request: CreateMaterialRequest = {
        materialNumber: 'MAT001',
        description: 'Test Material',
        materialType: 'INVALID',
        unit: 'PC',
      };

      await expect(materialService.createMaterial(request)).rejects.toThrow(MESError);
    });

    it('should reject invalid material unit', async () => {
      const request: CreateMaterialRequest = {
        materialNumber: 'MAT001',
        description: 'Test Material',
        materialType: 'RAW',
        unit: 'INVALID',
      };

      await expect(materialService.createMaterial(request)).rejects.toThrow(MESError);
    });

    it('should reject empty material number', async () => {
      const request: CreateMaterialRequest = {
        materialNumber: '',
        description: 'Test Material',
        materialType: 'RAW',
        unit: 'PC',
      };

      await expect(materialService.createMaterial(request)).rejects.toThrow(MESError);
    });

    it('should reject empty description', async () => {
      const request: CreateMaterialRequest = {
        materialNumber: 'MAT001',
        description: '',
        materialType: 'RAW',
        unit: 'PC',
      };

      await expect(materialService.createMaterial(request)).rejects.toThrow(MESError);
    });
  });

  describe('getMaterial', () => {
    it('should return material when it exists', async () => {
      // First create a material
      const request: CreateMaterialRequest = {
        materialNumber: 'MAT001',
        description: 'Test Material',
        materialType: 'RAW',
        unit: 'PC',
      };
      await materialService.createMaterial(request);

      const result = await materialService.getMaterial('MAT001');

      expect(result.materialNumber).toBe('MAT001');
      expect(result.description).toBe('Test Material');
    });

    it('should throw error when material does not exist', async () => {
      await expect(materialService.getMaterial('NONEXISTENT')).rejects.toThrow(MESError);
    });

    it('should reject empty material number', async () => {
      await expect(materialService.getMaterial('')).rejects.toThrow(MESError);
    });
  });

  describe('updateMaterial', () => {
    beforeEach(async () => {
      // Create a test material
      const request: CreateMaterialRequest = {
        materialNumber: 'MAT001',
        description: 'Test Material',
        materialType: 'RAW',
        unit: 'PC',
      };
      await materialService.createMaterial(request);
    });

    it('should update material description', async () => {
      const updateRequest: UpdateMaterialRequest = {
        description: 'Updated Description',
      };

      const result = await materialService.updateMaterial('MAT001', updateRequest);

      expect(result.description).toBe('Updated Description');
      expect(result.materialType).toBe('RAW'); // Should remain unchanged
    });

    it('should update material type', async () => {
      const updateRequest: UpdateMaterialRequest = {
        materialType: 'FINISHED',
      };

      const result = await materialService.updateMaterial('MAT001', updateRequest);

      expect(result.materialType).toBe('FINISHED');
      expect(result.description).toBe('Test Material'); // Should remain unchanged
    });

    it('should reject invalid material type in update', async () => {
      const updateRequest: UpdateMaterialRequest = {
        materialType: 'INVALID',
      };

      await expect(materialService.updateMaterial('MAT001', updateRequest)).rejects.toThrow(MESError);
    });
  });

  describe('getMaterialTypes', () => {
    it('should return list of valid material types', async () => {
      const types = await materialService.getMaterialTypes();

      expect(types).toContain('RAW');
      expect(types).toContain('SEMI');
      expect(types).toContain('FINISHED');
      expect(types).toContain('SPARE');
      expect(types).toContain('TOOL');
      expect(types).toContain('CONSUMABLE');
    });
  });

  describe('getMaterialUnits', () => {
    it('should return list of valid material units', async () => {
      const units = await materialService.getMaterialUnits();

      expect(units).toContain('PC');
      expect(units).toContain('KG');
      expect(units).toContain('M');
      expect(units).toContain('L');
    });
  });

  // Property-Based Tests
  describe('Property-Based Tests', () => {
    /**
     * **Feature: light-mes-core, Property 3: 物料分类管理**
     * 
     * Property: For any valid material type, the system should support material creation, 
     * querying, and classification management for that type.
     * 
     * **Validates: Requirements 1.3**
     */
    describe('Property 3: Material Classification Management', () => {
      it('should support material creation, querying, and classification for any valid material type', async () => {
        await fc.assert(
          fc.asyncProperty(
            // Generate valid material types
            fc.constantFrom('RAW', 'SEMI', 'FINISHED', 'SPARE', 'TOOL', 'CONSUMABLE'),
            // Generate valid material data
            fc.record({
              materialNumber: fc.string({ minLength: 1, maxLength: 18 }).filter(s => /^[A-Za-z0-9\-_]+$/.test(s)),
              description: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
              unit: fc.constantFrom('PC', 'KG', 'G', 'M', 'CM', 'L', 'ML', 'M2', 'M3', 'SET', 'PAIR', 'BOX', 'ROLL', 'SHEET')
            }),
            async (materialType, materialData) => {
              // Reset repository for each test iteration
              mockRepository = new MockMaterialRepository();
              materialService = new MaterialServiceImpl(mockRepository);

              const createRequest: CreateMaterialRequest = {
                materialNumber: materialData.materialNumber,
                description: materialData.description,
                materialType: materialType,
                unit: materialData.unit
              };

              // 1. Test material creation with the given type
              const createdMaterial = await materialService.createMaterial(createRequest);
              
              // Verify the material was created with correct type (normalized to uppercase)
              expect(createdMaterial.materialType).toBe(materialType.toUpperCase());
              expect(createdMaterial.materialNumber).toBe(materialData.materialNumber.toUpperCase());
              expect(createdMaterial.description).toBe(materialData.description);
              expect(createdMaterial.unit).toBe(materialData.unit.toUpperCase());

              // 2. Test material querying by material number
              const retrievedMaterial = await materialService.getMaterial(createdMaterial.materialNumber);
              expect(retrievedMaterial.materialType).toBe(materialType.toUpperCase());
              expect(retrievedMaterial.materialNumber).toBe(createdMaterial.materialNumber);

              // 3. Test classification management - verify the type is in the valid types list
              const validTypes = await materialService.getMaterialTypes();
              expect(validTypes).toContain(materialType.toUpperCase());

              // 4. Test filtering by material type (if listMaterials supports filtering)
              const allMaterials = await materialService.listMaterials({ materialType: materialType });
              expect(allMaterials).toHaveLength(1);
              expect(allMaterials[0].materialType).toBe(materialType.toUpperCase());

              // 5. Test updating material type to another valid type
              const newType = materialType === 'RAW' ? 'FINISHED' : 'RAW';
              const updatedMaterial = await materialService.updateMaterial(
                createdMaterial.materialNumber,
                { materialType: newType }
              );
              expect(updatedMaterial.materialType).toBe(newType);
            }
          ),
          { numRuns: 100 } // Run 100 iterations as specified in design document
        );
      });
    });
  });
});