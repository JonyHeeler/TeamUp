# TeamUP 学号账号

学生填写学号和独立的 TeamUP 密码后即可注册并登录。负责人事后核验学号。忘记密码的学生私聊 TeamUP 管理员 QQ 2648335990，由管理员在运营终端直接重置。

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

| 页面 | 路径 |
| --- | --- |
| 登录或注册 | `/login` |
| 找回密码 | `/reset-password` |
| 账号安全 | `/center/security` |

Demo 环境在导航中提供四种演示身份。学生环境在同一位置提供登录入口，登录后点击昵称进入账号安全页。

## 核验学号和重置密码

在有权限的账号环境终端执行以下命令。除 `review` 外，命令都会提示输入目标学号。

| 命令 | 操作 |
| --- | --- |
| `uv run python -m app.account_admin review` | 列出仍待核验的在用学号 |
| `uv run python -m app.account_admin verify` | 核对后记录核验时间 |
| `uv run python -m app.account_admin reset` | 核对本人身份后生成新密码并撤销该账号的全部会话 |
| `uv run python -m app.account_admin suspend` | 停用账号、撤销会话并下架队伍 |
| `uv run python -m app.account_admin restore` | 恢复账号，队长可自行重新上架队伍 |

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

- 登录和注册共用一个表单。首次使用的学号会自动用填写的密码创建账号，并显示「学号未注册，已为你创建账号」。已有账号按原密码验证。
- 注册开通账号并登录后，学生可立即完善名片或进入个人中心。新名片的字段开关默认睁眼，表示公开。已有名片沿用保存的公开设置。学号保留前导零，核验时间在负责人确认后写入，已有核验记录继续有效。
- 登录和注册按学号与来源限频。密码按原样验证，哈希使用 Argon2id。
- 学生会话空闲 30 分钟或累计 12 小时后到期。退出撤销当前会话，改密、运营重置和停用撤销该账号的全部会话。学生 Cookie 使用 `Secure`、`HttpOnly`、`SameSite=Strict` 和 `Path=/`。
- 访客可浏览已发布的招募和名片。名片 QQ 按本人的公开设置向已登录学生展示，经历证明、发布、申请、邀请和个人中心需要登录。
- 学号用于登录和运营核验。公开名片、队伍、击掌及业务 `/me` 响应省略学号。写操作检查请求来源及会话绑定的 CSRF 令牌。

## 接口

- `GET /api/v1/auth/capabilities` 返回环境模式。
- `POST /api/v1/auth/login` 和 `POST /api/v1/auth/register` 均接收 `studentId` 与 `password`。登录遇到未注册学号返回 `401 student_not_registered`，注册遇到重复学号返回 `409 account_exists`。
- `POST /api/v1/auth/logout` 退出，`POST /api/v1/auth/password/change` 验证当前密码并更新密码。
- `GET /api/v1/me` 恢复当前会话，并在响应头提供会话绑定的 CSRF 令牌。管理员重置仅通过运营命令执行。
