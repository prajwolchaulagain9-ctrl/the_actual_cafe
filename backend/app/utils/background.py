"""Background task utilities for non-blocking operations."""
import asyncio
import logging
from typing import Awaitable, Callable

logger = logging.getLogger(__name__)


def fire_and_forget(coro: Awaitable) -> None:
    """Run an async coroutine in the background without blocking."""
    task = asyncio.create_task(coro)
    task.add_done_callback(_log_task_exception)


def _log_task_exception(task: asyncio.Task) -> None:
    """Log exceptions from background tasks."""
    try:
        task.result()
    except Exception as e:
        logger.error("Background task failed: %s", e, exc_info=True)
