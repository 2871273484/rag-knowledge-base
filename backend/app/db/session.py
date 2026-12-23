"""异步数据库 engine / session 工厂。"""

from collections.abc import AsyncIterator

from sqlalchemy.ext.asyncio import (
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

from app.core.config import settings

# 1. 创建异步引擎
engine: AsyncEngine = create_async_engine(
    settings.database_url,
    echo=False,
    pool_pre_ping=True,
)

# 2. 创建异步会话工厂
AsyncSessionLocal: async_sessionmaker[AsyncSession] = async_sessionmaker(
    bind=engine,
    expire_on_commit=False,
    autoflush=False,
)

# Celery 每个 task 用 asyncio.run() 新建 event loop。QueuePool 里的
# asyncpg 连接绑在旧 loop 上，Postgres 重启或第二次任务会直接炸掉，
# 文档就会永远停在 uploading。Worker 走 NullPool，每次现开现关。
worker_engine: AsyncEngine = create_async_engine(
    settings.database_url,
    echo=False,
    poolclass=NullPool,
)

WorkerSessionLocal: async_sessionmaker[AsyncSession] = async_sessionmaker(
    bind=worker_engine,
    expire_on_commit=False,
    autoflush=False,
)

# 3. FastAPI 依赖：提供请求级 AsyncSession
async def get_session() -> AsyncIterator[AsyncSession]:
    async with AsyncSessionLocal() as session:
        yield session