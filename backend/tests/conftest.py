"""
Shared fixtures for controller tests.

Tests run against the live server on localhost:8000. The session bootstraps demo
data with ``seed.py`` so credentials and sample entities stay deterministic even
when the backing database has drifted.
"""

from __future__ import annotations

import asyncio
import os
from pathlib import Path
import subprocess
import sys
import time

import pytest
import requests

BACKEND_ROOT = Path(__file__).resolve().parents[1]
TEST_PORT = int(os.environ.get("TEST_BACKEND_PORT", "8010"))
SERVER_ROOT = f"http://127.0.0.1:{TEST_PORT}"
BASE = f"{SERVER_ROOT}/api/v1"

PLATFORM_ADMIN = {"email": "admin@swadlink.com", "password": "demo1234"}
CAFE_OWNER = {"email": "owner@swadlink.com", "password": "demo1234"}
WAITER = {"email": "waiter@swadlink.com", "password": "demo1234"}
KITCHEN = {"email": "kitchen@swadlink.com", "password": "demo1234"}
CUSTOMER = {"email": "customer.riya@swadlink.com", "password": "demo1234"}

_server_proc: subprocess.Popen | None = None
_seed_ran = False


def _reset_test_rate_limits() -> None:
    async def _clear() -> None:
        import redis.asyncio as redis
        from app.core.config import get_settings

        client = redis.from_url(
            get_settings().redis_url,
            decode_responses=True,
            socket_connect_timeout=1,
            socket_timeout=1,
            health_check_interval=30,
        )
        try:
            async for key in client.scan_iter(match="LIMITS:LIMITER/127.0.0.1*"):
                await client.delete(key)
        finally:
            await client.aclose()

    asyncio.run(_clear())


def _server_is_up() -> bool:
    try:
        requests.get(SERVER_ROOT + "/", timeout=2)
        return True
    except Exception:
        return False


def _seed_demo_data() -> None:
    global _seed_ran
    if _seed_ran:
        return
    env = os.environ.copy()
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    migrate = subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=str(BACKEND_ROOT),
        env=env,
        capture_output=True,
        text=True,
        timeout=180,
    )
    if migrate.returncode != 0:
        message = (migrate.stderr or migrate.stdout or "alembic upgrade failed").strip()
        pytest.exit(f"Could not migrate backend schema for tests: {message}", returncode=1)
    result = subprocess.run(
        [sys.executable, "seed.py"],
        cwd=str(BACKEND_ROOT),
        env=env,
        capture_output=True,
        text=True,
        timeout=180,
    )
    if result.returncode != 0:
        message = (result.stderr or result.stdout or "seed.py failed").strip()
        pytest.exit(f"Could not seed demo backend data: {message}", returncode=1)
    _seed_ran = True


@pytest.fixture(scope="session", autouse=True)
def live_server():
    """Start an isolated uvicorn instance for tests; seed demo data; tear it down after."""
    global _server_proc
    env = os.environ.copy()
    env["PYTHONDONTWRITEBYTECODE"] = "1"

    venv_python = sys.executable
    _server_proc = subprocess.Popen(
        [venv_python, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(TEST_PORT)],
        cwd=str(BACKEND_ROOT),
        env=env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(50):
        if _server_is_up():
            break
        time.sleep(0.5)
    else:
        _server_proc.terminate()
        pytest.exit(f"Could not start the backend server on :{TEST_PORT}", returncode=1)

    _reset_test_rate_limits()
    _seed_demo_data()
    _reset_test_rate_limits()
    yield

    if _server_proc is not None:
        _server_proc.terminate()
        _server_proc.wait(timeout=5)


def _login(credentials: dict) -> requests.Session:
    """Return a requests.Session with auth cookies set."""
    session = requests.Session()
    attempts = 0
    while attempts < 3:
        resp = session.post(f"{BASE}/auth/login", json=credentials, timeout=15)
        if resp.status_code == 200:
            return session
        if resp.status_code == 429:
            time.sleep(2)
            attempts += 1
            continue
        if resp.status_code in {401, 423}:
            _seed_demo_data()
            time.sleep(1)
            attempts += 1
            continue
        break
    assert resp.status_code == 200, (
        f"Login as {credentials['email']!r} failed ({resp.status_code}): {resp.text}"
    )
    return session


@pytest.fixture(scope="session")
def platform_client(live_server) -> requests.Session:
    return _login(PLATFORM_ADMIN)


@pytest.fixture(scope="session")
def owner_client(live_server) -> requests.Session:
    time.sleep(1)
    return _login(CAFE_OWNER)


@pytest.fixture(scope="session")
def waiter_client(live_server) -> requests.Session:
    time.sleep(1)
    return _login(WAITER)


@pytest.fixture(scope="session")
def kitchen_client(live_server) -> requests.Session:
    time.sleep(1)
    return _login(KITCHEN)


@pytest.fixture(scope="session")
def customer_client(live_server) -> requests.Session:
    time.sleep(1)
    return _login(CUSTOMER)


@pytest.fixture(scope="session")
def anon_client(live_server) -> requests.Session:
    return requests.Session()
