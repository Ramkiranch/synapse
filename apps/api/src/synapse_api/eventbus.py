import asyncio
from collections import defaultdict
from typing import Any

_QUEUES: dict[str, list[asyncio.Queue]] = defaultdict(list)


def subscribe(channel: str) -> asyncio.Queue:
    q: asyncio.Queue = asyncio.Queue()
    _QUEUES[channel].append(q)
    return q


def unsubscribe(channel: str, q: asyncio.Queue) -> None:
    if channel in _QUEUES and q in _QUEUES[channel]:
        _QUEUES[channel].remove(q)
        if not _QUEUES[channel]:
            del _QUEUES[channel]


async def publish(channel: str, event: str, data: Any) -> None:
    payload = {"event": event, "data": data}
    for q in list(_QUEUES.get(channel, [])):
        await q.put(payload)


async def close(channel: str) -> None:
    await publish(channel, "stream.close", {})
