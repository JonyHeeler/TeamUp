<h1 align="center">一拍即合 · TeamUP</h1>

<p align="center">
  <strong>面向西南财经大学同学的竞赛组队平台</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-19-087ea4" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178c6" alt="TypeScript 5.8">
  <img src="https://img.shields.io/badge/Python-3.12-3776ab" alt="Python 3.12">
  <img src="https://img.shields.io/badge/FastAPI-009688" alt="FastAPI">
  <img src="https://img.shields.io/badge/MySQL-8.0-4479a1" alt="MySQL 8.0">
</p>

---

## 项目介绍

一拍即合 TeamUP 由 **AI 智能体 + 协会**开发。它把竞赛信息、队伍招募和个人名片放在一个地方，让想参赛的同学能找到合适的队伍，也让队长能按技能寻找队友。

[访问 TeamUP 官网](https://letsteamup.xyz/) · [查看协会的项目介绍](https://jonywang.xyz/AgentClub/teamup/)

<p align="center">
  <img src="docs/assets/teamup-poster.png" width="960" alt="一拍即合 TeamUP 宣传图。左侧是橙蓝击掌主视觉，右侧 iPad 展示平台主页和比赛目录。">
</p>

| 功能 | 可以做什么 |
| --- | --- |
| 浏览比赛 | 从比赛目录查看参赛方式、赛事信息和相关招募。 |
| 找队伍 | 队长发布招募并说明名额、技能和分工，候选人可以申请加入。 |
| 找队友 | 同学可发布个人名片，展示技能、参赛意向和经历，也可以导出简历。队长可按公开学院和预设技能筛选，并发出邀请。 |
| 击掌申请 | 收件人可同意或婉拒申请或邀请，发起人能查看结果。 |
| 隐私设置 | 个人资料可逐项控制公开范围。对方同意后，只有双方能在该条击掌申请详情中查看彼此的 QQ。 |

有使用问题、功能建议或希望收录的比赛，可以从平台的「关于与反馈」联系开发团队。

## 技术栈

### 前端

| 技术 | 用途 |
| --- | --- |
| **React 19 + TypeScript** | 页面组件与类型检查 |
| **Vite** | 本地开发与生产构建 |
| **Radix UI + Sonner** | 选择组件和操作提示 |
| **pdfmake** | 从个人名片导出 PDF 简历 |
| **Vitest + Testing Library** | 前端测试 |

### 后端

| 技术 | 用途 |
| --- | --- |
| **Python 3.12 + uv** | 后端运行和依赖管理 |
| **FastAPI + Uvicorn** | REST API 与应用服务器 |
| **SQLAlchemy + PyMySQL** | 数据访问与 MySQL 连接 |
| **Alembic** | 数据库迁移 |
| **pytest + Ruff** | 后端测试与代码检查 |

### 数据、接口与部署

| 技术 | 用途 |
| --- | --- |
| **MySQL 8.0 + Docker Compose** | 业务数据持久化与本地数据库启动 |
| **OpenAPI + openapi-typescript** | 维护接口契约并生成前端类型 |
| **OpenResty + systemd** | 提供生产环境的静态资源、API 代理与后端服务管理 |

## 快速开始

### 1. 配置环境

需要 **Docker Compose、Python 3.12、uv、Node.js 24 和 npm 11**。在项目根目录复制环境变量模板。

~~~powershell
Copy-Item .env.example .env
~~~

在 [配置模板](.env.example) 对应的位置填写应用数据库密码、MySQL 管理员密码和随机会话签名密钥。本地演示设置 `TEAMUP_DEMO_MODE=true`，前端和 API 均使用 `127.0.0.1`，与配置中的允许来源保持一致。

### 2. 启动数据库和后端

在项目根目录启动 MySQL，然后进入 `backend` 安装依赖、执行迁移并初始化虚构演示资料。

~~~powershell
docker compose up -d --wait db
cd backend
uv sync --frozen
uv run alembic upgrade head
uv run python -m app.seed
uv run uvicorn app.main:app --host 127.0.0.1 --port 8086
~~~

数据库和迁移状态可以通过 [API 就绪检查](http://127.0.0.1:8086/api/v1/health/ready) 查看。

### 3. 启动前端

另开终端，在项目根目录执行以下命令，然后打开 [本地 TeamUP](http://127.0.0.1:5180)。

~~~powershell
cd frontend
npm ci
npm run dev
~~~

只预览界面时，可以在 `frontend` 目录用模拟数据启动。

~~~powershell
$env:VITE_TEAMUP_MOCK = 'true'
npm run dev
Remove-Item Env:VITE_TEAMUP_MOCK
~~~

结束演示后，可在根目录执行 `docker compose stop`。本地数据库保存在 Docker 卷中。学号账号的本机试用、核验和密码重置见 [账号系统运行说明](docs/account-system.md)。

## 演示流程

1. 切到队长林舟，从比赛目录打开「美赛」，创建队伍并为招募名额填入技能与分工。
2. 切到同学许言，在个人中心编辑名片，填写虚构 QQ 和经历，将经历设为不公开，再向林舟的队伍申请加入。
3. 切回林舟，在个人中心接受申请。先查看许言的演示 QQ，再切回许言，在同一条申请中查看林舟的演示 QQ。
4. 由林舟邀请周禾加入队伍，切到周禾婉拒，再切回林舟确认结果与联系方式的可见状态。

已有演示库可以在 `backend` 目录运行 `uv run python -m app.seed --fill-profiles`，为仍使用旧版预置简介的角色补齐演示名片。比赛目录维护在 [赛事配置](backend/app/competitions.py)。

## 目录结构

~~~text
TeamUp/
├── frontend/      # React 前端、接口类型与测试
├── backend/
│   ├── app/       # FastAPI 应用、业务逻辑及演示数据
│   ├── migrations/ # Alembic 迁移
│   └── tests/     # 后端测试
├── contracts/     # OpenAPI 契约与响应样例
├── docs/          # 账号运行说明和宣传图
├── compose.yaml   # 本地 MySQL 服务
└── .env.example   # 本地环境变量模板
~~~

## 开发与验证

在 `frontend` 目录检查格式、运行测试并构建。

~~~powershell
npm run format:check
npm test
npm run build
~~~

在 `backend` 目录检查代码并运行测试。

~~~powershell
uv run ruff check .
uv run --frozen pytest
~~~

MySQL 集成测试需要把 `TEAMUP_TEST_DATABASE_URL` 指向空的专用测试库。测试会迁移该库，并在结束时撤销本轮迁移。

修改接口后，在 `backend` 目录运行 `uv run python -m app.export_openapi` 导出 [OpenAPI 契约](contracts/openapi.json)，再在 `frontend` 目录运行 `npm run generate:api` 更新 TypeScript 类型。[演示样例](contracts/examples/demo.json)用于前端测试，[意向响应样例](contracts/examples/intent-responses.json)覆盖待回应、同意、婉拒及第三方访问被拒绝的情况。
