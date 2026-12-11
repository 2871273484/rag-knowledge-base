"""FastAPI 应用入口。"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.docs import get_swagger_ui_html
from starlette.routing import Route
from starlette.types import Receive, Scope, Send

from app.api.error_handlers import register_error_handlers
from app.api.routes import auth, chat, documents, evaluations, health, roles, users
from app.core.config import settings
from app.core.logging import configure_logging, get_logger
from app.core.observability import configure_observability
from app.db.seed import seed_default_admin
from app.mcp_server import knowledge_mcp


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """应用生命周期钩子：启动时做种子初始化，启动期间维护 MCP session manager。

    `mcp.session_manager.run()` 是 FastMCP streamable HTTP 必须的后台任务组，
    没有它工具调用会因 ASGI scope 缺失抛 RuntimeError；与 lifespan 绑定保证
    应用退出时干净收尾。
    """
    logger = get_logger(__name__)
    if not settings.jwt_secret:
        # 教学场景刻意不阻断启动，但提示学员补配
        logger.error("JWT_SECRET 未配置，登录功能将不可用。请在 .env 中设置 JWT_SECRET")
    try:
        await seed_default_admin()
    except Exception:
        logger.exception("种子初始化失败；后续可重新启动重试")
    async with knowledge_mcp.session_manager.run():
        yield


def create_app() -> FastAPI:
    configure_logging()
    configure_observability()
    logger = get_logger(__name__)

    # 关闭默认 /docs：jsDelivr CDN 在国内常打不开，导致白屏
    app = FastAPI(title=settings.app_name, docs_url=None, redoc_url=None, lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/docs", include_in_schema=False)
    async def custom_swagger_ui_html():
        return get_swagger_ui_html(
            openapi_url=app.openapi_url,
            title=f"{app.title} - Swagger UI",
            swagger_js_url="https://cdn.bootcdn.net/ajax/libs/swagger-ui/5.17.14/swagger-ui-bundle.min.js",
            swagger_css_url="https://cdn.bootcdn.net/ajax/libs/swagger-ui/5.17.14/swagger-ui.min.css",
        )

    register_error_handlers(app)
    app.include_router(health.router, prefix="/api")
    app.include_router(documents.router, prefix="/api")
    app.include_router(chat.router, prefix="/api")
    app.include_router(evaluations.router, prefix="/api")
    app.include_router(auth.router, prefix="/api")
    app.include_router(users.router, prefix="/api")
    app.include_router(roles.router, prefix="/api")

    # MCP Server 同进程挂载到 /mcp。外部 Agent 用 Streamable HTTP transport 调用，
    # 鉴权复用 Authorization: Bearer JWT。
    mcp_app = knowledge_mcp.streamable_http_app(
        stateless_http=True,
        json_response=True,
        streamable_http_path="/",
    )
    app.mount("/mcp", mcp_app, name="mcp")
    # Mount 只吃 /mcp/，FastAPI 会把 /mcp 307 过去。教程和 Cursor 写的是
    # http://localhost:8000/mcp，这里补一条不带尾斜杠的入口。
    app.router.routes.insert(0, Route("/mcp", endpoint=_MCPExactPath(mcp_app)))

    logger.info("app initialized: %s", settings.app_name)
    return app


class _MCPExactPath:
    """把 /mcp 改写成子应用的 /，与 /mcp/ 走同一个 Streamable HTTP app。"""

    def __init__(self, asgi_app) -> None:
        self.asgi_app = asgi_app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        rewritten = dict(scope)
        rewritten["path"] = "/"
        rewritten["raw_path"] = b"/"
        rewritten["root_path"] = scope.get("root_path", "") + "/mcp"
        await self.asgi_app(rewritten, receive, send)


app = create_app()
