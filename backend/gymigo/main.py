import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse

from .api import router as api_router
from .database import connect, initialize
from .push import send_due
from .security import protect, verify_deployment
from .workouts import router as workouts_router

logger = logging.getLogger(__name__)


async def notifier(app):
    while True:
        try:
            await asyncio.to_thread(send_due, app.state.db)
        except Exception as error:
            logger.warning("Błąd harmonogramu powiadomień (%s)", type(error).__name__)
        await asyncio.sleep(45)


@asynccontextmanager
async def lifespan(app):
    verify_deployment()
    client, db = await asyncio.to_thread(connect)
    app.state.db = db
    try:
        await asyncio.to_thread(initialize, db)
        worker = asyncio.create_task(notifier(app))
        try:
            yield
        finally:
            worker.cancel()
            with suppress(asyncio.CancelledError):
                await worker
    finally:
        client.close()


app = FastAPI(title="Gymigo", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(api_router, prefix="/api", dependencies=[Depends(protect)])
app.include_router(workouts_router, prefix="/api", dependencies=[Depends(protect)])


@app.get("/health")
@app.get("/api/health")
def health(request: Request):
    request.app.state.db.command("ping")
    return {"status": "ok"}


@app.get("/{path:path}", dependencies=[Depends(protect)], include_in_schema=False)
def frontend(path: str):
    if path == "api" or path.startswith("api/"):
        raise HTTPException(404, "Nieznany zasób API")
    root = Path(os.getenv("GYMIGO_STATIC_DIR", Path(__file__).parents[2] / "frontend" / "dist")).resolve()
    target = (root / path).resolve()
    if not target.is_relative_to(root):
        raise HTTPException(404)
    if target.is_file():
        return FileResponse(target, headers={"Cache-Control": "no-cache"} if target.name == "sw.js" else None)
    if "." not in Path(path).name and (root / "index.html").is_file():
        return FileResponse(root / "index.html", headers={"Cache-Control": "no-cache"})
    raise HTTPException(404, "Nie znaleziono strony")
