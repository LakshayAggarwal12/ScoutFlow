import os
from dotenv import load_dotenv

load_dotenv()

PORT = int(os.getenv("PORT", "8000"))
LLM_API_KEY = os.getenv("LLM_API_KEY", "")
LLM_MODEL = os.getenv("LLM_MODEL", "openai/gpt-oss-120b")
# Route lightweight tasks (requirement parsing, snippet enrichment) and TPD
# fallback to a faster, higher-throughput model to preserve the primary quota.
LLM_MODEL_FAST = os.getenv("LLM_MODEL_FAST", "openai/gpt-oss-20b")
LLM_MODEL_EXTRACT = os.getenv("LLM_MODEL_EXTRACT", LLM_MODEL)
LLM_FALLBACK_MODEL = os.getenv("LLM_FALLBACK_MODEL", LLM_MODEL_FAST)
# Groq's OpenAI-compatible base URL. Override with any OpenAI-compatible provider.
LLM_BASE_URL = os.getenv("LLM_BASE_URL", "https://api.groq.com/openai/v1")
HAS_LLM = bool(LLM_API_KEY)
# FAST prototype profile: smaller windows/tokens trade a little depth
# (founders/funding detail) for ~2x throughput on the 8000 TPM free tier.
# Raise for deeper production runs.
LLM_EXTRACT_WINDOW = int(os.getenv("LLM_EXTRACT_WINDOW", "6000"))
LLM_MAX_TOKENS = int(os.getenv("LLM_MAX_TOKENS", "1500"))
LLM_MAX_ATTEMPTS = int(os.getenv("LLM_MAX_ATTEMPTS", "2"))
LLM_MAX_RETRY_WAIT = float(os.getenv("LLM_MAX_RETRY_WAIT", "12"))
# Resource-conscious concurrency caps for Render free tier (512 MB / 0.1 CPU)
# and Groq 8000 TPM limits.
LLM_CONCURRENCY = max(1, int(os.getenv("LLM_CONCURRENCY", "3")))
ENRICH_CONCURRENCY = max(1, int(os.getenv("ENRICH_CONCURRENCY", "2")))
USE_LLM_PLANNER = os.getenv("USE_LLM_PLANNER", "false").lower() == "true"