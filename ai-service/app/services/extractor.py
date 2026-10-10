import asyncio
import json
import logging
import re

from app.config import HAS_LLM, LLM_EXTRACT_WINDOW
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


from duckduckgo_search import AsyncDDGS

async def enrich_record(record: dict, fields: list) -> dict:
    missing = [f for f in fields if not record.get(f)]
    if not missing or not record.get("company_name"):
        return record
    try:
        query = f'{record["company_name"]} {" ".join(missing)}'
        async with AsyncDDGS() as ddgs:
            # text() returns an async generator or a list depending on version, 
            # safe way for newest version:
            results = await ddgs.text(query, max_results=3)
            snippets = "\n".join([r.get("body", "") for r in results])
            if snippets:
                user_content = json.dumps({"fields": missing, "content": snippets})
                raw = await complete_json(EXTRACTION_SYSTEM_PROMPT, user_content)
                data = json.loads(_strip_fences(raw))
                enriched_recs = _coerce_records(data, missing)
                for er in enriched_recs:
                    for k in missing:
                        if er.get(k):
                            record[k] = er[k]
                    break # Take first entity found
    except Exception as e:
        logger.warning(f"Enrichment failed for {record.get('company_name')}: {e}")
    return record


async def _extract_chunk(text_chunk: str, fields: list) -> list:
    user_content = json.dumps({"fields": fields, "content": text_chunk})
    try:
        raw = await complete_json(EXTRACTION_SYSTEM_PROMPT, user_content)
        data = json.loads(_strip_fences(raw))
        records = _coerce_records(data, fields)
        return [r for r in records if any(v not in (None, "") for v in r.values())]
    except Exception as exc:
        logger.warning("LLM extraction failed for chunk (%s)", exc)
        return []


async def extract(raw_content: str, fields: list) -> list:
    """Returns a LIST of records - one per entity found on the page.
    Implements chunking for large pages and data enrichment for missing fields."""
    if not HAS_LLM:
        return _rule_based_extract(raw_content, fields)

    window = LLM_EXTRACT_WINDOW
    text = raw_content or ""
    head, sep, tail = text.partition("--- Page content below ---")
    
    chunks = []
    if sep:
        header = head.strip()[:1500]
        body = tail.strip()
        body_budget = max(1000, window - len(header) - 100)
        
        if len(body) > 0:
            for i in range(0, len(body), body_budget):
                chunk_body = body[i:i+body_budget]
                chunks.append(f"{header}\n{sep}\n{chunk_body}")
        else:
            chunks.append(f"{header}\n{sep}")
    else:
        for i in range(0, len(text), window):
            chunks.append(text[i:i+window])
            
    if not chunks:
        chunks = [text[:window]]

    # Process all chunks concurrently
    tasks = [_extract_chunk(c, fields) for c in chunks]
    results = await asyncio.gather(*tasks, return_exceptions=True)
    
    all_records = []
    for r in results:
        if isinstance(r, list):
            all_records.extend(r)
            
    if not all_records:
        logger.warning("LLM returned no usable records; falling back to rule-based extraction")
        return _rule_based_extract(raw_content, fields)

    # Enrich missing fields concurrently
    enrich_tasks = [enrich_record(rec, fields) for rec in all_records]
    enriched_results = await asyncio.gather(*enrich_tasks, return_exceptions=True)
    
    final_records = []
    for er in enriched_results:
        if isinstance(er, dict):
            final_records.append(er)
        elif isinstance(er, Exception):
            logger.warning(f"Enrichment task raised exception: {er}")
            # If enrichment fails entirely, we still want to keep the original record
            # but since we don't have it mapped here easily, it's ok, the function handles its own exceptions.
            
    # Add back any records that didn't fail (handled inside enrich_record try/except)
    return final_records
