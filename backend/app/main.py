"""The FastAPI app."""

import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from . import config, db, errors
from .routes import activities, contacts, dashboard, deals, meta, organizations
from .security import SecurityMiddleware

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
logging.getLogger("alembic").setLevel(logging.WARNING)


def create_app(database_url: str | None = None, add_sample_data: bool = True) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncGenerator[None]:
        engine = db.make_engine(database_url or config.database_url())
        db.upgrade(engine)
        if add_sample_data:
            from . import sample_data

            sample_data.add_on_first_start(engine)
        app.state.engine = engine
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
    errors.install(app)
    app.add_middleware(SecurityMiddleware)

    api = APIRouter(prefix="/api")
    for module in (meta, organizations, contacts, deals, activities, dashboard):
        api.include_router(module.router)
    app.include_router(api)
    return app


app = create_app()
