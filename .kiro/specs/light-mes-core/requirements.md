# 需求文档

## 介绍

轻量级制造执行系统(MES)是一个专为中小型制造企业设计的最小可行性产品，旨在提供核心的生产管理功能。系统采用模块化单体架构，支持物料管理、工单管理、工序管理和报工系统等核心业务流程。

## 术语表

- **MES_System**: 制造执行系统主体
- **Material_Manager**: 物料管理模块
- **Work_Order_Manager**: 工单管理模块
- **Operation_Manager**: 工序管理模块
- **Confirmation_Manager**: 报工管理模块
- **Database_Manager**: 数据库管理模块
- **Work_Order**: 生产工单
- **Operation**: 工序
- **Material**: 物料
- **Confirmation**: 报工记录

## 需求

### 需求 1: 物料管理

**用户故事:** 作为生产管理员，我需要管理物料基础数据，以便为生产计划提供准确的物料信息。

#### 验收标准

1. THE Material_Manager SHALL 维护物料基础数据包括物料号、描述、类型和单位
2. WHEN 创建新物料时，THE Material_Manager SHALL 验证物料号的唯一性
3. THE Material_Manager SHALL 支持物料类型分类管理
4. THE Material_Manager SHALL 支持物料单位管理
5. WHEN 查询物料时，THE Material_Manager SHALL 返回完整的物料信息

### 需求 2: 工单创建和基础管理

**用户故事:** 作为生产计划员，我需要创建和管理生产工单，以便组织和跟踪生产活动。

#### 验收标准

1. WHEN 创建工单时，THE Work_Order_Manager SHALL 自动生成工单号使用 YYYYMMDDxxxx 格式
2. THE Work_Order_Manager SHALL 固定工厂代码为 'SZ01' 和工单类型为 'PP01'
3. WHEN 创建工单时，THE Work_Order_Manager SHALL 验证物料号的有效性
4. THE Work_Order_Manager SHALL 设置新工单的初始状态为 'Open'
5. THE Work_Order_Manager SHALL 记录工单创建时间戳

### 需求 3: 工单状态流转管理

**用户故事:** 作为生产主管，我需要控制工单状态流转，以便管理生产进度和确保流程合规性。

#### 验收标准

1. WHEN 工单状态为 'Open' 时，THE Work_Order_Manager SHALL 允许下达操作转换为 'Release' 状态
2. WHEN 工单状态为 'Release' 时，THE Work_Order_Manager SHALL 允许开始操作转换为 'On Process' 状态
3. WHEN 工单状态为 'On Process' 且完工数量验证通过时，THE Work_Order_Manager SHALL 允许完工操作转换为 'Complete' 状态
4. WHEN 工单状态为 'Complete' 时，THE Work_Order_Manager SHALL 允许关闭操作转换为 'Closed' 状态
5. WHEN 工单状态为 'Closed' 时，THE Work_Order_Manager SHALL 锁定工单禁止进一步修改

### 需求 4: 工序管理

**用户故事:** 作为工艺工程师，我需要定义和管理工单工序，以便规划详细的生产流程。

#### 验收标准

1. THE Operation_Manager SHALL 支持为工单定义多个工序
2. THE Operation_Manager SHALL 为每个工序分配工作中心
3. THE Operation_Manager SHALL 管理工序状态包括 'Open', 'Release', 'Holding', 'On Process', 'Complete'
4. WHEN 创建工序时，THE Operation_Manager SHALL 设置初始状态为 'Open'
5. THE Operation_Manager SHALL 记录工序的计划数量和完工数量

### 需求 5: 报工系统

**用户故事:** 作为操作工，我需要进行工序报工，以便记录实际生产进度和数量。

#### 验收标准

1. THE Confirmation_Manager SHALL 支持工序开始、暂停、完成操作
2. WHEN 进行报工时，THE Confirmation_Manager SHALL 记录完工数量和报废数量
3. THE Confirmation_Manager SHALL 创建报工记录包含操作类型、数量和时间戳
4. WHEN 报工完成时，THE Confirmation_Manager SHALL 自动更新工序和工单的累计数量
5. THE Confirmation_Manager SHALL 验证报工数量的合理性

### 需求 6: 数据库管理

**用户故事:** 作为系统管理员，我需要可靠的数据存储，以便确保生产数据的完整性和一致性。

#### 验收标准

1. THE Database_Manager SHALL 使用 better-sqlite3 作为数据库引擎
2. THE Database_Manager SHALL 强制启用 WAL 模式
3. THE Database_Manager SHALL 实现单进程写入锁机制
4. THE Database_Manager SHALL 支持数据库迁移脚本
5. THE Database_Manager SHALL 提供事务支持确保数据一致性

### 需求 7: 系统架构

**用户故事:** 作为系统架构师，我需要清晰的分层架构，以便系统具有良好的可维护性和扩展性。

#### 验收标准

1. THE MES_System SHALL 采用 Controller-Service-Repository 分层架构
2. WHEN 处理业务逻辑时，THE MES_System SHALL 在 Service 层实现
3. THE MES_System SHALL 使用 Kysely 提供类型安全的数据库操作
4. THE MES_System SHALL 采用模块化设计分离不同业务领域
5. THE MES_System SHALL 使用 Fastify 作为 Web 框架

### 需求 8: 数据验证和完整性

**用户故事:** 作为质量管理员，我需要系统确保数据的准确性和完整性，以便维护生产记录的可靠性。

#### 验收标准

1. WHEN 输入数据时，THE MES_System SHALL 验证所有必填字段
2. WHEN 进行数量操作时，THE MES_System SHALL 验证数量为非负数
3. THE MES_System SHALL 验证外键引用的有效性
4. WHEN 状态转换时，THE MES_System SHALL 验证转换的合法性
5. THE MES_System SHALL 记录所有关键操作的审计日志