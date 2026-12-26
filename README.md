# 企业级RAG知识库

仓库名 `rag-knowledge-base`。面向企业内部文档的 RAG 知识库：JWT 登录 / 注册与 RBAC 权限标签 → Celery 异步入库 / 增量重建 → 向量/关键词混合检索 → Agentic 检索循环 → Rerank → 语义缓存 → 流式问答 → 答案校验 → 滑动窗口限流 → **离线评测 / Bad Case 归因** → **MCP 工具**。  
前端 React，后端 FastAPI + LangGraph，数据库 PostgreSQL 16（pgvector + zhparser），Redis Stack 承担缓存、限流和任务队列，可选 LangSmith 全链路 Trace。

## 界面一览

登录页。默认主题是暖粉，右上角色点可切换薄荷绿、湖蓝。没有账号可以去注册。

![登录页](docs/images/login.png)

注册页。新账号默认是普通用户，注册成功后直接进入系统。

![注册页](docs/images/register.png)

首页概览。左侧看服务是否就绪，右侧看后端、数据库和对象存储，下面是最近入库的文档。

![首页概览](docs/images/home.png)

文档管理。上传、筛选状态、查看版本和权限标签。

![文档管理](docs/images/documents.png)

文档切分结果。入库后可以按片段查看正文、字数和内容哈希。

![文档切分结果](docs/images/document-chunks.png)

知识问答。流式回答会带校验状态、引用来源和检索方式。

![知识问答](docs/images/chat.png)

评测详情。一次 smoke 评测会给出 RAGAS 四项指标、引用命中率和每条 case 的结果。

![评测详情](docs/images/evaluation-detail.png)

用户管理。管理员可以新建用户、分配角色。

![用户管理](docs/images/users.png)

## 问答链路

```mermaid
flowchart LR
    A[登录与权限标签] --> B[提问]
    B --> C[Query 路由]
    C --> D[混合检索]
    D --> E[Agent 补检索]
    E --> F[Rerank]
    F --> G[流式生成]
    G --> H[引用校验]
    H --> I[返回答案与出处]
```

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 前端 | React 19、TypeScript、Vite 8、Ant Design 6、TanStack Query、React Router、Zustand、Iconify |
| 后端 | FastAPI、Uvicorn、SQLAlchemy 2（asyncio）、Alembic、LangGraph、LangChain |
| 评测 | RAGAS（faithfulness / answer_relevancy / context_precision / context_recall） |
| 数据库 | PostgreSQL 16 + pgvector + zhparser（Docker Compose） |
| 缓存 / 队列 | Redis Stack 7.4（RediSearch）、Celery |
| 对象存储 | 腾讯云 COS |
| Embedding / Rerank | 阿里云 DashScope（`text-embedding-v3` / `qwen3-rerank`） |
| Chat | DeepSeek OpenAI 兼容接口（可改；同客户端也用于路由 / Agent / Verify / 评测） |
| 可观测性 | LangSmith（`@traceable` + SSE 下发 `trace_id` / `trace_url`） |
| 对外工具 | MCP Streamable HTTP（`/mcp`，JWT） |
| 包管理 | 后端 `uv`，前端 `npm` |
| API 客户端 | `@hey-api/openapi-ts`（从 `/openapi.json` 生成） |

## 能力概览

- **登录鉴权**：JWT Bearer；首启自动 seed 默认管理员与内置角色（`admin` / `user`）
- **用户注册**：公开注册，默认挂 `user` 角色，成功后直接发 token；用户名冲突返回 409
- **用户与角色（管理员）**：用户 CRUD、重置密码、分配角色；角色 CRUD、权限标签；内置角色不可删
- **文档权限标签**：上传时可设 `permission_tags`；空 / 不传视为公开；检索与列表按用户有效标签过滤（`admin` 持 `*` 通配）
- **文档管理**：上传（Markdown / PDF / DOCX / HTML）、Docling 解析切分、Embedding 入库、详情与分块浏览、预览/下载、删除/重试（上传/删除/改标签为管理员）
- **异步入库**：上传与失败重试写入 `ingestion_tasks`，由 Celery 解析、切分、向量化；文档详情展示最近一次任务进度
- **增量重建**：管理员上传同 MIME 的新版本；按 `chunk_hash` 复用未变片段的向量，成功后 `version + 1`。chunk hash 冲突时退回全量重建
- **知识问答**：SSE 流式回答、引用角标跳转、会话侧栏（按用户隔离：新建 / 切换 / 删除）
- **语义缓存**：问题向量与缓存问题的余弦相似度达到阈值，且权限范围完全一致时直接返回答案；前端显示「缓存命中」
- **滑动窗口限流**：登录用户的问答、上传、重新索引共用每分钟配额（Redis Sorted Set）
- **MCP**：`/mcp` 暴露问答、文档列表、入库状态、库规模统计，以及管理员 base64 上传
- **Query 路由**：original / rewrite / HyDE / multi_query（可关）
- **混合检索**：向量（pgvector）+ 中文全文（zhparser `chinese_zh`）→ RRF 融合；前端引用标签显示「向量 / 关键词 / 混合」
- **Agentic RAG**：检索不足时由 LLM planner 决定改写 / 换策略 / 拒答（可关）
- **Rerank**：DashScope `qwen3-rerank` 精排；失败时降级透传不阻断回答
- **答案校验**：生成后校验引用支撑；失败则替换为统一拒答文案
- **离线评测**：jsonl 评测集 → 后台异步跑完整 RAG → RAGAS 4 指标 + 引用命中 / 拒答正确率 → Bad Case 自动归因 + 人工覆盖（管理员）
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

### 评测主链路（简化）

```text
创建 run → BackgroundTasks
  → 逐条 ChatService.answer_for_evaluation（独立事务写 item + 进度）
  → 批量 RAGAS evaluate_batch（拒答 case 跳过）
  → 规则归因 Bad Case + 聚合指标 → status=completed
```

### 入库主链路（简化）

上传接口只落 COS 和任务行，解析在 worker 里跑。

```text
上传 / 重试 / 重新索引 → ingestion_tasks
  → Celery ingest_document 或 reindex_document
       ingest：解析 → 切分 → embedding → ready
       reindex：按 chunk_hash 增量；hash 冲突则全量重建 → version + 1
```

### MCP

`POST /mcp`，Streamable HTTP，JSON 响应，无状态。请求头带登录拿到的 `Authorization: Bearer <token>`。`ask_knowledge_base` 走同一套检索和图，不写会话。

## 仓库结构

```text
rag-knowledge-base/
├── .env.example                 # 根目录 .env 模板（后端从这里读）
├── docs/images/                 # README 界面截图
├── docker-compose.yml           # Postgres（pgvector + zhparser）与 Redis Stack
├── postgres.Dockerfile          # 可选：本地编译 zhparser
├── backend/
│   ├── alembic/versions/        # 文档 / 会话 / 混合检索 / 评测 / 入库任务迁移
│   ├── vendor/scikit-network-stub/  # Python 3.14 下 ragas 依赖 stub
│   ├── app/
│   │   ├── api/routes/          # auth / users / roles / documents / chat / evaluations
│   │   ├── evaluation/          # dataset 加载、RAGAS runner、scoring
│   │   │   └── datasets/        # *.jsonl 评测集（smoke / seed）
│   │   ├── ingestion/           # 解析、切分、embedding、Celery 任务
│   │   ├── mcp_server/          # MCP 鉴权、五个工具
│   │   ├── retrieval/           # vector / keyword / hybrid（可按 permission_tags 过滤）
│   │   ├── llm/                 # chat、rewriter、planner、reranker、verifier
│   │   ├── workflows/           # LangGraph 节点与图
│   │   ├── services/            # auth / user / role / permission / document / chat / evaluation / semantic cache
│   │   ├── core/                # config、security(JWT)、observability、redis、rate limiter、logging
│   │   ├── db/                  # models、repositories、session、seed
│   │   └── storage/             # COS
│   └── pyproject.toml
└── frontend/
    ├── src/
    │   ├── layouts/             # BasicLayout：顶栏导航、主题色点
    │   ├── pages/               # Login / Home / Documents / Chat / Users / Roles / Evaluation*
    │   ├── components/          # RequireAuth、RequireAdmin、ThemeDots、AppIcon、
    │   │                        # PermissionTagsField、CitationList、AgentSteps、QueryRoute、TraceIdPanel…
    │   ├── api/                 # auth、users、roles、SSE chatStream、evaluation、queryKeys
    │   ├── stores/              # authStore（token + user）、themeStore
    │   ├── theme/               # 暖粉 / 薄荷绿 / 湖蓝
    │   ├── styles/              # app.css
    │   └── client/              # openapi-ts 生成代码
    └── vite.config.ts           # /api → :8000
```

## 环境要求

- Windows / macOS / Linux
- Python **≥ 3.14**（见 `backend/pyproject.toml`）
- Node.js 20+ 与 npm
- [uv](https://docs.astral.sh/uv/)
- Docker Desktop（PostgreSQL、Redis）

> **说明（Windows + Python 3.14）**：`ragas` 依赖的 `scikit-network` 暂无 cp314 Windows wheel。项目用 `vendor/scikit-network-stub` 顶替；当前只用经典 4 指标，不依赖真实图算法包。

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
| `EMBEDDING_API_KEY` | DashScope API Key（embedding；也可给 rerank / 评测复用） |
| `CHAT_API_KEY` | Chat 模型 Key（默认 DeepSeek；评测 RAGAS 也走它） |
| `RERANK_API_KEY` | 可选；留空则 `EMBEDDING_API_KEY` → `CHAT_API_KEY` |
| `CORS_ORIGINS` | 默认 `http://localhost:5173` |
| `JWT_SECRET` | JWT 签名密钥（生产务必改成足够长的随机串） |
| `DEFAULT_ADMIN_*` | 首启 seed 管理员；默认用户名/密码均为 `admin` |

可选：开启 LangSmith（见下方「LangSmith」）。`.env` 已 gitignore，勿提交密钥。

### 2. 启动 PostgreSQL 与 Redis

```bash
docker compose up -d
docker compose ps
docker compose exec postgres pg_isready -U rag -d rag_kb
docker compose exec redis redis-cli ping
```

Postgres 默认镜像：`leikooo/postgres-pgvector-zhparser:pg16`（预装 **pgvector + zhparser**，免本地编译）。库时区为 `Asia/Shanghai`，`created_at` 按东八区显示。  

Redis 使用 `redis/redis-stack-server:7.4.0-v0`（带 RediSearch，语义缓存走 KNN，不用在应用里扫全量 key）。同一个实例分三个库：应用缓存与限流 `db 0`，Celery broker `db 1`，结果 `db 2`。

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

迁移会启用 `vector` / `zhparser`，创建 `chinese_zh` 文本搜索配置、`content_tsv` 生成列与 GIN 索引，以及文档、分块、会话、引用、**用户 / 角色**、**评测 run / item**、**入库任务** 相关表，并为文档增加 `version`。

### 4. 启动后端

```bash
cd backend
uv run uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

- 文档：http://127.0.0.1:8000/docs （Swagger 走 BootCDN）
- OpenAPI：http://127.0.0.1:8000/openapi.json
- 健康：http://127.0.0.1:8000/api/health

首次启动且库内无用户时，会 seed：

| 角色 | 权限标签 | 说明 |
| --- | --- | --- |
| `admin` | `*` | 通配；管理端与全部文档可见 |
| `user` | `public` | 普通用户默认角色 |

默认管理员账号（可用 `DEFAULT_ADMIN_*` 覆盖）：**`admin` / `admin`**。

启动日志里可确认 LangSmith 状态：

- `LangSmith tracing enabled: project=...` → 已开
- `LangSmith tracing disabled (...)` → 未开（前端不会出现 Trace 条）
- `seeding default admin user and built-in roles` → 正在写入默认账号
- `StreamableHTTP session manager started` → MCP 会话管理器已挂上

### 5. 启动 Celery Worker

上传、失败重试和重新索引都把解析丢给 worker。只开 uvicorn 时，文档会停在处理中。

```bash
cd backend
uv run celery -A app.celery_app worker -l info --pool=threads --concurrency=4
```

Windows 要用 `--pool=threads`。默认 prefork 在 Windows 上起不来。任务名是 `ingest_document` 和 `reindex_document`。

### 6. 启动前端

```bash
cd frontend
npm install
# 后端需已启动
npm run gen:api
npm run dev
```

打开 http://localhost:5173/ → 未登录会跳到 `/login`。没有账号可走 `/register`。页面标题和顶栏品牌都是「企业级RAG知识库」。登录后的页面见上方「界面一览」。

顶栏导航用四字名称：首页概览、文档管理、知识问答；管理员另外看到评测分析、用户管理、角色管理。右上角色点可切换暖粉、薄荷绿、湖蓝，选择记在 `localStorage` 的 `rag-kb.theme`，默认暖粉。登录页也能换色。

| 路径 | 说明 |
| --- | --- |
| `/login` | 登录 |
| `/register` | 注册。默认普通用户，成功后直接登录 |
| `/` | 首页概览：链路状态、最近入库。列表铺满剩余高度，行内菜单可查看、下载；管理员可删除，失败文档可重新解析 |
| `/documents` | 文档管理（管理员可上传 / 删改标签；上传按钮在工具栏右侧） |
| `/documents/:id` | 文档详情 / 分块 / 预览 / 上传新版本 |
| `/chat` | 知识问答（会话按用户隔离） |
| `/users` | 用户管理（**仅管理员**） |
| `/roles` | 角色管理（**仅管理员**） |
| `/evaluation` | 评测分析（**仅管理员**；新建评测在右侧） |
| `/evaluation/runs/:id` | 评测详情 |

建议先用 `admin` 登录，在「角色管理」建业务角色（如 `hr`，标签 `hr`），在「用户管理」新建普通用户并赋 `user` / 业务角色，再用该账号验证文档可见范围。

## 评测与 Bad Case

### 内置评测集

放在 `backend/app/evaluation/datasets/*.jsonl`，文件名（不含后缀）即下拉选项：

| 文件 | 规模 | 用途 |
| --- | --- | --- |
| `smoke.jsonl` | 5 条 | 冒烟：快速验证全链路 |
| `seed.jsonl` | 50 条 | 种子集：事实 / 抽象 / 多文档对比 / 专有名词 / 拒答 |

每行一个 JSON 对象，字段：

```json
{
  "id": "smoke_001",
  "question": "...",
  "expected_answer": "...",
  "expected_document_names": ["差旅管理制度.md"],
  "expected_keywords": ["500", "一线城市"],
  "should_refuse": false,
  "tags": ["差旅", "事实问答"]
}
```

- `expected_document_names` / `expected_keywords`：用于**引用命中率**判定  
- `should_refuse=true`：期望拒答；不计入引用命中分母，也不喂给 RAGAS  

新增评测集：在该目录再放一个 `xxx.jsonl`，刷新页面即可选。**当前无自动出题**，需手写 jsonl。

### 跑一次评测

1. 先保证知识库文档已入库（`ready`）  
2. 打开 http://localhost:5173/evaluation →「新建评测」  
3. 名称随意，评测集选 `smoke` 或 `seed` →「开始评测」  
4. 列表会轮询进度；case 跑完后还要算 RAGAS（通常再一两分钟），指标卡才会填满  
5. 进入详情页可筛选 Bad Case、点开 case 抽屉人工改归因 / 备注  

评测走 `answer_for_evaluation`：**不写会话消息**，避免污染线上聊天历史。

### 指标说明

| 指标 | 含义 |
| --- | --- |
| Faithfulness | 答案被检索片段支撑的程度（RAGAS） |
| Answer Relevancy | 回答与问题相关性（RAGAS） |
| Context Precision | 召回上下文相对参考答案的精度（RAGAS） |
| Context Recall | 参考答案关键信息被召回的覆盖度（RAGAS） |
| 引用命中率 | actual citations 命中期望文档名 / 关键词；拒答 case 不计 |
| 拒答正确率 | `actual_refused == should_refuse` 的比例 |
| 平均耗时 / 首 token 延迟 | 端到端与首 token；拒答 case 不计入首 token 均值 |

Bad Case 先由规则自动归因（召回 / rerank / 生成 / 拒答误判等），前端可 PATCH 覆盖。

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
| JWT | `JWT_SECRET` / `JWT_ALGORITHM` / `JWT_EXPIRE_MINUTES` | 必配密钥 / `HS256` / `1440` |
| 默认管理员 | `DEFAULT_ADMIN_USERNAME` / `PASSWORD` / `DISPLAY_NAME` | `admin` / `admin` / `管理员`（仅库空时 seed） |
| Redis | `REDIS_URL` | `redis://localhost:6379/0`（语义缓存与限流） |
| Celery | `CELERY_BROKER_URL` / `CELERY_RESULT_BACKEND` | `redis://localhost:6379/1` / `.../2` |
| 语义缓存 | `SEMANTIC_CACHE_ENABLED` / `TTL_SECONDS` / `MIN_SIMILARITY` | `True` / `3600` / `0.92`（关则问答主链路不查也不写） |
| 限流 | `RATE_LIMIT_ENABLED` / `RATE_LIMIT_PER_MINUTE` | `True` / `60`（问答、上传、重新索引共用；列表和详情不计入） |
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
uv run celery -A app.celery_app worker -l info --pool=threads --concurrency=4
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
docker compose logs -f redis
docker compose down
```

## API 一览

除健康检查、登录、注册外，业务接口均需 `Authorization: Bearer <token>`（文件预览也可 `?token=`，供 iframe 使用）。

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/health` | 后端存活 |
| `GET` | `/api/health/db` | 数据库 `SELECT 1` |
| `GET` | `/api/health/cos` | COS `head_bucket` |
| `POST` | `/api/auth/login` | 登录，返回 token + 用户 + 有效权限标签 |
| `POST` | `/api/auth/register` | 公开注册，默认 `user` 角色，成功后直接返回登录态 |
| `GET` | `/api/auth/me` | 当前用户与合并后的 `permission_tags` / `is_admin` |
| `GET/POST` | `/api/users` | 用户列表 / 创建（**管理员**） |
| `PATCH/DELETE` | `/api/users/{id}` | 更新（含重置密码）/ 删除（**管理员**；不可删自己） |
| `PUT` | `/api/users/{id}/roles` | 覆盖分配角色（**管理员**） |
| `GET/POST` | `/api/roles` | 角色列表 / 创建（**管理员**） |
| `PATCH/DELETE` | `/api/roles/{id}` | 更新描述与标签 / 删除（**管理员**；`admin`/`user` 不可删） |
| `GET/POST` | `/api/documents` | 文档列表（按标签过滤）/ 上传（**管理员**，上传计入限流；表单字段 `permission_tags` 为 JSON 数组字符串） |
| `GET/DELETE` | `/api/documents/{id}` | 文档详情 / 删除（删除为**管理员**） |
| `PATCH` | `/api/documents/{id}/permission-tags` | 更新文档权限标签（**管理员**） |
| `POST` | `/api/documents/{id}/retry` | 失败重试入库（重新投递 Celery） |
| `POST` | `/api/documents/{id}/reindex` | 上传同 MIME 新版本并增量重建（**管理员**，计入限流） |
| `GET` | `/api/documents/{id}/file` | 预览 / 下载原文件 |
| `GET` | `/api/documents/{id}/chunks` | 分块列表 |
| `GET` | `/api/documents/{id}/chunks/{chunk_id}` | 单个分块 |
| `GET/POST` | `/api/conversations` | 当前用户的会话列表 / 创建 |
| `GET/DELETE` | `/api/conversations/{id}` | 会话详情（含消息）/ 删除（归属校验） |
| `POST` | `/api/conversations/{id}/chat` | **SSE** 流式问答（计入限流；命中语义缓存时 `cache_hit=true`） |
| `GET` | `/api/evaluations/datasets` | 可用评测集（jsonl 名 + 条数；**管理员**） |
| `GET/POST` | `/api/evaluations/runs` | 评测 run 列表 / 创建（**管理员**；后台异步执行） |
| `GET/DELETE` | `/api/evaluations/runs/{run_id}` | run 详情 / 删除（**管理员**） |
| `GET` | `/api/evaluations/runs/{run_id}/items` | case 分页（可筛 Bad Case / 归因；**管理员**） |
| `GET` | `/api/evaluations/items/{item_id}` | 单条 case 详情（**管理员**） |
| `PATCH` | `/api/evaluations/items/{item_id}` | 人工覆盖 Bad Case 归因 / 备注（**管理员**） |

### SSE 事件（chat）

大致顺序：

未命中缓存：`message_start`（含 `trace_id` / `trace_url`，`cache_hit=false`）→ `query_route` → `agent_steps` → `citations` → `token`… → `verify_result`（可选）→ `message_end`。  
命中缓存：`message_start`（`cache_hit=true`）→ `citations` → 一次 `token`（整段答案）→ `message_end`，跳过路由、Agent 和校验。  
出错时发送 `error`。超过限流时 HTTP **429**，body 为 `{ "code": "rate_limited", "message": "..." }`，不会进入事件流。

前端用 `@microsoft/fetch-event-source` 消费（见 `frontend/src/api/chatStream.ts`）。

统一业务错误：

```json
{ "code": "internal_error", "message": "服务内部错误" }
```

401 时前端清空本地 token 并跳转 `/login`。

### 权限标签约定

- 用户有效标签 = 其所有角色 `permission_tags` 的并集  
- 文档 `permission_tags` 为空 → **公开**（任意登录用户可见）  
- 角色含 `*` → 管理员通配，列表 / 检索不做标签过滤  
- 普通用户只能看到「公开」或与自身标签有交集的文档；问答检索同样按标签收窄  

## MCP

服务挂在 `http://localhost:8000/mcp`。初始化与 `tools/list` 不校验登录；调用工具时读取 `Authorization: Bearer <token>`，缺 token 返回「请先登录」。上传只允许管理员。

| 工具 | 说明 |
| --- | --- |
| `ask_knowledge_base` | 按调用者权限问答，不写会话；校验失败时 `refused=true` |
| `list_documents` | 当前用户可见文档 |
| `get_document_status` | 文档状态与最近一次 ingest / reindex 进度 |
| `get_knowledge_base_stats` | 可见文档数、chunk 数、最近入库时间 |
| `upload_document` | 管理员，文件内容为 base64；解析仍走 Celery |

Cursor / Grok Build 可写成：

```json
{
  "mcpServers": {
    "rag-kb": {
      "url": "http://localhost:8000/mcp",
      "headers": {
        "Authorization": "Bearer <登录接口返回的 token>"
      }
    }
  }
}
```

MCP 直接调服务，不走 HTTP 限流。默认请求体大约 4MB，大文件仍用页面上传。当前 SDK 为 mcp 2.x，`FastMCP` 已改名为 `MCPServer`。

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
| 评测下拉没有集 / `评测集不存在` | `datasets/` 缺 jsonl 或文件名不对 | 确认 `backend/app/evaluation/datasets/*.jsonl` 存在；名称不带后缀 |
| 评测进度 5/5 但指标全是 `-` | 还在算 RAGAS / 聚合 | 等一两分钟；详情页会提示「指标计算中」并自动刷新 |
| `uv add ragas` 编译 `scikit-network` 失败 | Python 3.14 无官方 Windows wheel | 用仓库已配的 path stub：`uv sync` 即可，勿强行源码编译 |
| `KeyError: 'embedding'` 启动 / 迁移时报错 | ORM 上 Index 挂在空模型 / stub 类 | `DocumentChunk.__table_args__` 必须与完整列定义在同一类上 |
| 登录页一直转 / 管理菜单闪一下又没了 | `/api/auth/me` 失败或 token 过期 | 重新登录；确认 `JWT_SECRET` 未中途更换 |
| `/api/roles` 或用户页 500 | 服务层缺 import / 热重载脏状态 | 看 uvicorn traceback；必要时硬重启 `uvicorn` |
| 普通用户看不到刚上传的文档 | 文档标签与用户角色标签无交集 | 文档留空（公开）或给角色加上对应 `permission_tags` |
| 切账号后聊天还是别人的会话 | 本地 `conversation_id` 未按用户隔离 | 前端 key 为 `rag.chat.conversation_id.<userId>`；清 localStorage 或重新登录 |
| 上传返回 403 | 非管理员调了上传接口 | 用 admin 账号，或给该用户挂 `admin` 角色 |
| 文档一直停在解析 / 索引 | Celery worker 没启动，或 Redis 不可用 | `docker compose ps` 确认 redis；在 `backend` 下按上文命令启动 worker |
| 问答或上传返回 429 | 滑动窗口已满 | 等窗口滑出，或调大 `RATE_LIMIT_PER_MINUTE` 后重启后端。列表轮询不计入 |
| 相似问题没有「缓存命中」 | 缓存关、相似度不够、权限范围不同，或 Redis 无 RediSearch | 确认 `SEMANTIC_CACHE_ENABLED` 与 Redis Stack；改阈值后重启后端 |
| MCP 工具返回「请先登录」 | 请求没带 Bearer token，或 token 过期 | 先 `POST /api/auth/login`，把 token 填进 MCP 配置。默认 24 小时过期 |
| `/mcp` 连不上 | 后端没起来，或会话管理器没进 lifespan | 看启动日志是否有 `StreamableHTTP session manager started` |
| 删不掉 `admin` / `user` 角色 | 内置角色保护 | 预期行为；可改描述与标签，不可删 |

## 开发约定

1. 密钥只放根目录 `.env`，提交用 `.env.example`；生产务必改掉 `JWT_SECRET` 与默认管理员密码。
2. 后端改动 OpenAPI 后执行 `npm run gen:api`。
3. 新增 ORM 模型继承 `app.db.base.Base`，用 Alembic 迁移；**autogenerate 后务必检查**，避免误删 HNSW / GIN 等手写索引。
4. 业务异常走 `AppException`，由全局处理器转 JSON。
5. Embedding 维度与迁移中的 `Vector(N)` 必须一致。
6. `content_tsv` 为数据库生成列，应用层插入 chunk 时不要手写该字段。
7. 评测集只认 `datasets/*.jsonl`；改文件后无需重启后端（下次 `list/load` 会读盘），前端刷新即可。
8. 评测执行用 `BackgroundTasks` + 独立 `AsyncSessionLocal`；单条 case 失败写 `error_message`，不拖垮整个 run。
9. 管理员接口依赖 `CurrentAdmin`（角色名 `admin` 或标签含 `*`）；不要在前端单独「藏按钮」当安全边界。
10. 文档上传 `permission_tags` 必须是 **JSON 数组字符串**（如 `'["hr","public"]'`）；空 / 不传 = 公开。
11. 入库与重建只在 Celery worker 中执行；改 pipeline 后要重启 worker，`--reload` 管不到它。
12. 语义缓存的权限范围按标签集合的哈希比对，子集不算命中。查缓存失败按未命中继续走主链路。

## 许可证

未指定。若对外开源，请补充 LICENSE。
