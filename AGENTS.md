# TeamUP 开发指南

一拍即合 TeamUP 服务西南财经大学的竞赛组队。队长从参赛项目出发，说明名额、技能和分工；同学通过招募找队，也可以公开名片让队长按技能找到自己。站内处理申请、邀请和个人击掌，双方同意后转到 QQ 沟通。

## 改动前先定位模块

| 要改什么 | 从哪里看 |
| --- | --- |
| 赛事目录、比赛详情、找队伍与找队友 | 后端赛事资料在 `backend/app/competitions.py`，技能定义和匹配分别在 `skills.py` 和 `services/skill_search.py`。前端页面在 `frontend/src/pages/`，导航从 `App.tsx` 和 `ui/` 追踪。比赛详情页的比赛标题上方不要添加英文副标题。 |
| 招募与个人名片 | 前端编辑和展示组件在 `frontend/src/recruitment/`、`ProfileEditor.tsx` 和 `profile/`。后端 `backend/app/services/recruitments.py` 管招募，`services/profiles/` 管名片读写、公开字段和证明材料。 |
| 申请、邀请与个人击掌 | `backend/app/services/intents.py` 处理发起和回应，`intent_views.py` 决定查看者能读到什么。前端入口在招募和名片详情，收发记录与回应界面在 `pages/IntentLists.tsx`、`pages/IntentDialog.tsx`。 |
| 账号、权限与管理 | `backend/app/services/accounts/` 管账号和会话，`api/dependencies.py` 校验请求身份和权限。管理功能集中在前端 `frontend/src/admin/` 和后端 `api/routes/admin.py`、`services/admin/`。账号流程见 [账号说明](docs/account-system.md)。 |
| 接口与持久化 | `backend/app/api/routes/` 接收请求，`api/schemas/` 定义输入输出，业务逻辑放在 `services/`。SQLAlchemy 模型在 `db/models/`，表结构变更要在 `backend/migrations/versions/` 新增 Alembic 迁移，兼顾已有数据。 |

## 改动时守住的边界

- **公开资料按查看者裁剪。** 后端在返回名片、搜索结果和证明材料前检查可见范围。改公开开关或筛选条件时，同时验证本人和其他同学的视图，避免搜索结果间接暴露隐藏字段。
- **交换 QQ 需要双方同意。** 发起和回应时说清接受后的可见范围。只有收件人能回应待处理意向；接受后，仅参与者可在该条详情读取对方可分享的 QQ。公开页面、收发列表、待回应和婉拒详情均不返回对方 QQ。改这个流程时，用发起人、收件人和第三人验证，并覆盖重复操作。
- **接口从后端生成。** 改请求或响应后，在 `backend` 运行 `uv run python -m app.export_openapi` 更新 `contracts/openapi.json`，再在 `frontend` 运行 `npm run generate:api` 更新 `src/api/schema.ts`。前端业务页面通过 `src/api/client.ts` 接口访问数据；改动同时涉及模拟模式时，同步对应的 mock 行为。
- **本地资料留在本机。** 仓库文档和示例配置只记录公开开发信息。生产运维手册保存在仓库外。真实配置、用户资料和备份不得进入提交、静态资源或发布包。

## 提交前验证

- 前端在 `frontend` 运行 `npm test` 和 `npm run build`。模拟接口适合验证交互；涉及权限、字段可见性或状态变更时，还要验证真实 API。
- 后端在 `backend` 运行 `uv run --frozen pytest -rs`。MySQL 集成用例需要 `TEAMUP_TEST_DATABASE_URL` 指向专用空库 `teamup_test`，测试会清理表。缺少配置时，在交付说明里列出跳过项。

## 开发与提交规范

- 按业务职责组织模块，复用已有类和函数。工具函数与接口 Schema 在所属目录内分文件维护。单个模块建议控制在 200 行以内。
- 类和函数应注明用途。函数内部的注释用于解释难以从代码看出的原因。
- 新增或改动页面、弹窗和组件状态的流转时，为切页、开合和内容切换提供简短过渡，复用共享动效。在内容就绪时播放，保留键盘焦点，并支持系统的减少动态效果设置。提交前实看桌面和手机尺寸。
- 开工前检查工作区，保留已有改动，同步最新的 main。只修改本次任务涉及的模块，遇到与他人改动冲突时先沟通。
- 新功能使用 `feat/描述` 分支，修复使用 `fix/描述` 分支。每次提交只处理一个目的；测试通过后发起合并请求，由其他人审阅批准。
- 临时测试脚本、编辑器配置、日志、本地数据和截图留在本机。反复生成的本地产物用有针对性的 `.gitignore` 规则排除。

## 正式发布

发布前先阅读本机发布手册（Windows 路径为 `%LOCALAPPDATA%\TeamUP\operations\正式站发布.md`），按手册完成构建、备份、迁移、切换和上线验证。手册保存在仓库外，不随代码提交或打包。
