from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .agents import AGENTS
from .db import init_db
from .routes import runs as runs_routes
from .routes import stream as stream_routes
from .settings import get_settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Synapse API", version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(runs_routes.router, prefix="/api")
    app.include_router(stream_routes.router, prefix="/api")

    @app.get("/api/agents")
    def agents() -> list[dict]:
        return AGENTS

    @app.get("/healthz")
    def health() -> dict:
        return {"ok": True}

    return app


app = create_app()
