# rag-knowledge-base

企业级 RAG 知识库：文档上传解析 → 向量/关键词混合检索 → Agentic 检索循环 → Rerank → 流式问答 → 答案校验。  
前端 React，后端 FastAPI + LangGraph，数据库 PostgreSQL 16（pgvector + zhparser），可选 LangSmith 全链路 Trace。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 前端 | React 19、TypeScript、Vite 8、Ant Design 6、TanStack Query、React Router |
| 后端 | FastAPI、Uvicorn、SQLAlchemy 2（asyncio）、Alembic、LangGraph、LangChain |
| 数据库 | PostgreSQL 16 + pgvector + zhparser（Docker Compose） |
| 对象存储 | 腾讯云 COS |
| Embedding / Rerank | 阿里云 DashScope（`text-embedding-v3` / `qwen3-rerank`） |
| Chat | DeepSeek OpenAI 兼容接口（可改；同客户端也用于路由 / Agent / Verify） |
| 可观测性 | LangSmith（`@traceable` + SSE 下发 `trace_id` / `trace_url`） |
| 包管理 | 后端 `uv`，前端 `npm` |
| API 客户端 | `@hey-api/openapi-ts`（从 `/openapi.json` 生成） |

## 能力概览

- **文档管理**：上传（Markdown / PDF / DOCX / HTML）、Docling 解析切分、Embedding 入库、详情与分块浏览、预览/下载、删除/重试
- **知识问答**：SSE 流式回答、引用角标跳转、会话侧栏（新建 / 切换 / 删除）
- **Query 路由**：original / rewrite / HyDE / multi_query（可关）
- **混合检索**：向量（pgvector）+ 中文全文（zhparser `chinese_zh`）→ RRF 融合；前端引用标签显示「向量 / 关键词 / 混合」
- **Agentic RAG**：检索不足时由 LLM planner 决定改写 / 换策略 / 拒答（可关）
- **Rerank**：DashScope `qwen3-rerank` 精排；失败时降级透传不阻断回答
- **答案校验**：生成后校验引用支撑；失败则替换为统一拒答文案
- **LangSmith**：开关 + API Key 同时满足才上报；可配 UI 跳转前缀

### 问答主链路（简化）

LangGraph 负责检索决策；**生成与校验在图外**由 `ChatService` 完成。

```text
normalize_query → route_query → plan_retrieval ⇄ retrieve → observe_context
                         ↓（退出循环）
                      rerank → judge_context → (继续 / refuse)
                         ↓
              stream tokens → verify_answer → SSE 结束
```

## 仓库结构

```text
rag-knowledge-base/
├── .env.example                 # 根目录 .env 模板（后端从这里读）
├── docker-compose.yml           # leikooo/postgres-pgvector-zhparser:pg16
├── postgres.Dockerfile          # 可选：本地编译 zhparser
├── backend/
│   ├── alembic/versions/        # 文档表 / 会话表 / 混合检索迁移
│   ├── app/
│   │   ├── api/routes/          # health / documents / chat
│   │   ├── ingestion/           # 解析、切分、embedding
│   │   ├── retrieval/           # vector / keyword / hybrid
│   │   ├── llm/                 # chat、rewriter、planner、reranker、verifier
│   │   ├── workflows/           # LangGraph 节点与图
│   │   ├── services/            # document / chat（含 SSE 与 verify）
│   │   ├── core/                # config、observability、logging
│   │   ├── db/                  # models、repositories、session
│   │   └── storage/             # COS
│   └── pyproject.toml
└── frontend/
    ├── src/
    │   ├── pages/               # Home / Documents / DocumentDetail / Chat
    │   ├── components/          # CitationList、AgentSteps、QueryRoute、
    │   │                        # ConversationSidebar、TraceIdPanel
    │   ├── api/                 # SSE chatStream、queryKeys
    │   └── client/              # openapi-ts 生成代码
    └── vite.config.ts           # /api → :8000
```

## 环境要求

- Windows / macOS / Linux
- Python **≥ 3.14**（见 `backend/pyproject.toml`）
- Node.js 20+ 与 npm
- [uv](https://docs.astral.sh/uv/)
- Docker Desktop（PostgreSQL）

## 快速开始

### 1. 配置环境变量

```bash
cd rag-knowledge-base
cp .env.example .env
```

至少填写：

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | `postgresql+asyncpg://rag:rag@localhost:5432/rag_kb` |
| `COS_*` | 腾讯云 COS（文档落对象存储；未配时上传不可用，健康检查为 `not_configured`） |
| `EMBEDDING_API_KEY` | DashScope API Key（embedding；也可给 rerank 复用） |
| `CHAT_API_KEY` | Chat 模型 Key（默认 DeepSeek） |
| `RERANK_API_KEY` | 可选；留空则 `EMBEDDING_API_KEY` → `CHAT_API_KEY` |
| `CORS_ORIGINS` | 默认 `http://localhost:5173` |

可选：开启 LangSmith（见下方「LangSmith」）。`.env` 已 gitignore，勿提交密钥。

### 2. 启动 PostgreSQL

```bash
docker compose up -d
docker compose ps
docker compose exec postgres pg_isready -U rag -d rag_kb
```

默认镜像：`leikooo/postgres-pgvector-zhparser:pg16`（预装 **pgvector + zhparser**，免本地编译）。

国内拉镜像慢时，可为 Docker 配置 registry mirrors（如 `docker.1panel.live` / `docker.1ms.run`），或：

```bash
docker pull docker.1panel.live/leikooo/postgres-pgvector-zhparser:pg16
docker tag docker.1panel.live/leikooo/postgres-pgvector-zhparser:pg16 leikooo/postgres-pgvector-zhparser:pg16
```

需要本地构建时，可用仓库内 `postgres.Dockerfile`，并在 `docker-compose.yml` 改回 `build`。

### 3. 数据库迁移

```bash
cd backend
uv sync
uv run alembic upgrade head
uv run alembic current
```

迁移会启用 `vector` / `zhparser`，创建 `chinese_zh` 文本搜索配置、`content_tsv` 生成列与 GIN 索引，以及文档、分块、会话、引用相关表。

### 4. 启动后端

```bash
cd backend
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- 文档：http://127.0.0.1:8000/docs （Swagger 走 BootCDN）
- OpenAPI：http://127.0.0.1:8000/openapi.json
- 健康：http://127.0.0.1:8000/api/health

启动日志里可确认 LangSmith 状态：

- `LangSmith tracing enabled: project=...` → 已开
- `LangSmith tracing disabled (...)` → 未开（前端不会出现 Trace 条）

### 5. 启动前端

```bash
cd frontend
npm install
# 后端需已启动
npm run gen:api
npm run dev
```

打开 http://localhost:5173/

- `/` 健康看板  
- `/documents` 文档管理  
- `/documents/:id` 文档详情 / 分块  
- `/chat` 知识问答（左侧会话列表 + SSE 流式回答）

## 配置说明

`backend/app/core/config.py` 从**仓库根目录** `.env` 读取（不是 `backend/.env`）。

| 类别 | 变量 | 默认 / 说明 |
| --- | --- | --- |
| Embedding | `EMBEDDING_MODEL` / `EMBEDDING_DIM` / `EMBEDDING_BATCH_SIZE` | `text-embedding-v3` / `1024` / `10`（改维度需重建表） |
| 切分 | `CHUNK_SIZE` / `CHUNK_OVERLAP` | `600` / `60` |
| Chat | `CHAT_BASE_URL` / `CHAT_MODEL` / `CHAT_HISTORY_WINDOW` | DeepSeek 兼容接口 / `deepseek-flash` / `5` |
| 检索 | `RETRIEVAL_TOP_K` / `RETRIEVAL_MIN_SCORE` | `5` / `0.6`（交给 LLM 的条数 / 向量分拒答阈值） |
| 混合召回 | `RETRIEVAL_RECALL_TOP_K` / `RRF_K` | `20` / `60`（可写进 `.env`；示例里可省略） |
| Query 路由 | `QUERY_ROUTE_ENABLED` / `MULTI_QUERY_COUNT` | `true` / `3` |
| Agent | `AGENT_LOOP_ENABLED` / `AGENT_MAX_ROUNDS` | `true` / `3` |
| Rerank | `RERANK_ENABLED` / `RERANK_MIN_SCORE` / `RERANK_TIMEOUT` | `true` / `0.3` / `8.0` |
| 校验 | `VERIFY_ANSWER_ENABLED` | `true` |
| LangSmith | 见下一节 | 默认关闭 |

`.env.example` 里的 `HF_ENDPOINT` 仅作 Docling / HuggingFace 下载镜像提示，**应用 Settings 不会读取**；需要时在 shell 里自行 `export`。

### LangSmith

启用条件（同时满足）：

1. `LANGSMITH_TRACING=True`
2. `LANGSMITH_API_KEY` 非空

| 变量 | 说明 |
| --- | --- |
| `LANGSMITH_TRACING` | 总开关；关则强制 `LANGSMITH_TRACING=false`，不下发 `trace_id` |
| `LANGSMITH_API_KEY` | LangSmith API Key |
| `LANGSMITH_PROJECT` | 默认 `rag-knowledge-base` |
| `LANGSMITH_ENDPOINT` | 默认 `https://api.smith.langchain.com` |
| `LANGSMITH_RUN_URL_PREFIX` | 可选。配了才有「在 LangSmith 中查看」链接；只开 tracing 时前端仍显示可复制的 trace id |

`RUN_URL_PREFIX` 格式示例：

```text
https://smith.langchain.com/o/<org_id>/projects/p/<project_id>
```

后端拼成：`{prefix}/r/{trace_id}`。改完 `.env` 后需**重启后端**（`Settings` 启动时缓存）。

## 常用命令

### 后端

```bash
cd backend
uv sync
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
uv run alembic upgrade head
uv run alembic current
uv run alembic revision --autogenerate -m "desc"
```

### 前端

```bash
cd frontend
npm install
npm run gen:api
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

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 后端存活 |
| `GET` | `/api/health/db` | 数据库 `SELECT 1` |
| `GET` | `/api/health/cos` | COS `head_bucket` |
| `GET/POST` | `/api/documents` | 文档列表 / 上传 |
| `GET/DELETE` | `/api/documents/{id}` | 文档详情 / 删除 |
| `POST` | `/api/documents/{id}/retry` | 失败重试入库 |
| `GET` | `/api/documents/{id}/file` | 预览 / 下载原文件 |
| `GET` | `/api/documents/{id}/chunks` | 分块列表 |
| `GET` | `/api/documents/{id}/chunks/{chunk_id}` | 单个分块 |
| `GET/POST` | `/api/conversations` | 会话列表 / 创建 |
| `GET/DELETE` | `/api/conversations/{id}` | 会话详情（含消息）/ 删除 |
| `POST` | `/api/conversations/{id}/chat` | **SSE** 流式问答 |

### SSE 事件（chat）

大致顺序：

`message_start`（含 `trace_id` / `trace_url`）→ `query_route` → `agent_steps` → `citations` → `token`… → `verify_result`（可选）→ `message_end`  
出错时发送 `error`。

前端用 `@microsoft/fetch-event-source` 消费（见 `frontend/src/api/chatStream.ts`）。

统一业务错误：

```json
{ "code": "internal_error", "message": "服务内部错误" }
```

当前**无登录鉴权**；OpenAPI / 前端里的 auth 钩子为预留。

## 本地排障

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| 拉镜像慢 / 超时 | Docker Hub 不稳定 | 配 registry-mirrors，或用 `docker.1panel.live/...` 拉取后 tag |
| `CREATE EXTENSION zhparser` 失败 | 镜像无 zhparser | 确认使用 `leikooo/postgres-pgvector-zhparser:pg16` |
| 引用标签全是「向量」、没有「混合」 | 关键词路无命中或异常降级为空 | 查 uvicorn 是否有 `hybrid retrieve keyword 路异常`；确认迁移已建 `chinese_zh` / `content_tsv` |
| 没有 Trace / 「在 LangSmith 中查看」 | tracing 关、缺 key、或缺 URL 前缀 | `LANGSMITH_TRACING=True` + `LANGSMITH_API_KEY`；跳转还需 `LANGSMITH_RUN_URL_PREFIX`；改完重启后端 |
| 问答只有用户消息、无回复 | 后端流式中途异常 | 看 uvicorn 日志；常见为缺 import / rerank key / LLM 超时 |
| Rerank 报错后仍能答 | 设计为降级不重排 | 检查 `RERANK_API_KEY` / `EMBEDDING_API_KEY` 是否为 DashScope Key |
| Verify 偶发不过 | 模型编造了片段外内容 | 属预期；失败会替换为拒答文案 |
| 提示「故意答错」仍答对 | System prompt 禁止编造，优先于用户括号指令 | 属预期；要测 Verify 失败需换弱约束或注入错误答案 |
| Docling 首次解析很慢 / HF 超时 | 模型下载受阻 | 在 shell 设置 `HF_ENDPOINT=https://hf-mirror.com` 后重启后端 |
| `/docs` 白屏 | CDN 问题 | 项目已用 BootCDN；硬刷新或直接看 `/openapi.json` |
| `npm run gen:api` 失败 | 后端未开 | 先保证 `http://127.0.0.1:8000/openapi.json` 200 |
| `Could not import module "app.main"` | 启动路径不对 | 在 `backend` 下：`uv run uvicorn app.main:app ...` |
| 改了 `.env` 不生效 | Settings 启动缓存 | 重启 uvicorn（`--reload` 只看代码，不热加载 `.env`） |

## 开发约定

1. 密钥只放根目录 `.env`，提交用 `.env.example`。
2. 后端改动 OpenAPI 后执行 `npm run gen:api`。
3. 新增 ORM 模型继承 `app.db.base.Base`，用 Alembic 迁移。
4. 业务异常走 `AppException`，由全局处理器转 JSON。
5. Embedding 维度与迁移中的 `Vector(N)` 必须一致。
6. `content_tsv` 为数据库生成列，应用层插入 chunk 时不要手写该字段。

## 许可证

未指定。若对外开源，请补充 LICENSE。
