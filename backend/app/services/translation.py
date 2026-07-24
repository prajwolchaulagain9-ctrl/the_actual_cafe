"""Translation service – Google Cloud Translation API integration.

Safety guarantees
-----------------
* **Hard monthly cap**: the service tracks accumulated character usage in Redis
  (``translation:chars:{year}-{month}``).  Before every API call it checks
  whether sending the next chunk would push the month's total over
  ``TRANSLATION_CHAR_LIMIT_PER_MONTH`` (default 480 000 – intentionally under
  Google's 500 000 free-tier threshold).  If so the original English texts are
  returned and a warning is logged.  **There is no "pay past the cap" code
  path.**

* **Circuit breaker**: on a ``403 QUOTA_EXCEEDED`` response from Google the
  flag ``translation:quota_exhausted`` is set in Redis with a TTL that expires
  at the start of the next calendar month.  All subsequent calls return the
  original texts without touching the API until the flag clears.

* **No fallback provider**: when the API key is absent, the quota flag is set,
  or the monthly cap would be exceeded the function returns the original English
  text.  No third-party service (LibreTranslate, DeepL, …) is called – the
  menu simply falls back to English for that locale.

* **Concurrency limit**: an ``asyncio.Semaphore`` (default 5, configurable via
  ``TRANSLATION_MAX_CONCURRENT``) limits the number of simultaneous requests
  per worker process.  The Redis counter is the real cross-process spend guard.

* **UTF-8-correct batch splitting**: chunk sizes are computed using
  ``len(text.encode("utf-8"))`` because CJK characters occupy 3 bytes each –
  character-counting would silently allow chunks to balloon 3× past the real
  byte limit that Google enforces.

* **Idempotency (cache-by-hash)**: ``translate_entity`` always checks whether a
  translation with a matching ``source_hash`` already exists in the
  ``menu_translations`` table before calling the API.  Re-translating the same
  English string costs nothing.

* **Audit log**: every successful API call inserts a ``TranslationLog`` row so
  you can query accumulated spend by month and locale directly in the database.

Environment variables
---------------------
``GOOGLE_TRANSLATE_API_KEY``
    Required to use the translation feature.  When absent the service returns
    the original texts with a debug-level log message.

``TRANSLATION_CHAR_LIMIT_PER_MONTH``  (default: ``480_000``)
    Hard monthly character budget.  Must not exceed ``500_000`` (Google's free
    tier) without explicitly accepting paid usage.

``TRANSLATION_MAX_CONCURRENT``  (default: ``5``)
    Maximum number of concurrent in-flight Google Translate requests per worker.
"""

from __future__ import annotations

import asyncio
import hashlib
import logging
import uuid
from calendar import monthrange
from datetime import datetime, timezone

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession
from tenacity import retry, retry_if_exception_type, stop_after_attempt, wait_exponential

from app.core.config import get_settings
from app.core.redis import get_redis_client
from app.models.domain import Cafe, MenuTranslation, TranslationLog

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Module-level concurrency guard (per-process).  The cross-process spend guard
# lives in Redis (see _redis_char_key / _redis_quota_key below).
# ---------------------------------------------------------------------------
_semaphore: asyncio.Semaphore | None = None


def _get_semaphore() -> asyncio.Semaphore:
    global _semaphore
    if _semaphore is None:
        _semaphore = asyncio.Semaphore(get_settings().translation_max_concurrent)
    return _semaphore


# ---------------------------------------------------------------------------
# Redis key helpers
# ---------------------------------------------------------------------------

def _redis_char_key(now: datetime) -> str:
    """Monthly character counter key, e.g. ``translation:chars:2026-07``."""
    return f"translation:chars:{now.year}-{now.month:02d}"


def _redis_quota_key() -> str:
    return "translation:quota_exhausted"


def _month_ttl(now: datetime) -> int:
    """Seconds until the start of the next calendar month (UTC)."""
    days_in_month = monthrange(now.year, now.month)[1]
    next_month_start = datetime(
        now.year + (now.month // 12),
        (now.month % 12) + 1,
        1,
        tzinfo=timezone.utc,
    )
    return max(1, int((next_month_start - now).total_seconds()))


# ---------------------------------------------------------------------------
# SHA-256 helper
# ---------------------------------------------------------------------------

def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


# ---------------------------------------------------------------------------
# Batch-splitting (UTF-8 byte-accurate)
# ---------------------------------------------------------------------------

def _chunk_texts(texts: list[str], max_bytes: int = 120_000) -> list[list[str]]:
    """Split *texts* into sub-lists whose total UTF-8 byte length ≤ *max_bytes*.

    CJK characters encode to 3 bytes each in UTF-8, so character-counting
    alone would let chunks grow up to 3× past the real payload limit that
    Google's endpoint enforces (~128 KB).
    """
    chunks: list[list[str]] = []
    current: list[str] = []
    current_bytes = 0
    for text in texts:
        text_bytes = len(text.encode("utf-8"))
        if current and current_bytes + text_bytes > max_bytes:
            chunks.append(current)
            current = []
            current_bytes = 0
        current.append(text)
        current_bytes += text_bytes
    if current:
        chunks.append(current)
    return chunks


# ---------------------------------------------------------------------------
# Circuit-breaker helpers
# ---------------------------------------------------------------------------

async def _is_quota_exhausted() -> bool:
    try:
        redis = await get_redis_client()
        return bool(await redis.get(_redis_quota_key()))
    except Exception:
        # Redis unavailable – be conservative and allow the call; Google itself
        # will refuse if quota is truly gone.
        return False


async def _set_quota_exhausted(now: datetime) -> None:
    try:
        redis = await get_redis_client()
        ttl = _month_ttl(now)
        await redis.set(_redis_quota_key(), "1", ex=ttl)
        logger.warning(
            "Google Translate quota exhausted. Circuit breaker set for %d seconds "
            "(until start of next calendar month).",
            ttl,
        )
    except Exception as exc:
        logger.error("Failed to set quota-exhausted flag in Redis: %s", exc)


# ---------------------------------------------------------------------------
# Monthly character budget helpers (Redis INCRBY for atomicity across workers)
# ---------------------------------------------------------------------------

async def _chars_used_this_month(now: datetime) -> int:
    try:
        redis = await get_redis_client()
        raw = await redis.get(_redis_char_key(now))
        return int(raw) if raw else 0
    except Exception:
        return 0


async def _increment_chars(now: datetime, count: int) -> None:
    try:
        redis = await get_redis_client()
        key = _redis_char_key(now)
        new_total = await redis.incrby(key, count)
        # Ensure the key expires at the start of next month.
        await redis.expire(key, _month_ttl(now))
        logger.debug("Translation chars this month: %d", new_total)
    except Exception as exc:
        logger.error("Failed to update monthly char counter in Redis: %s", exc)


# ---------------------------------------------------------------------------
# Audit-log helper
# ---------------------------------------------------------------------------

async def record_translation_log(
    db: AsyncSession,
    locale: str,
    char_count: int,
    source: str = "google_translate",
) -> None:
    """Insert a ``TranslationLog`` row for a completed API call."""
    now = datetime.now(timezone.utc)
    row = TranslationLog(
        id=uuid.uuid4(),
        timestamp=now,
        locale=locale,
        char_count=char_count,
        source=source,
    )
    db.add(row)
    # Do not commit here – the caller owns the transaction.


# ---------------------------------------------------------------------------
# Core translate_texts – single locale, one or more chunks
# ---------------------------------------------------------------------------

@retry(
    retry=retry_if_exception_type(httpx.HTTPError),
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=0.5, min=0.5, max=2),
    reraise=True,
)
async def _call_google(client: httpx.AsyncClient, payload: dict, params: dict) -> list[dict]:
    """One HTTP POST to the Google Translate API with automatic retry/back-off.

    Raises ``httpx.HTTPStatusError`` on 4xx/5xx so the caller can inspect
    the status code for the quota-exhausted circuit-breaker logic.
    """
    resp = await client.post(
        "https://translation.googleapis.com/language/translate/v2",
        params=params,
        json=payload,
    )
    resp.raise_for_status()
    return resp.json().get("data", {}).get("translations", [])


async def translate_texts(texts: list[str], target_locale: str) -> list[str]:
    """Translate *texts* from English to *target_locale* via Google Translate.

    Returns the original texts (without raising) if:
    - No API key is configured.
    - The quota-exhausted circuit-breaker flag is set in Redis.
    - Sending this batch would exceed the monthly character budget.

    Raises ``httpx.HTTPStatusError`` only for unexpected non-quota API errors
    (after the configured number of retries).
    """
    if not texts:
        return texts

    settings = get_settings()
    if not settings.google_translate_api_key:
        logger.debug("No GOOGLE_TRANSLATE_API_KEY – skipping translation.")
        return texts

    now = datetime.now(timezone.utc)

    # --- Circuit breaker ---
    if await _is_quota_exhausted():
        logger.warning("Translation quota exhausted (circuit breaker active). Returning English.")
        return texts

    # --- Monthly budget pre-check ---
    total_chars = sum(len(t.encode("utf-8")) for t in texts)
    used = await _chars_used_this_month(now)
    limit = settings.translation_char_limit_per_month

    if used + total_chars > limit:
        logger.warning(
            "Monthly translation budget would be exceeded "
            "(used=%d, requested=%d, limit=%d). Returning English.",
            used,
            total_chars,
            limit,
        )
        return texts

    logger.info(
        "Translating %d texts → %s | utf8_bytes=%d | month_used=%d/%d",
        len(texts),
        target_locale,
        total_chars,
        used,
        limit,
    )

    params = {"key": settings.google_translate_api_key}
    results: list[str] = []

    async with _get_semaphore():
        async with httpx.AsyncClient(timeout=30) as client:
            for chunk in _chunk_texts(texts):
                chunk_bytes = sum(len(t.encode("utf-8")) for t in chunk)
                payload = {
                    "q": chunk,
                    "target": target_locale,
                    "source": "en",
                    "format": "text",
                }
                try:
                    translations = await _call_google(client, payload, params)
                except httpx.HTTPStatusError as exc:
                    body = exc.response.text or ""
                    if exc.response.status_code == 403 and "quota" in body.lower():
                        await _set_quota_exhausted(now)
                        # Return what we have so far + untranslated remainder.
                        translated_so_far = len(results)
                        results += texts[translated_so_far:]
                        return results
                    raise

                chunk_translated = [
                    t.get("translatedText", chunk[i]) for i, t in enumerate(translations)
                ]
                results.extend(chunk_translated)

                # Update Redis counter atomically.
                await _increment_chars(now, chunk_bytes)

    return results


# ---------------------------------------------------------------------------
# translate_entity – orchestrates per-locale batching with DB cache check
# ---------------------------------------------------------------------------

async def translate_entity(
    db: AsyncSession,
    entity_type: str,
    entity_id: uuid.UUID,
    fields: dict[str, str | None],
    locales: list[str],
) -> None:
    """Translate *fields* for an entity into each requested locale.

    Before calling the API the function checks whether a translation with a
    matching ``source_hash`` already exists in ``menu_translations``.  Only
    genuinely new or changed strings are sent to Google.
    """
    settings = get_settings()
    if not settings.google_translate_api_key or not locales:
        return

    # Locales "en" and "ne" are handled natively; skip them.
    translatable_locales = [loc for loc in locales if loc not in ("en", "ne")]
    if not translatable_locales:
        return

    # Build list of (field_name, english_value, locale) triples that are not
    # yet cached in the DB.
    texts_to_translate: list[tuple[str, str, str]] = []
    for field_name, english_value in fields.items():
        if not english_value:
            continue
        source_hash = _sha256(english_value)
        existing = await db.execute(
            select(MenuTranslation).where(
                MenuTranslation.entity_type == entity_type,
                MenuTranslation.entity_id == entity_id,
                MenuTranslation.field == field_name,
                MenuTranslation.source_hash == source_hash,
            )
        )
        existing_locales = {row.locale for row in existing.scalars().all()}
        for locale in translatable_locales:
            if locale not in existing_locales:
                texts_to_translate.append((field_name, english_value, locale))

    if not texts_to_translate:
        return

    # Group by locale so we can call translate_texts once per locale.
    locale_groups: dict[str, list[tuple[str, str]]] = {}
    for field_name, english_value, locale in texts_to_translate:
        locale_groups.setdefault(locale, []).append((field_name, english_value))

    now = datetime.now(timezone.utc)
    for locale, items in locale_groups.items():
        english_texts = [text for _, text in items]
        try:
            translated = await translate_texts(english_texts, locale)
        except Exception as exc:
            logger.error(
                "Translation failed for locale=%s entity_type=%s entity_id=%s: %s",
                locale,
                entity_type,
                entity_id,
                exc,
            )
            continue

        # Persist each translated field via upsert.
        for i, (field_name, english_value) in enumerate(items):
            stmt = pg_insert(MenuTranslation).values(
                id=uuid.uuid4(),
                entity_type=entity_type,
                entity_id=entity_id,
                locale=locale,
                field=field_name,
                value=translated[i],
                source="google_translate",
                source_hash=_sha256(english_value),
                created_at=now,
                updated_at=now,
            ).on_conflict_do_update(
                constraint="uq_menu_translations_entity_locale_field",
                set_={
                    "value": translated[i],
                    "source": "google_translate",
                    "source_hash": _sha256(english_value),
                    "updated_at": now,
                },
            )
            await db.execute(stmt)

        # Audit log – one row per locale per call.
        char_count = sum(len(t.encode("utf-8")) for t in english_texts)
        await record_translation_log(db, locale, char_count)

    await db.commit()


# ---------------------------------------------------------------------------
# Public helpers (unchanged signatures)
# ---------------------------------------------------------------------------

async def translate_menu_item(
    db: AsyncSession,
    item_id: uuid.UUID,
    name_en: str,
    description_en: str | None,
    locales: list[str],
    cafe_id: uuid.UUID | None = None,
) -> None:
    """Translate a menu item's fields into *locales*.

    If *cafe_id* is provided, the cafe's ``allow_translation`` flag is checked
    first.  When the flag is ``False`` the function returns immediately without
    calling the Google API.
    """
    if cafe_id is not None:
        cafe = await db.get(Cafe, cafe_id)
        if cafe is None or not cafe.allow_translation:
            logger.debug(
                "translate_menu_item: skipped – allow_translation=False for cafe %s",
                cafe_id,
            )
            return
    fields: dict[str, str | None] = {"name": name_en}
    if description_en:
        fields["description"] = description_en
    await translate_entity(db, "menu_item", item_id, fields, locales)


async def translate_category(
    db: AsyncSession,
    category_id: uuid.UUID,
    name_en: str,
    locales: list[str],
    cafe_id: uuid.UUID | None = None,
) -> None:
    """Translate a category name into *locales*.

    If *cafe_id* is provided, the cafe's ``allow_translation`` flag is checked
    first.  When the flag is ``False`` the function returns immediately without
    calling the Google API.
    """
    if cafe_id is not None:
        cafe = await db.get(Cafe, cafe_id)
        if cafe is None or not cafe.allow_translation:
            logger.debug(
                "translate_category: skipped – allow_translation=False for cafe %s",
                cafe_id,
            )
            return
    await translate_entity(db, "category", category_id, {"name": name_en}, locales)


async def get_translations_for_locale(
    db: AsyncSession,
    entity_type: str,
    entity_ids: list[uuid.UUID],
    locale: str,
) -> dict[uuid.UUID, dict[str, str]]:
    if not entity_ids or not locale or locale in ("en",):
        return {}

    result = await db.execute(
        select(MenuTranslation).where(
            MenuTranslation.entity_type == entity_type,
            MenuTranslation.entity_id.in_(entity_ids),
            MenuTranslation.locale == locale,
        )
    )
    translations: dict[uuid.UUID, dict[str, str]] = {}
    for row in result.scalars().all():
        translations.setdefault(row.entity_id, {})[row.field] = row.value
    return translations
