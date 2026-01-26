import { Material } from '../types/business';
import { CreateMaterialRequest, UpdateMaterialRequest, ErrorCodes, MESError } from '../types/api';
import { MaterialRepository, MaterialFilters } from '../repositories/material.repository';

export interface MaterialService {
  createMaterial(request: CreateMaterialRequest): Promise<Material>;
  getMaterial(materialNumber: string): Promise<Material>;
  updateMaterial(materialNumber: string, request: UpdateMaterialRequest): Promise<Material>;
  deleteMaterial(materialNumber: string): Promise<void>;
  listMaterials(filters?: MaterialFilters): Promise<Material[]>;
  validateMaterialExists(materialNumber: string): Promise<void>;
  getMaterialTypes(): Promise<string[]>;
  getMaterialUnits(): Promise<string[]>;
}

export class MaterialServiceImpl implements MaterialService {
  // Predefined material types for classification management (Requirement 1.3)
  private static readonly VALID_MATERIAL_TYPES = [
    'RAW',      // Raw materials
    'SEMI',     // Semi-finished goods
    'FINISHED', // Finished goods
    'SPARE',    // Spare parts
    'TOOL',     // Tools
    'CONSUMABLE' // Consumable materials
  ] as const;

  // Predefined material units for unit management (Requirement 1.4)
  private static readonly VALID_UNITS = [
    'PC',   // Pieces
    'KG',   // Kilograms
    'G',    // Grams
    'M',    // Meters
    'CM',   // Centimeters
    'L',    // Liters
    'ML',   // Milliliters
    'M2',   // Square meters
    'M3',   // Cubic meters
    'SET',  // Sets
    'PAIR', // Pairs
    'BOX',  // Boxes
    'ROLL', // Rolls
    'SHEET' // Sheets
  ] as const;

  constructor(private materialRepository: MaterialRepository) {}

  async createMaterial(request: CreateMaterialRequest): Promise<Material> {
    // Validate material type (Requirement 1.3)
    this.validateMaterialType(request.materialType);
    
    // Validate material unit (Requirement 1.4)
    this.validateMaterialUnit(request.unit);
    
    // Validate material number format
    this.validateMaterialNumber(request.materialNumber);
    
    // Validate description
    this.validateDescription(request.description);

    try {
      // Repository will handle uniqueness validation (Requirement 1.2)
      const material = await this.materialRepository.create({
        materialNumber: request.materialNumber.trim().toUpperCase(),
        description: request.description.trim(),
        materialType: request.materialType.toUpperCase(),
        unit: request.unit.toUpperCase(),
      });

      return material;
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to create material',
        error
      );
    }
  }

  async getMaterial(materialNumber: string): Promise<Material> {
    if (!materialNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Material number is required'
      );
    }

    const material = await this.materialRepository.findByMaterialNumber(
      materialNumber.trim().toUpperCase()
    );

    if (!material) {
      throw new MESError(
        ErrorCodes.MATERIAL_NOT_FOUND,
        `Material with number ${materialNumber} not found`
      );
    }

    return material;
  }

  async updateMaterial(materialNumber: string, request: UpdateMaterialRequest): Promise<Material> {
    if (!materialNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Material number is required'
      );
    }

    // Validate updates if provided
    if (request.materialType !== undefined) {
      this.validateMaterialType(request.materialType);
    }
    
    if (request.unit !== undefined) {
      this.validateMaterialUnit(request.unit);
    }
    
    if (request.description !== undefined) {
      this.validateDescription(request.description);
    }

    // Prepare update data
    const updates: Partial<Omit<Material, 'materialNumber' | 'createdAt' | 'updatedAt'>> = {};
    
    if (request.description !== undefined) {
      updates.description = request.description.trim();
    }
    
    if (request.materialType !== undefined) {
      updates.materialType = request.materialType.toUpperCase();
    }
    
    if (request.unit !== undefined) {
      updates.unit = request.unit.toUpperCase();
    }

    try {
      return await this.materialRepository.update(
        materialNumber.trim().toUpperCase(),
        updates
      );
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to update material',
        error
      );
    }
  }

  async deleteMaterial(materialNumber: string): Promise<void> {
    if (!materialNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Material number is required'
      );
    }

    try {
      const deleted = await this.materialRepository.delete(
        materialNumber.trim().toUpperCase()
      );

      if (!deleted) {
        throw new MESError(
          ErrorCodes.MATERIAL_NOT_FOUND,
          `Material with number ${materialNumber} not found`
        );
      }
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to delete material',
        error
      );
    }
  }

  async listMaterials(filters?: MaterialFilters): Promise<Material[]> {
    try {
      // Validate filters if provided
      if (filters?.materialType) {
        this.validateMaterialType(filters.materialType);
        filters.materialType = filters.materialType.toUpperCase();
      }
      
      if (filters?.unit) {
        this.validateMaterialUnit(filters.unit);
        filters.unit = filters.unit.toUpperCase();
      }

      return await this.materialRepository.findAll(filters);
    } catch (error) {
      if (error instanceof MESError) {
        throw error;
      }
      
      throw new MESError(
        ErrorCodes.INTERNAL_SERVER_ERROR,
        'Failed to retrieve materials',
        error
      );
    }
  }

  async validateMaterialExists(materialNumber: string): Promise<void> {
    if (!materialNumber?.trim()) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        'Material number is required'
      );
    }

    const exists = await this.materialRepository.exists(
      materialNumber.trim().toUpperCase()
    );

    if (!exists) {
      throw new MESError(
        ErrorCodes.MATERIAL_NOT_FOUND,
        `Material with number ${materialNumber} not found`
      );
    }
  }

  async getMaterialTypes(): Promise<string[]> {
    return [...MaterialServiceImpl.VALID_MATERIAL_TYPES];
  }

  async getMaterialUnits(): Promise<string[]> {
    return [...MaterialServiceImpl.VALID_UNITS];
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

  private validateDescription(description: string): void {
    if (!description?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Material description is required'
      );
    }

    const trimmed = description.trim();
    
    if (trimmed.length === 0 || trimmed.length > 100) {
      throw new MESError(
        ErrorCodes.INVALID_FORMAT,
        'Material description must be between 1 and 100 characters'
      );
    }
  }

  private validateMaterialType(materialType: string): void {
    if (!materialType?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Material type is required'
      );
    }

    const upperType = materialType.trim().toUpperCase();
    
    if (!MaterialServiceImpl.VALID_MATERIAL_TYPES.includes(upperType as any)) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        `Invalid material type. Valid types are: ${MaterialServiceImpl.VALID_MATERIAL_TYPES.join(', ')}`
      );
    }
  }

  private validateMaterialUnit(unit: string): void {
    if (!unit?.trim()) {
      throw new MESError(
        ErrorCodes.REQUIRED_FIELD_MISSING,
        'Material unit is required'
      );
    }

    const upperUnit = unit.trim().toUpperCase();
    
    if (!MaterialServiceImpl.VALID_UNITS.includes(upperUnit as any)) {
      throw new MESError(
        ErrorCodes.VALIDATION_FAILED,
        `Invalid material unit. Valid units are: ${MaterialServiceImpl.VALID_UNITS.join(', ')}`
      );
    }
  }
}