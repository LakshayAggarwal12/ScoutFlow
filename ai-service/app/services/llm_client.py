"""Thin wrapper around the Groq API (via openai-compatible client).
Isolated here so callers never touch API-key handling directly,
and so the provider can be swapped via environment variables."""

import asyncio
import logging
import re
import time

from app.config import (
    LLM_API_KEY,
    LLM_MODEL,
    LLM_FALLBACK_MODEL,
    HAS_LLM,
    LLM_BASE_URL,
    LLM_MAX_TOKENS,
    LLM_MAX_ATTEMPTS,
    LLM_MAX_RETRY_WAIT,
    LLM_CONCURRENCY,
)

logger = logging.getLogger("scoutflow.llm_client")
_client = None
_client_loop = None

# Fail fast on 429s for the prototype profile: a throttled page falls back to
# rule-based extraction (still yields name/location/website PARTIALs) instead
# of sleeping ~40s per attempt.

# Lazy-initialized asyncio.Semaphore bound to the running event loop.
# Capped via LLM_CONCURRENCY (default 3) for Render free-tier memory/CPU and
# Groq TPM limits.
_llm_semaphore_instance = None
_semaphore_loop = None

# Tracks models whose daily quota (TPD) was exhausted so subsequent calls
# immediately route to LLM_FALLBACK_MODEL or fail fast without 12s sleeps.
_tpd_cooldown_until: dict[str, float] = {}


def _get_semaphore():
    global _llm_semaphore_instance, _semaphore_loop
    loop = asyncio.get_running_loop()
    if _llm_semaphore_instance is None or _semaphore_loop is not loop:
        _llm_semaphore_instance = asyncio.Semaphore(LLM_CONCURRENCY)
        _semaphore_loop = loop
    return _llm_semaphore_instance


def _parse_wait_seconds(exc) -> float | None:
    """Parse Groq 'try again in ...' duration (supports e.g. 11m48s, 27.7s)."""
    msg = str(exc)
    hm_match = re.search(r"try again in (?:(\d+)h)?(?:(\d+)m)?([\d.]+)s", msg)
    if hm_match:
        hours = int(hm_match.group(1) or 0)
        mins = int(hm_match.group(2) or 0)
        secs = float(hm_match.group(3) or 0)
        return hours * 3600 + mins * 60 + secs
    return None


def _is_daily_limit_error(exc) -> bool:
    """Detect daily (TPD) or multi-minute quota exhaustion where short retries
    will never succeed."""
    msg = str(exc).lower()
    if "tokens per day" in msg or "(tpd)" in msg:
        return True
    wait_s = _parse_wait_seconds(exc)
    return wait_s is not None and wait_s > max(60.0, LLM_MAX_RETRY_WAIT * 3)


def _rate_limit_wait(exc) -> float:
    """Seconds to wait after a transient TPM 429, honoring server hints."""
    try:
        header = exc.response.headers.get("retry-after")
        if header:
            return min(float(header), LLM_MAX_RETRY_WAIT)
    except Exception:  # noqa: BLE001
        pass
    parsed = _parse_wait_seconds(exc)
    if parsed is not None:
        return min(parsed, LLM_MAX_RETRY_WAIT)
    return LLM_MAX_RETRY_WAIT


def get_client():
    global _client, _client_loop
    if not HAS_LLM:
        return None
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = None
    if _client is None or (loop is not None and _client_loop is not loop):
        from openai import AsyncOpenAI
        _client = AsyncOpenAI(
            api_key=LLM_API_KEY,
            base_url=LLM_BASE_URL,
        )
        _client_loop = loop
    return _client


async def complete_json(system_prompt: str, user_content: str, model: str | None = None) -> str:
    """Returns the raw text of the model's response. Caller is responsible
    for JSON-parsing and validating it - the AI service never assumes the
    LLM's output is safe to use as-is."""
    client = get_client()
    if client is None:
        raise RuntimeError("LLM not configured")

    from openai import RateLimitError

    active_model = model or LLM_MODEL
    now = time.monotonic()
    if _tpd_cooldown_until.get(active_model, 0.0) > now:
        if LLM_FALLBACK_MODEL and LLM_FALLBACK_MODEL != active_model and _tpd_cooldown_until.get(LLM_FALLBACK_MODEL, 0.0) <= now:
            active_model = LLM_FALLBACK_MODEL
        else:
            raise RuntimeError(f"Daily token quota (TPD) exhausted for {active_model}")

    sem = _get_semaphore()
    tried_fallback = False
    async with sem:
        for attempt in range(max(1, LLM_MAX_ATTEMPTS)):
            try:
                response = await client.chat.completions.create(
                    model=active_model,
                    max_tokens=LLM_MAX_TOKENS,
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_content},
                    ],
                    temperature=0.1,
                )
                return response.choices[0].message.content or ""
            except RateLimitError as exc:
                if _is_daily_limit_error(exc):
                    cooldown = min(_parse_wait_seconds(exc) or 300.0, 900.0)
                    _tpd_cooldown_until[active_model] = time.monotonic() + cooldown
                    if (
                        not tried_fallback
                        and LLM_FALLBACK_MODEL
                        and LLM_FALLBACK_MODEL != active_model
                        and _tpd_cooldown_until.get(LLM_FALLBACK_MODEL, 0.0) <= time.monotonic()
                    ):
                        logger.warning("TPD exhausted for %s; switching immediately to %s", active_model, LLM_FALLBACK_MODEL)
                        active_model = LLM_FALLBACK_MODEL
                        tried_fallback = True
                        continue
                    raise

                if attempt == max(1, LLM_MAX_ATTEMPTS) - 1:
                    raise
                await asyncio.sleep(_rate_limit_wait(exc))

    raise RuntimeError("unreachable")