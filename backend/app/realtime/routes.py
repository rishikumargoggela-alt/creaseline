import asyncio
import json
from typing import AsyncGenerator

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from fastapi.responses import StreamingResponse

from app.realtime.broadcaster import broadcaster

router = APIRouter(tags=["realtime"])


async def _sse_generator(queue: asyncio.Queue[str]) -> AsyncGenerator[str, None]:
    yield f"event: connected\ndata: {json.dumps({'status': 'connected'})}\n\n"
    try:
        while True:
            try:
                msg = await asyncio.wait_for(queue.get(), timeout=25.0)
                yield f"event: match_update\ndata: {msg}\n\n"
            except asyncio.TimeoutError:
                yield ": keepalive\n\n"
    finally:
        broadcaster.unsubscribe(queue)


@router.get("/api/stream")
async def stream_updates():
    queue = broadcaster.subscribe()
    return StreamingResponse(
        _sse_generator(queue),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@router.websocket("/ws/matches")
async def websocket_matches(websocket: WebSocket):
    await websocket.accept()
    queue = broadcaster.subscribe()
    try:
        await websocket.send_json({"event": "connected", "data": {"status": "connected"}})
        while True:
            msg = await queue.get()
            await websocket.send_text(msg)
    except WebSocketDisconnect:
        pass
    finally:
        broadcaster.unsubscribe(queue)
