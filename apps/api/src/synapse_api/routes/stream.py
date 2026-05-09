import asyncio
import json

from fastapi import APIRouter, Request
from sse_starlette.sse import EventSourceResponse

from .. import eventbus

router = APIRouter()

_HEARTBEAT_SECONDS = 15


@router.get("/runs/{run_id}/stream")
async def stream_run(run_id: str, request: Request) -> EventSourceResponse:
    """SSE feed of agent.start / agent.status / agent.done / summary.append / run.done."""

    queue = eventbus.subscribe(run_id)

    async def gen():
        try:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=_HEARTBEAT_SECONDS)
                except asyncio.TimeoutError:
                    yield {"event": "ping", "data": "{}"}
                    continue
                if payload["event"] == "stream.close":
                    break
                yield {
                    "event": payload["event"],
                    "data": json.dumps(payload["data"]),
                }
        finally:
            eventbus.unsubscribe(run_id, queue)

    return EventSourceResponse(gen())
