import asyncio
import os
from dotenv import load_dotenv
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine

load_dotenv()
url = os.environ["DATABASE_URL"]
if url.startswith("postgresql://"):
    url = url.replace("postgresql://", "postgresql+asyncpg://", 1)


async def check():
    engine = create_async_engine(url)
    async with engine.connect() as conn:
        result = await conn.execute(text("SELECT table_schema, table_name FROM information_schema.tables WHERE table_name = 'cafes'"))
        for row in result:
            print(f"Found: {row[0]}.{row[1]}")

        result = await conn.execute(text("SELECT table_schema, table_name FROM information_schema.tables WHERE table_name = 'users'"))
        for row in result:
            print(f"Found: {row[0]}.{row[1]}")

        result = await conn.execute(text("SELECT table_schema, table_name FROM information_schema.tables WHERE table_name = 'alembic_version'"))
        for row in result:
            print(f"Found: {row[0]}.{row[1]}")

    await engine.dispose()


asyncio.run(check())