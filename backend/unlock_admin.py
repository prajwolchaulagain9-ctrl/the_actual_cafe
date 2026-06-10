"""
Quick script to unlock the admin account and reset failed login attempts.
Run from backend/ directory with: venv\Scripts\python.exe unlock_admin.py
"""
import asyncio
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

# Load .env manually
from dotenv import load_dotenv
load_dotenv()

import redis as sync_redis
from sqlalchemy import create_engine, text

DATABASE_URL = os.environ["DATABASE_URL"].replace("+asyncpg", "+psycopg2")
REDIS_URL = os.environ["REDIS_URL"]

def unlock():
    # 1) Reset DB account lock
    engine = create_engine(DATABASE_URL)
    with engine.connect() as conn:
        result = conn.execute(text(
            "UPDATE users SET failed_login_attempts = 0, locked_until = NULL "
            "WHERE email = 'admin@swad-sync.com' RETURNING id, email, locked_until"
        ))
        row = result.fetchone()
        conn.commit()
        if row:
            print(f"✅ Unlocked DB account: {row[1]}")
        else:
            print("⚠️  admin@swad-sync.com not found in DB")

    # 2) Clear Redis lock keys
    try:
        r = sync_redis.from_url(REDIS_URL, decode_responses=True)
        keys = r.keys("account-lock:*") + r.keys("login-failures-24h:*")
        if keys:
            r.delete(*keys)
            print(f"✅ Cleared {len(keys)} Redis lock key(s)")
        else:
            print("ℹ️  No Redis lock keys found")
    except Exception as e:
        print(f"⚠️  Redis cleanup skipped: {e}")

if __name__ == "__main__":
    unlock()
    print("\nDone! Try logging in again.")
