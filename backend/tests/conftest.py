"""
Shared fixtures for controller tests.

Tests run against the live server on localhost:8000.
Sessions are scoped at the session level — one login per user role for the
entire test run. This avoids hitting the slowapi rate-limit on /auth/login
(which triggers after ~5 rapid logins per IP).
"""

import subprocess
import sys
import time

import pytest
import requests

BASE = "http://localhost:8000/api/v1"

PLATFORM_ADMIN = {"email": "admin@swad-sync.com", "password": "demo1234"}
CAFE_OWNER     = {"email": "owner@swad-sync.com",  "password": "demo1234"}
WAITER         = {"email": "waiter@swad-sync.com", "password": "demo1234"}

_server_proc: subprocess.Popen | None = None


def _server_is_up() -> bool:
    try:
        requests.get("http://localhost:8000/", timeout=2)
        return True
    except Exception:
        return False


@pytest.fixture(scope="session", autouse=True)
def live_server():
    """Start uvicorn if it isn't already running; tear it down after."""
    global _server_proc
    if _server_is_up():
        yield
        return

    venv_python = sys.executable
    _server_proc = subprocess.Popen(
        [venv_python, "-m", "uvicorn", "app.main:app",
         "--host", "0.0.0.0", "--port", "8000"],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for _ in range(40):
        if _server_is_up():
            break
        time.sleep(0.5)
    else:
        _server_proc.terminate()
        pytest.exit("Could not start the backend server on :8000", returncode=1)

    yield

    _server_proc.terminate()
    _server_proc.wait(timeout=5)


def _login(credentials: dict) -> requests.Session:
    """Return a requests.Session with auth cookies set."""
    s = requests.Session()
    resp = s.post(f"{BASE}/auth/login", json=credentials, timeout=15)
    assert resp.status_code == 200, (
        f"Login as {credentials['email']!r} failed ({resp.status_code}): {resp.text}"
    )
    return s


# ---------------------------------------------------------------------------
# One login per user role, created once for the entire pytest session.
# A small stagger between fixture-level logins keeps us well under the
# 10/15min slowapi limit on POST /auth/login.
# ---------------------------------------------------------------------------

@pytest.fixture(scope="session")
def platform_client(live_server) -> requests.Session:
    return _login(PLATFORM_ADMIN)


@pytest.fixture(scope="session")
def owner_client(live_server) -> requests.Session:
    time.sleep(2)          # stagger to avoid rate-limit burst
    return _login(CAFE_OWNER)


@pytest.fixture(scope="session")
def waiter_client(live_server) -> requests.Session:
    time.sleep(2)
    return _login(WAITER)


@pytest.fixture(scope="session")
def anon_client(live_server) -> requests.Session:
    return requests.Session()
