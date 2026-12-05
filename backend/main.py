"""兼容入口：转发到 app.main。"""

from app.main import app, create_app

__all__ = ["app", "create_app"]
