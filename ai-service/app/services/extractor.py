import asyncio
from collections import OrderedDict
import json
import logging
import re
import time

from duckduckgo_search import AsyncDDGS

from app.config import (
    HAS_LLM,
    LLM_EXTRACT_WINDOW,
    LLM_MODEL_EXTRACT,
    LLM_MODEL_FAST,
    ENRICH_CONCURRENCY,
)
from app.prompts.extraction_prompt import EXTRACTION_SYSTEM_PROMPT
from app.services.llm_client import complete_json

logger = logging.getLogger("scoutflow.extractor")

# Simple line-based fallback: our demo/HTTP collector content is formatted as
# one value per line ("Role\nCompany\nLocation\nSalary\nPosted ...\nApply: url"),
# which is common for job listing snippets. This keeps the service usable
# with zero external LLM calls, matching "do not call the LLM unnecessarily".
LINE_HINTS = {
    "role": 0,
    "company_name": 1,
    "location": 2,
    "salary": 3,
}

_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)

# Tiny bounded in-memory LRU cache for enrichment field lookups (avoids Redis
# pressure on shared free-tier Redis while speeding up repeated entities).
_ENRICH_CACHE_MAX = 100
_ENRICH_CACHE_TTL_S = 900.0
_enrich_cache: OrderedDict[tuple[str, str], tuple[float, object]] = OrderedDict()

_ddg_semaphore_instance = None
_ddg_semaphore_loop = None


def _get_ddg_semaphore():
    global _ddg_semaphore_instance, _ddg_semaphore_loop
    loop = asyncio.get_running_loop()
    if _ddg_semaphore_instance is None or _ddg_semaphore_loop is not loop:
        _ddg_semaphore_instance = asyncio.Semaphore(ENRICH_CONCURRENCY)
        _ddg_semaphore_loop = loop
    return _ddg_semaphore_instance


def _cache_get(company: str, field: str):
    key = (company.lower().strip(), field)
    entry = _enrich_cache.get(key)
    if entry is None:
        return None
    expires_at, value = entry
    if time.monotonic() > expires_at:
        _enrich_cache.pop(key, None)
        return None
    _enrich_cache.move_to_end(key)
    return value


def _cache_set(company: str, field: str, value) -> None:
    if value in (None, ""):
        return
    key = (company.lower().strip(), field)
    _enrich_cache[key] = (time.monotonic() + _ENRICH_CACHE_TTL_S, value)
    _enrich_cache.move_to_end(key)
    while len(_enrich_cache) > _ENRICH_CACHE_MAX:
        _enrich_cache.popitem(last=False)


def _strip_fences(text: str) -> str:
    return _FENCE_RE.sub("", text).strip()


def _coerce_records(data, fields: list) -> list:
    """Accept the LLM's JSON array (or a legacy single object) and keep only
    the requested fields. Non-dict elements are discarded instead of crashing
    the whole extraction."""
    if isinstance(data, dict):
        data = [data]
    if not isinstance(data, list):
        return []
    records = []
    for item in data:
        if not isinstance(item, dict):
            continue
        records.append({f: item.get(f) for f in fields})
    return records


def _rule_based_extract(raw_content: str, fields: list) -> list:
    lines = [l.strip() for l in raw_content.split("\n") if l.strip()]
    result = {f: None for f in fields}

    for field, idx in LINE_HINTS.items():
        if field in fields and idx < len(lines):
            result[field] = lines[idx]

    posted_match = re.search(r"posted\s+(.+)", raw_content, re.IGNORECASE)
    if "posting_date" in fields and posted_match:
        result["posting_date"] = posted_match.group(1).strip()

    url_match = re.search(r"(https?://\S+)", raw_content)
    if "application_url" in fields and url_match:
        result["application_url"] = url_match.group(1).strip()

    # A record built from a single guessed line is noise, not data: only
    # return it when at least two fields were actually filled.
    filled = sum(1 for v in result.values() if v not in (None, ""))
    if filled < 2:
        return []
    return [result]


async def enrich_record(record: dict, fields: list) -> dict:
    company = record.get("company_name")
    missing = [f for f in fields if not record.get(f)]
    if not missing or not company:
        return record

    still_missing = []
    for f in missing:
        cached = _cache_get(company, f)
        if cached is not None:
            record[f] = cached
        else:
            still_missing.append(f)

    if not still_missing:
        return record

    try:
        query = f'{company} {" ".join(still_missing)}'
        async with _get_ddg_semaphore():
            async with AsyncDDGS() as ddgs:
                results = await ddgs.text(query, max_results=3)
        snippets = "\n".join([r.get("body", "") for r in (results or []) if r.get("body")])
        if snippets:
            user_content = json.dumps({"fields": still_missing, "content": snippets[:3000]})
            raw = await complete_json(EXTRACTION_SYSTEM_PROMPT, user_content, model=LLM_MODEL_FAST)
            data = json.loads(_strip_fences(raw))
            enriched_recs = _coerce_records(data, still_missing)
            for er in enriched_recs:
                for k in still_missing:
                    if er.get(k):
                        record[k] = er[k]
                        _cache_set(company, k, er[k])
                break  # Take first entity found
    except Exception as e:
        logger.warning("Enrichment failed for %s: %s", company, e)
    return record


async def enrich_records(records: list, fields: list) -> list:
    """Enrich surviving post-dedup records concurrently with bounded DDG/LLM pools."""
    if not HAS_LLM or not records:
        return records

    tasks = [enrich_record(dict(rec), fields) for rec in records]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    final_records = []
    for idx, res in enumerate(results):
        if isinstance(res, dict):
            final_records.append(res)
        else:
            logger.warning("Enrichment task raised exception: %s", res)
            final_records.append(records[idx])
    return final_records


async def _extract_chunk(text_chunk: str, fields: list) -> list:
    user_content = json.dumps({"fields": fields, "content": text_chunk})
    try:
        raw = await complete_json(EXTRACTION_SYSTEM_PROMPT, user_content, model=LLM_MODEL_EXTRACT)
        data = json.loads(_strip_fences(raw))
        records = _coerce_records(data, fields)
        return [r for r in records if any(v not in (None, "") for v in r.values())]
    except Exception as exc:
        logger.warning("LLM extraction failed for chunk (%s)", exc)
        return []


async def extract(raw_content: str, fields: list) -> list:
    """Returns a LIST of records - one per entity found on the page.
    Splits large pages into LLM_EXTRACT_WINDOW chunks without duplicating
    the full search header across subsequent chunks."""
    if not HAS_LLM:
        return _rule_based_extract(raw_content, fields)

    window = LLM_EXTRACT_WINDOW
    text = raw_content or ""
    head, sep, tail = text.partition("--- Page content below ---")

    chunks = []
    if sep:
        header = head.strip()[:1500]
        body = tail.strip()
        if len(body) > 0:
            first_budget = max(1000, window - len(header) - 100)
            chunks.append(f"{header}\n{sep}\n{body[:first_budget]}")

            # Subsequent chunks keep only a short 1-line title hint instead of
            # repeating the full 1500-char snippet header, saving ~1300 chars/chunk.
            title_hint = header.splitlines()[0][:200] if header else ""
            cont_prefix = f"{title_hint}\n{sep}\n" if title_hint else ""
            cont_budget = max(1000, window - len(cont_prefix) - 50)
            for i in range(first_budget, len(body), cont_budget):
                chunks.append(f"{cont_prefix}{body[i:i + cont_budget]}")
        else:
            chunks.append(f"{header}\n{sep}")
    else:
        for i in range(0, len(text), window):
            chunks.append(text[i:i + window])

    if not chunks:
        chunks = [text[:window]]

    # Process page chunks concurrently (bounded by LLM_CONCURRENCY in llm_client)
    tasks = [_extract_chunk(c, fields) for c in chunks]
    results = await asyncio.gather(*tasks, return_exceptions=True)

    all_records = []
    for r in results:
        if isinstance(r, list):
            all_records.extend(r)

    if not all_records:
        logger.warning("LLM returned no usable records; falling back to rule-based extraction")
        return _rule_based_extract(raw_content, fields)

    return all_records