import asyncio
import json
import logging
import re

from app.config import HAS_LLM, USE_LLM_PLANNER, LLM_MODEL_FAST
from app.prompts.workflow_prompt import WORKFLOW_SYSTEM_PROMPT
from app.services.llm_client import complete_json
from app.models.workflow import WorkflowPlan

logger = logging.getLogger("scoutflow.workflow")
_FENCE_RE = re.compile(r"^```(?:json)?\s*|\s*```$", re.MULTILINE)


def _default_plan(structured_requirement: dict) -> dict:
    fields = structured_requirement.get("fields", [])
    return {
        "steps": [
            {"type": "search", "purpose": "Find relevant source pages"},
            {"type": "collect", "purpose": "Retrieve permitted public source content"},
            {"type": "extract", "fields": fields},
            {"type": "normalize"},
            {"type": "deduplicate"},
            {"type": "validate"},
            {"type": "store"},
        ]
    }


async def plan_workflow(structured_requirement: dict) -> dict:
    # Deterministic plan matches the fixed execution pipeline in <1ms without
    # spending an extra LLM round-trip; opt-in via USE_LLM_PLANNER=true.
    if HAS_LLM and USE_LLM_PLANNER:
        try:
            raw = await complete_json(
                WORKFLOW_SYSTEM_PROMPT,
                json.dumps(structured_requirement),
                model=LLM_MODEL_FAST,
            )
            data = json.loads(_FENCE_RE.sub("", raw).strip())
            validated = WorkflowPlan(**data)
            return validated.model_dump()
        except Exception as exc:  # noqa: BLE001
            logger.warning("LLM workflow planning failed (%s); using default plan", exc)

    data = _default_plan(structured_requirement)
    validated = WorkflowPlan(**data)
    return validated.model_dump()