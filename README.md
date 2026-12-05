# rag-knowledge-base

基于 FastAPI + React 的 RAG 知识库脚手架。当前阶段已打通本地开发链路：PostgreSQL（pgvector）、后端健康检查、腾讯云 COS 连通性探测，以及前端状态看板。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 前端 | React 19、TypeScript、Vite 8、Ant Design 6、TanStack Query、Zustand、React Router |
| 后端 | FastAPI、Uvicorn、Pydantic Settings、SQLAlchemy 2（asyncio）、Alembic |
| 数据库 | PostgreSQL 16 + pgvector（Docker Compose） |
| 对象存储 | 腾讯云 COS（`cos-python-sdk-v5`） |
| 包管理 | 后端 `uv`，前端 `npm` |
| API 客户端生成 | `@hey-api/openapi-ts`（从 `/openapi.json` 生成） |

## 仓库结构

```text
rag-knowledge-base/
├── .env.example              # 环境变量模板（可提交）
├── .env                      # 本地密钥（勿提交）
├── docker-compose.yml        # PostgreSQL + pgvector
├── backend/
│   ├── alembic/              # 异步迁移入口
│   ├── alembic.ini
│   ├── pyproject.toml
│   ├── main.py               # 兼容入口，转发到 app.main
│   └── app/
│       ├── main.py           # FastAPI 应用入口
│       ├── api/
│       │   ├── deps.py       # 依赖注入（DbSession）
│       │   ├── error_handlers.py
│       │   └── routes/
│       │       └── health.py # /api/health*
│       ├── core/
│       │   ├── config.py     # 读取项目根目录 .env
│       │   ├── exceptions.py
│       │   └── logging.py
│       ├── db/
│       │   ├── base.py       # Declarative Base
│       │   └── session.py    # AsyncEngine / AsyncSession
│       └── storage/
│           └── cos_client.py # COS 封装与 ping
└── frontend/
    ├── openapi-ts.config.ts  # OpenAPI 客户端生成配置
    ├── vite.config.ts        # 开发代理 /api -> :8000
    └── src/
        ├── api/client.ts     # 客户端拦截器
        ├── client/           # openapi-ts 生成代码
        ├── layouts/          # 基础布局
        ├── pages/HomePage.tsx
        ├── routes/
        └── stores/
```

## 功能现状

已实现：

- 后端存活探针：`GET /api/health`
- 数据库连通性：`GET /api/health/db`
- COS 连通性：`GET /api/health/cos`（未配置时返回 `not_configured`）
- 前端首页三张健康状态卡片
- Vite 将 `/api` 代理到后端 `8000`
- Alembic 异步迁移骨架（`env.py` 已接入 `settings.database_url` 与 `Base.metadata`）

规划中（前端菜单已占位，暂不可点）：

- 文档管理
- 知识问答

## 环境要求

- Windows / macOS / Linux
- Python **≥ 3.14**（见 `backend/pyproject.toml`）
- Node.js（建议 20+）与 npm
- [uv](https://docs.astral.sh/uv/)
- Docker Desktop（用于 PostgreSQL）
  - Windows 需启用虚拟机平台 / WSL2，并确保 Docker Engine 已 Running

## 快速开始

### 1. 克隆并配置环境变量

```bash
cd rag-knowledge-base
cp .env.example .env
```

按需编辑 `.env`：

| 变量 | 说明 |
| --- | --- |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` / `POSTGRES_PORT` | 与 `docker-compose.yml` 共用 |
| `DATABASE_URL` | 后端连接串，必须使用 `postgresql+asyncpg://...` |
| `COS_SECRET_ID` / `COS_SECRET_KEY` / `COS_REGION` / `COS_BUCKET` | 腾讯云 COS；可不填，健康检查会显示「未配置」 |
| `CORS_ORIGINS` | 默认 `http://localhost:5173` |
| `APP_NAME` / `LOG_LEVEL` | 应用名与日志级别 |

> `.env` 已在 `.gitignore` 中忽略，请勿提交密钥。

### 2. 启动 PostgreSQL

```bash
docker compose up -d
docker compose ps
```

容器名：`rag-kb-postgres`，默认映射 `5432`。

国内若拉取 `pgvector/pgvector:pg16` 很慢或失败，可为 Docker 配置 registry mirrors（例如 DaoCloud / 1ms / 1Panel），然后重启 Docker Desktop 再执行 `docker compose up -d`。

### 3. 启动后端

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

验证：

- 文档：http://127.0.0.1:8000/docs
- OpenAPI：http://127.0.0.1:8000/openapi.json
- 健康检查：http://127.0.0.1:8000/api/health

说明：默认 jsDelivr CDN 在国内常导致 `/docs` 白屏，项目已改为 BootCDN 加载 Swagger UI。

### 4. 生成前端 API 客户端

后端必须先启动，再执行：

```bash
cd frontend
npm install
npm run gen:api
```

会读取 `http://localhost:8000/openapi.json`，生成到 `frontend/src/client/`。

### 5. 启动前端

```bash
cd frontend
npm run dev
```

打开 http://localhost:5173/ 。首页三个卡片都显示「正常」，说明前后端、数据库、COS 链路已通。

## 常用命令

### 后端

```bash
cd backend

# 安装依赖
uv sync

# 开发启动
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Alembic（在 backend 目录执行）
uv run alembic revision --autogenerate -m "init"
uv run alembic upgrade head
uv run alembic current
```

### 前端

```bash
cd frontend

npm install
npm run gen:api   # 后端需在 8000 端口可用
npm run dev
npm run build
npm run lint
```

### Docker

```bash
docker compose up -d
docker compose logs -f postgres
docker compose down
```

## API 一览

| 方法 | 路径 | 说明 | 典型响应 |
| --- | --- | --- | --- |
| `GET` | `/api/health` | 后端存活 | `{ "status": "ok" }` |
| `GET` | `/api/health/db` | 执行 `SELECT 1` | `ok` / `error` |
| `GET` | `/api/health/cos` | `head_bucket` | `ok` / `error` / `not_configured` |

统一业务错误形态（见 `app/api/error_handlers.py`）：

```json
{ "code": "internal_error", "message": "服务内部错误" }
```

## 配置与关键实现说明

### 配置加载

`backend/app/core/config.py` 从**仓库根目录** `.env` 读取配置（不是 `backend/.env`），通过 `settings` 单例暴露给全项目。

### 数据库

- `create_async_engine(settings.database_url)` + `async_sessionmaker`
- FastAPI 依赖：`DbSession = Annotated[AsyncSession, Depends(get_session)]`
- ORM 基类：`app.db.base.Base`

### COS

- 未配置凭据时，`/api/health/cos` 返回 `not_configured`，不抛错
- 已配置时通过 `head_bucket` 探测桶可达性

### 前端代理

`vite.config.ts`：

```ts
proxy: {
  '/api': {
    target: 'http://localhost:8000',
    changeOrigin: true,
  },
}
```

因此浏览器请求同源 `/api/...`，由 Vite 转发到后端。

## 本地排障

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| `docker compose up -d` 无输出 / 卡住 | Docker Engine 未就绪，或 WSL/虚拟机平台未启用 | 确认 Desktop 左下角 Engine running；Windows 启用虚拟机平台后重启 |
| 镜像拉取超时 | 无法直连 Docker Hub | 配置 Docker registry-mirrors 后重试 |
| `Could not import module "app.main"` | 启动模块路径不对 | 使用 `app.main:app`，在 `backend` 目录执行 |
| `/docs` 白屏 | Swagger CDN 不可达 | 项目已切 BootCDN；强制刷新；或直接看 `/openapi.json` |
| `npm run gen:api` 失败 | 后端未启动或 OpenAPI 不可达 | 先保证 `http://127.0.0.1:8000/openapi.json` 返回 200 |
| `.env` 出现在 Git Changes | 文件曾被 `git add`，ignore 拦不住已跟踪文件 | `git rm --cached -f .env`，本地文件保留 |

## 开发约定

1. 密钥只放根目录 `.env`，提交用 `.env.example`。
2. 后端改动 OpenAPI 后，记得重新 `npm run gen:api`。
3. 新增 ORM 模型应继承 `app.db.base.Base`，并用 Alembic 生成迁移。
4. 业务异常统一走 `AppException`，由全局处理器转成 JSON。

## 许可证

未指定。若对外开源，请补充 LICENSE。
