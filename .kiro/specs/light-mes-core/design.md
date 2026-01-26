# 设计文档

## 概述

轻量级 MES 系统采用模块化单体架构，基于 TypeScript 和 Node.js 构建。系统使用 Fastify 作为 Web 框架，better-sqlite3 作为数据库引擎，Kysely 作为类型安全的查询构建器。整体架构遵循 Controller-Service-Repository 分层模式，确保关注点分离和代码的可维护性。

系统核心功能包括物料管理、工单管理、工序管理和报工系统，通过严格的状态机管理工单生命周期，确保生产流程的合规性和数据完整性。

## 架构

### 整体架构

```mermaid
graph TB
    subgraph "Presentation Layer"
        C1[Material Controller]
        C2[Work Order Controller]
        C3[Operation Controller]
        C4[Confirmation Controller]
    end
    
    subgraph "Business Logic Layer"
        S1[Material Service]
        S2[Work Order Service]
        S3[Operation Service]
        S4[Confirmation Service]
    end
    
    subgraph "Data Access Layer"
        R1[Material Repository]
        R2[Work Order Repository]
        R3[Operation Repository]
        R4[Confirmation Repository]
    end
    
    subgraph "Database Layer"
        DB[(SQLite Database)]
    end
    
    C1 --> S1
    C2 --> S2
    C3 --> S3
    C4 --> S4
    
    S1 --> R1
    S2 --> R2
    S3 --> R3
    S4 --> R4
    
    R1 --> DB
    R2 --> DB
    R3 --> DB
    R4 --> DB
```

### 模块化设计

系统采用模块化设计，每个业务领域独立封装：

- **Material Module**: 物料管理模块
- **Work Order Module**: 工单管理模块
- **Operation Module**: 工序管理模块
- **Confirmation Module**: 报工管理模块
- **Shared Module**: 共享组件和工具

### 分层架构

1. **Controller Layer**: 处理 HTTP 请求，参数验证，响应格式化
2. **Service Layer**: 业务逻辑实现，事务管理，业务规则验证
3. **Repository Layer**: 数据访问抽象，SQL 查询封装
4. **Database Layer**: SQLite 数据存储，WAL 模式配置

## 组件和接口

### 核心接口定义

```typescript
// 物料接口
interface Material {
  materialNumber: string;
  description: string;
  materialType: string;
  unit: string;
  createdAt: Date;
  updatedAt: Date;
}

// 工单接口
interface WorkOrder {
  workOrderNumber: string;
  plant: string; // 固定为 'SZ01'
  orderType: string; // 固定为 'PP01'
  materialNumber: string;
  plannedQuantity: number;
  confirmedQuantity: number;
  scrapQuantity: number;
  status: WorkOrderStatus;
  createdAt: Date;
  updatedAt: Date;
}

// 工序接口
interface Operation {
  workOrderNumber: string;
  operationNumber: string;
  workCenter: string;
  plannedQuantity: number;
  confirmedQuantity: number;
  scrapQuantity: number;
  status: OperationStatus;
  createdAt: Date;
  updatedAt: Date;
}

// 报工记录接口
interface Confirmation {
  id: string;
  workOrderNumber: string;
  operationNumber: string;
  confirmationType: ConfirmationType;
  confirmedQuantity: number;
  scrapQuantity: number;
  confirmedAt: Date;
}
```

### 状态枚举

```typescript
enum WorkOrderStatus {
  OPEN = 'Open',
  RELEASE = 'Release',
  ON_PROCESS = 'On Process',
  COMPLETE = 'Complete',
  CLOSED = 'Closed'
}

enum OperationStatus {
  OPEN = 'Open',
  RELEASE = 'Release',
  HOLDING = 'Holding',
  ON_PROCESS = 'On Process',
  COMPLETE = 'Complete'
}

enum ConfirmationType {
  START = 'Start',
  PAUSE = 'Pause',
  COMPLETE = 'Complete'
}
```

### 服务接口

```typescript
interface MaterialService {
  createMaterial(material: CreateMaterialRequest): Promise<Material>;
  getMaterial(materialNumber: string): Promise<Material | null>;
  updateMaterial(materialNumber: string, updates: UpdateMaterialRequest): Promise<Material>;
  listMaterials(filters?: MaterialFilters): Promise<Material[]>;
}

interface WorkOrderService {
  createWorkOrder(request: CreateWorkOrderRequest): Promise<WorkOrder>;
  getWorkOrder(workOrderNumber: string): Promise<WorkOrder | null>;
  releaseWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
  startWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
  completeWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
  closeWorkOrder(workOrderNumber: string): Promise<WorkOrder>;
}

interface OperationService {
  createOperation(request: CreateOperationRequest): Promise<Operation>;
  getOperation(workOrderNumber: string, operationNumber: string): Promise<Operation | null>;
  updateOperationStatus(workOrderNumber: string, operationNumber: string, status: OperationStatus): Promise<Operation>;
  listOperations(workOrderNumber: string): Promise<Operation[]>;
}

interface ConfirmationService {
  createConfirmation(request: CreateConfirmationRequest): Promise<Confirmation>;
  getConfirmations(workOrderNumber: string, operationNumber?: string): Promise<Confirmation[]>;
}
```

## 数据模型

### 数据库表结构

```sql
-- 物料表
CREATE TABLE materials (
  material_number TEXT PRIMARY KEY,
  description TEXT NOT NULL,
  material_type TEXT NOT NULL,
  unit TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 工单主表
CREATE TABLE wo_headers (
  work_order_number TEXT PRIMARY KEY,
  plant TEXT NOT NULL DEFAULT 'SZ01',
  order_type TEXT NOT NULL DEFAULT 'PP01',
  material_number TEXT NOT NULL,
  planned_quantity REAL NOT NULL CHECK (planned_quantity >= 0),
  confirmed_quantity REAL NOT NULL DEFAULT 0 CHECK (confirmed_quantity >= 0),
  scrap_quantity REAL NOT NULL DEFAULT 0 CHECK (scrap_quantity >= 0),
  status TEXT NOT NULL DEFAULT 'Open',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (material_number) REFERENCES materials(material_number),
  CHECK (status IN ('Open', 'Release', 'On Process', 'Complete', 'Closed'))
);

-- 工单组件表
CREATE TABLE wo_components (
  work_order_number TEXT NOT NULL,
  component_number TEXT NOT NULL,
  required_quantity REAL NOT NULL CHECK (required_quantity >= 0),
  issued_quantity REAL NOT NULL DEFAULT 0 CHECK (issued_quantity >= 0),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (work_order_number, component_number),
  FOREIGN KEY (work_order_number) REFERENCES wo_headers(work_order_number),
  FOREIGN KEY (component_number) REFERENCES materials(material_number)
);

-- 工单工序表
CREATE TABLE wo_operations (
  work_order_number TEXT NOT NULL,
  operation_number TEXT NOT NULL,
  work_center TEXT NOT NULL,
  planned_quantity REAL NOT NULL CHECK (planned_quantity >= 0),
  confirmed_quantity REAL NOT NULL DEFAULT 0 CHECK (confirmed_quantity >= 0),
  scrap_quantity REAL NOT NULL DEFAULT 0 CHECK (scrap_quantity >= 0),
  status TEXT NOT NULL DEFAULT 'Open',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (work_order_number, operation_number),
  FOREIGN KEY (work_order_number) REFERENCES wo_headers(work_order_number),
  CHECK (status IN ('Open', 'Release', 'Holding', 'On Process', 'Complete'))
);

-- 报工记录表
CREATE TABLE wo_confirmations (
  id TEXT PRIMARY KEY,
  work_order_number TEXT NOT NULL,
  operation_number TEXT NOT NULL,
  confirmation_type TEXT NOT NULL,
  confirmed_quantity REAL NOT NULL DEFAULT 0 CHECK (confirmed_quantity >= 0),
  scrap_quantity REAL NOT NULL DEFAULT 0 CHECK (scrap_quantity >= 0),
  confirmed_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (work_order_number, operation_number) REFERENCES wo_operations(work_order_number, operation_number),
  CHECK (confirmation_type IN ('Start', 'Pause', 'Complete'))
);
```

### 数据库索引

```sql
-- 性能优化索引
CREATE INDEX idx_wo_headers_material ON wo_headers(material_number);
CREATE INDEX idx_wo_headers_status ON wo_headers(status);
CREATE INDEX idx_wo_operations_work_center ON wo_operations(work_center);
CREATE INDEX idx_wo_operations_status ON wo_operations(status);
CREATE INDEX idx_wo_confirmations_confirmed_at ON wo_confirmations(confirmed_at);
```

### Kysely 数据库类型定义

```typescript
interface Database {
  materials: MaterialTable;
  wo_headers: WorkOrderHeaderTable;
  wo_components: WorkOrderComponentTable;
  wo_operations: WorkOrderOperationTable;
  wo_confirmations: WorkOrderConfirmationTable;
}

interface MaterialTable {
  material_number: string;
  description: string;
  material_type: string;
  unit: string;
  created_at: string;
  updated_at: string;
}

interface WorkOrderHeaderTable {
  work_order_number: string;
  plant: string;
  order_type: string;
  material_number: string;
  planned_quantity: number;
  confirmed_quantity: number;
  scrap_quantity: number;
  status: string;
  created_at: string;
  updated_at: string;
}
```

## 正确性属性

*属性是应该在系统所有有效执行中保持为真的特征或行为——本质上是关于系统应该做什么的正式声明。属性作为人类可读规范和机器可验证正确性保证之间的桥梁。*

### 属性 1: 物料数据完整性
*对于任何* 物料，创建后查询应返回包含所有必需字段（物料号、描述、类型、单位）的完整信息
**验证: 需求 1.1, 1.5**

### 属性 2: 物料号唯一性
*对于任何* 已存在的物料号，尝试创建具有相同物料号的新物料应被系统拒绝
**验证: 需求 1.2**

### 属性 3: 物料分类管理
*对于任何* 物料类型，系统应支持该类型的物料创建、查询和分类管理
**验证: 需求 1.3**

### 属性 4: 物料单位管理
*对于任何* 有效的物料单位，系统应正确存储和检索该单位信息
**验证: 需求 1.4**

### 属性 5: 工单号生成格式
*对于任何* 新创建的工单，其工单号应符合 YYYYMMDDxxxx 格式
**验证: 需求 2.1**

### 属性 6: 工单固定值设置
*对于任何* 创建的工单，工厂代码应为 'SZ01'，工单类型应为 'PP01'
**验证: 需求 2.2**

### 属性 7: 工单物料号验证
*对于任何* 无效的物料号，使用该物料号创建工单的操作应被系统拒绝
**验证: 需求 2.3**

### 属性 8: 工单初始状态
*对于任何* 新创建的工单，其初始状态应为 'Open'
**验证: 需求 2.4**

### 属性 9: 工单时间戳记录
*对于任何* 创建的工单，应包含有效的创建时间戳
**验证: 需求 2.5**

### 属性 10: 工单状态转换规则
*对于任何* 工单，状态转换应遵循 Open → Release → On Process → Complete → Closed 的合法路径
**验证: 需求 3.1, 3.2, 3.3, 3.4**

### 属性 11: 工单锁定不可变性
*对于任何* 状态为 'Closed' 的工单，任何修改操作都应被系统拒绝
**验证: 需求 3.5**

### 属性 12: 工单工序一对多关系
*对于任何* 工单，应能够定义和管理多个工序
**验证: 需求 4.1**

### 属性 13: 工序工作中心分配
*对于任何* 创建的工序，都应有工作中心分配
**验证: 需求 4.2**

### 属性 14: 工序状态管理
*对于任何* 工序，其状态应在 'Open', 'Release', 'Holding', 'On Process', 'Complete' 范围内
**验证: 需求 4.3**

### 属性 15: 工序初始状态
*对于任何* 新创建的工序，其初始状态应为 'Open'
**验证: 需求 4.4**

### 属性 16: 工序数量跟踪
*对于任何* 工序，应正确记录和维护计划数量和完工数量
**验证: 需求 4.5**

### 属性 17: 报工操作类型支持
*对于任何* 工序，应支持开始、暂停、完成三种报工操作类型
**验证: 需求 5.1**

### 属性 18: 报工记录完整性
*对于任何* 报工操作，应创建包含操作类型、完工数量、报废数量和时间戳的完整记录
**验证: 需求 5.2, 5.3**

### 属性 19: 报工数量自动更新
*对于任何* 报工完成操作，相关工序和工单的累计数量应自动更新
**验证: 需求 5.4**

### 属性 20: 报工数量合理性验证
*对于任何* 不合理的报工数量（如超出计划数量），系统应拒绝该报工操作
**验证: 需求 5.5**

### 属性 21: 数据库并发写入控制
*对于任何* 并发写入操作，单进程写入锁机制应确保数据一致性
**验证: 需求 6.3**

### 属性 22: 事务原子性
*对于任何* 事务操作，要么全部成功要么全部回滚，确保数据一致性
**验证: 需求 6.5**

### 属性 23: 输入数据验证
*对于任何* 输入数据，系统应验证必填字段、数量非负性和外键引用有效性
**验证: 需求 8.1, 8.2, 8.3**

### 属性 24: 状态转换合法性验证
*对于任何* 状态转换请求，系统应验证转换的合法性并拒绝非法转换
**验证: 需求 8.4**

### 属性 25: 审计日志记录
*对于任何* 关键操作（创建、状态转换、报工），系统应生成相应的审计日志记录
**验证: 需求 8.5**

## 错误处理

### 错误分类

1. **验证错误**: 输入数据不符合业务规则
   - 物料号重复
   - 必填字段缺失
   - 数量为负数
   - 无效的状态转换

2. **业务逻辑错误**: 违反业务流程规则
   - 工单状态不允许的操作
   - 报工数量超出计划数量
   - 已关闭工单的修改尝试

3. **数据完整性错误**: 违反数据库约束
   - 外键引用不存在
   - 唯一性约束违反
   - 检查约束失败

4. **系统错误**: 技术层面的错误
   - 数据库连接失败
   - 事务回滚
   - 并发冲突

### 错误处理策略

```typescript
interface ErrorResponse {
  code: string;
  message: string;
  details?: any;
  timestamp: Date;
}

// 错误代码规范
enum ErrorCodes {
  // 验证错误 (1000-1999)
  VALIDATION_FAILED = 'MES-1001',
  REQUIRED_FIELD_MISSING = 'MES-1002',
  INVALID_FORMAT = 'MES-1003',
  NEGATIVE_QUANTITY = 'MES-1004',
  
  // 业务逻辑错误 (2000-2999)
  INVALID_STATE_TRANSITION = 'MES-2001',
  WORK_ORDER_LOCKED = 'MES-2002',
  QUANTITY_EXCEEDED = 'MES-2003',
  MATERIAL_NOT_FOUND = 'MES-2004',
  
  // 数据完整性错误 (3000-3999)
  DUPLICATE_KEY = 'MES-3001',
  FOREIGN_KEY_VIOLATION = 'MES-3002',
  CONSTRAINT_VIOLATION = 'MES-3003',
  
  // 系统错误 (4000-4999)
  DATABASE_ERROR = 'MES-4001',
  TRANSACTION_FAILED = 'MES-4002',
  CONCURRENCY_CONFLICT = 'MES-4003'
}
```

### 错误处理实现

1. **Controller 层**: 捕获和格式化错误响应
2. **Service 层**: 业务逻辑错误检查和抛出
3. **Repository 层**: 数据库错误转换
4. **全局错误处理器**: 统一错误格式和日志记录

## 测试策略

### 双重测试方法

系统采用单元测试和基于属性的测试相结合的方法：

- **单元测试**: 验证特定示例、边界情况和错误条件
- **属性测试**: 验证所有输入的通用属性
- 两者互补，确保全面覆盖

### 单元测试重点

单元测试专注于：
- 特定业务场景的示例
- 组件间集成点
- 边界情况和错误条件
- 状态转换的具体路径

避免编写过多单元测试，属性测试已处理大量输入覆盖。

### 基于属性的测试配置

- **测试库**: 使用 fast-check 进行基于属性的测试
- **最小迭代次数**: 每个属性测试至少 100 次迭代
- **测试标记**: 每个测试必须引用其设计文档属性
- **标记格式**: **Feature: light-mes-core, Property {number}: {property_text}**
- **实现要求**: 每个正确性属性必须由单个基于属性的测试实现

### 测试数据生成

```typescript
// 示例属性测试生成器
const materialGenerator = fc.record({
  materialNumber: fc.string({ minLength: 1, maxLength: 18 }),
  description: fc.string({ minLength: 1, maxLength: 100 }),
  materialType: fc.constantFrom('RAW', 'SEMI', 'FINISHED'),
  unit: fc.constantFrom('PC', 'KG', 'M', 'L')
});

const workOrderGenerator = fc.record({
  materialNumber: fc.string({ minLength: 1, maxLength: 18 }),
  plannedQuantity: fc.float({ min: 0.01, max: 10000 })
});
```

### 测试覆盖率目标

- **代码覆盖率**: 最低 90%
- **分支覆盖率**: 最低 85%
- **属性覆盖率**: 100%（所有正确性属性都有对应测试）
- **业务场景覆盖率**: 所有主要业务流程都有端到端测试

### 性能测试

- **数据库性能**: 测试大量数据下的查询性能
- **并发测试**: 验证 WAL 模式下的并发读写性能
- **内存使用**: 监控长时间运行的内存泄漏
- **响应时间**: API 响应时间应在 100ms 内（95% 百分位）