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

## 开发规范

开发规范没有固定的，也没有最好的。我们希望代码尽可能做到易维护、易拓展、易迁移、易阅读。

1. **解耦与复用**　尽量采用面向对象的设计，封装可复用的类和函数。单个模块建议控制在 200 行以内。
2. **模块化开发与运行**　每个模块封装在自己所属的包内。
3. **类和函数的注释**　每个类和函数都应写明用途。函数内部可以省略注释。
4. **代码组织**　工具、Schema 等不同功能的代码，放在同一目录下的不同模块中。
5. **界面流转**　页面切换、弹窗开合和组件状态切换使用简短过渡，遵循系统的减少动态效果设置。改动界面后实看桌面和手机尺寸，确认布局和动效。

## 提交规范

1. **同步主分支**　开发前拉取最新的 `main` 分支，只修改自己负责的模块。发生冲突时先沟通。
2. **通过合并请求提交**　开新分支，测试通过后提交并发起合并请求。**禁止自己审批通过合并请求。**
3. **控制提交内容**　个人测试代码、`.vscode`、日志、数据和截图等留在本地。对命名统一的测试产物、日志、数据等自动生成内容，在 `.gitignore` 中添加有针对性的规则。
4. **统一分支命名**　修复用 `fix/修改内容`，新增功能用 `feat/新增功能`。
5. **小步提交**　每次提交尽量只包含一个功能，避免一次提交过多代码。
