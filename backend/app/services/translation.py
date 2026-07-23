import hashlib
import uuid
from datetime import datetime, timezone

import httpx
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.domain import MenuTranslation


def _sha256(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


async def translate_texts(texts: list[str], target_locale: str) -> list[str]:
    settings = get_settings()
    if not settings.google_translate_api_key:
        return texts

    url = "https://translation.googleapis.com/language/translate/v2"
    params = {"key": settings.google_translate_api_key}
    payload = {"q": texts, "target": target_locale, "source": "en", "format": "text"}

    async with httpx.AsyncClient(timeout=30) as client:
        resp = await client.post(url, params=params, json=payload)
        resp.raise_for_status()
        data = resp.json()

    translations = data.get("data", {}).get("translations", [])
    return [t.get("translatedText", texts[i]) for i, t in enumerate(translations)]


async def translate_entity(
    db: AsyncSession,
    entity_type: str,
    entity_id: uuid.UUID,
    fields: dict[str, str | None],
    locales: list[str],
) -> None:
    settings = get_settings()
    if not settings.google_translate_api_key or not locales:
        return

    translatable_locales = [loc for loc in locales if loc not in ("en", "ne")]
    if not translatable_locales:
        return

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

    locale_groups: dict[str, list[tuple[str, str]]] = {}
    for field_name, english_value, locale in texts_to_translate:
        locale_groups.setdefault(locale, []).append((field_name, english_value))

    now = datetime.now(timezone.utc)
    for locale, items in locale_groups.items():
        english_texts = [text for _, text in items]
        try:
            translated = await translate_texts(english_texts, locale)
        except Exception:
            continue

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
                set_={"value": translated[i], "source": "google_translate", "source_hash": _sha256(english_value), "updated_at": now},
            )
            await db.execute(stmt)

    await db.commit()


async def translate_menu_item(db: AsyncSession, item_id: uuid.UUID, name_en: str, description_en: str | None, locales: list[str]) -> None:
    fields = {"name": name_en}
    if description_en:
        fields["description"] = description_en
    await translate_entity(db, "menu_item", item_id, fields, locales)


async def translate_category(db: AsyncSession, category_id: uuid.UUID, name_en: str, locales: list[str]) -> None:
    await translate_entity(db, "category", category_id, {"name": name_en}, locales)


async def get_translations_for_locale(db: AsyncSession, entity_type: str, entity_ids: list[uuid.UUID], locale: str) -> dict[uuid.UUID, dict[str, str]]:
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
