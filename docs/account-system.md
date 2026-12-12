# TeamUP 学号账号

学生填写学号和独立的 TeamUP 密码，选择头像后即可注册并登录。负责人事后核验学号。忘记密码的学生私聊 TeamUP 管理员 QQ 2648335990，由管理员核对身份并重置。

## 本机试用

学生环境使用独立数据库。设置 `TEAMUP_AUTH_MODE=student` 和 `TEAMUP_DEMO_MODE=false`，用 `TEAMUP_DB_NAME`、`TEAMUP_DB_USER`、`TEAMUP_DB_PASSWORD` 指向该数据库。使用至少 32 字节的独立 `TEAMUP_SESSION_SECRET`。`TEAMUP_ALLOWED_ORIGIN` 在本机设为 `http://localhost:5181`，正式环境使用 HTTPS。

在账号环境的 `backend` 目录执行。

```powershell
uv sync --frozen
uv run alembic upgrade head
uv run python -m app.seed --foundation-only
uv run uvicorn app.main:app --host 127.0.0.1 --port 8087
```

另开终端在 `frontend` 目录执行。

```powershell
$env:TEAMUP_API_TARGET = 'http://127.0.0.1:8087'
npm exec vite -- --host localhost --port 5181 --strictPort
```

| 页面       | 路径               |
| ---------- | ------------------ |
| 登录或注册 | `/login`           |
| 找回密码   | `/reset-password`  |
| 账号安全   | `/center/security` |
| 管理后台   | `/admin`           |

Demo 环境在导航中提供四种演示身份。学生环境在同一位置提供登录入口，登录后点击账号图标进入账号安全页。

## 管理员入口和授权

1. 管理员先创建自己的 TeamUP 学号账号。运营人员核对身份后，在对应学生环境的 `backend` 目录运行 `uv run python -m app.account_admin verify`，输入目标学号。
2. 在同一环境运行 `uv run python -m app.account_admin grant-admin`，输入已核验且启用的学号。授予权限时会生成一次性显示的临时密码，并撤销该账号的旧会话。运营人员私下将密码交给本人。
3. 管理员访问 `/admin`，用获授权的学号登录。已登录的管理员也可从「账号安全 → 管理后台」进入。登录后可在账号安全页换为自己的密码，管理员新密码至少 12 个字符。
4. 交接或撤销权限时，在运营终端运行 `uv run python -m app.account_admin revoke-admin`。旧会话会失效，账号可重新登录使用普通学生功能。

管理后台只在学生账号环境启用。首次启用需先执行 `alembic upgrade head`，迁移会给既有账号保留普通学生权限。正式环境的命令使用 `/opt/teamup/runtime/bin/python -m app.account_admin`，从 `/opt/teamup/backend` 运行，并加载与 `teamup.service` 相同的正式配置。

后台概览展示待核验账号、公开内容和击掌意向统计。账号列表可核验、停用、恢复和重置普通学生密码。密码重置会立即撤销该学生的会话，临时密码只在本次操作结果中显示。管理员账号的授权、撤权及账号处置走运营终端。

名片和招募可按状态筛选，审核操作可隐藏或恢复。隐藏会阻止公开访问和新的相关意向，已有意向仍由双方处理。恢复审核只解除管理员的隐藏状态，作者仍决定是否公开。操作记录保存操作者、目标、时间和原因。后台的意向数据采用汇总计数，审核只展示用于处理的公开文字，不显示 QQ、私密经历或意向附言。

## 核验学号和重置密码

在有权限的账号环境终端执行以下命令。除 `review` 外，命令都会提示输入目标学号。

| 命令                                         | 操作                                           |
| -------------------------------------------- | ---------------------------------------------- |
| `uv run python -m app.account_admin review`  | 列出仍待核验的在用学号                         |
| `uv run python -m app.account_admin verify`  | 核对后记录核验时间                             |
| `uv run python -m app.account_admin reset`   | 核对本人身份后生成新密码并撤销该账号的全部会话 |
| `uv run python -m app.account_admin suspend` | 停用账号、撤销会话并下架队伍                   |
| `uv run python -m app.account_admin restore` | 恢复账号，队长可自行重新上架队伍               |

重置命令会在终端显示新密码。请通过私聊交给本人。学生使用新密码重新登录后，可在账号安全页设置自己的密码。

本机使用 `.env.student.local` 时，可在 `backend` 目录加载预览配置再执行上述命令。

```powershell
$teamupPreview = Get-Content ../.env.student.local -Raw | ConvertFrom-StringData
foreach ($item in $teamupPreview.GetEnumerator()) {
  [Environment]::SetEnvironmentVariable($item.Key, $item.Value, 'Process')
}
uv run python -m app.account_admin reset
```

## 注册、登录与会话

- 登录和注册共用一个表单。首次使用的学号须从完整头像图库中选择一款，确认后创建账号。已有账号按原密码验证。
- 已有账号在选择头像前会获得一个按账号 ID 固定分配的 Bloom 头像。登录后可从完整图库中挑选一款，也可保留系统分配的头像。选择保存在 TeamUP，浏览器在本地渲染头像。
- 注册开通账号并登录后，学生可立即完善名片或进入个人中心。新名片的字段开关默认睁眼，表示公开。已有名片沿用保存的公开设置。学号保留前导零，核验时间在负责人确认后写入，已有核验记录继续有效。
- 登录和注册按学号与来源限频。密码按原样验证，哈希使用 Argon2id。
- 学生会话空闲 30 分钟或累计 12 小时后到期。退出撤销当前会话，改密、运营重置和停用撤销该账号的全部会话。学生 Cookie 使用 `Secure`、`HttpOnly`、`SameSite=Strict` 和 `Path=/`。
- 访客可浏览已发布的招募和名片。名片 QQ 按本人的公开设置向已登录学生展示，经历证明、发布、申请、邀请和个人中心需要登录。
- 学号用于登录和运营核验。公开名片、队伍、击掌及业务 `/me` 响应省略学号。写操作检查请求来源及会话绑定的 CSRF 令牌。

## 接口

- `GET /api/v1/auth/capabilities` 返回环境模式。
- `POST /api/v1/auth/login` 和 `POST /api/v1/auth/register` 均接收 `studentId` 与 `password`，注册还要求有效的 `avatarId`。登录遇到未注册学号返回 `401 student_not_registered`，注册遇到重复学号返回 `409 account_exists`。
- `PUT /api/v1/auth/avatar` 接收 `avatarId`，保存当前账号的首次选择。重试同一款式会成功，已选定后提交另一款式会返回 `409 avatar_already_selected`。
- `POST /api/v1/auth/logout` 退出，`POST /api/v1/auth/password/change` 验证当前密码并更新密码。
- `GET /api/v1/me` 恢复当前会话，返回有效管理员标记，并在响应头提供会话绑定的 CSRF 令牌。
- `/api/v1/admin/` 下的管理接口逐次检查管理员权限。写操作沿用请求来源和 CSRF 校验。
