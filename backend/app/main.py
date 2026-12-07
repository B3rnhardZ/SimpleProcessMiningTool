"""Einstiegspunkt der FastAPI-Anwendung."""

import asyncio
import contextlib
from collections.abc import AsyncIterator

from fastapi import FastAPI, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import examples, graph, health, imports, sessions, variants
from app.config import Settings, get_settings
from app.services.csv_import import CsvImportError
from app.services.filters import FilterError
from app.session_store import SessionStore


async def _user_error_handler(_: Request, exc: Exception) -> JSONResponse:
    """Import- und Filterfehler enthalten bereits eine verständliche deutsche Nachricht."""
    return JSONResponse(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, content={"detail": str(exc)})


VALUE_ERROR_PREFIX = "Value error, "


async def _validation_error_handler(_: Request, exc: Exception) -> JSONResponse:
    """Eigene Prüfregeln (z. B. in Filtern) liefern deutsche Texte; diese werden direkt angezeigt."""
    assert isinstance(exc, RequestValidationError)
    messages = [
        e["msg"].removeprefix(VALUE_ERROR_PREFIX)
        for e in exc.errors()
        if e.get("type") == "value_error"
    ]
    detail = " ".join(dict.fromkeys(messages)) or "Die Anfrage enthält ungültige Angaben."
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={"detail": detail, "errors": jsonable_encoder(exc.errors())},
    )


async def _cleanup_loop(store: SessionStore, interval: float) -> None:
    while True:
        await asyncio.sleep(interval)
        store.cleanup()


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()

    @contextlib.asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        task = asyncio.create_task(
            _cleanup_loop(app.state.session_store, settings.session_cleanup_interval_seconds)
        )
        try:
            yield
        finally:
            task.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await task

    app = FastAPI(
        title="SimpleProcessMiningTool API",
        version="0.1.0",
        lifespan=lifespan,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
    )
    app.state.settings = settings
    app.state.session_store = SessionStore(ttl_seconds=settings.session_ttl_minutes * 60)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.add_exception_handler(CsvImportError, _user_error_handler)
    app.add_exception_handler(FilterError, _user_error_handler)
    app.add_exception_handler(RequestValidationError, _validation_error_handler)

    app.include_router(health.router, prefix="/api")
    app.include_router(examples.router, prefix="/api")
    app.include_router(imports.router, prefix="/api")
    app.include_router(graph.router, prefix="/api")
    app.include_router(variants.router, prefix="/api")
    app.include_router(sessions.router, prefix="/api")
    return app


app = create_app()
