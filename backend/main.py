"""
PAGES — FastAPI backend for Sarvam 105B Perspective Exchange.

Endpoints:
  - GET  /api/health
  - POST /api/exchanges/compare

Environment variables (loaded from backend/.env):
  - SARVAM_API_KEY   (required for /api/exchanges/compare)
  - SARVAM_API_URL   (optional, defaults to Sarvam V2 Chat Completions)
  - SARVAM_MODEL     (optional, defaults to sarvam-105b)
  - ALLOWED_ORIGINS  (optional, comma-separated CORS origins)
"""

from __future__ import annotations

import json
import logging
import os
import re
from pathlib import Path
from typing import Any

import httpx
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator

# Load environment variables strictly from backend/.env (independent of cwd).
BASE_DIR = Path(__file__).resolve().parent
load_dotenv(dotenv_path=BASE_DIR / ".env")

DEFAULT_SARVAM_API_URL = "https://api.sarvam.ai/v2/chat/completions"
DEFAULT_SARVAM_MODEL = "sarvam-105b"
DEFAULT_ALLOWED_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

SARVAM_API_URL = os.getenv("SARVAM_API_URL", DEFAULT_SARVAM_API_URL).strip()
SARVAM_MODEL = os.getenv("SARVAM_MODEL", DEFAULT_SARVAM_MODEL).strip() or DEFAULT_SARVAM_MODEL

raw_origins = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS = (
    [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    if raw_origins.strip()
    else DEFAULT_ALLOWED_ORIGINS
)

REQUIRED_ANALYSIS_FIELDS = (
    "synthesis",
    "common_ground",
    "differences",
    "hidden_assumptions",
    "supporting_evidence",
    "discussion_questions",
)

SYSTEM_PROMPT = """You are a discerning literary critic and reading-salon moderator for PAGES, an AI-powered social reading platform.

Your task is to compare readers' interpretations of a single literary passage with intellectual fairness, precision, and warmth—preserving every reader's voice without flattening meaningful disagreement.

Respond with a single valid JSON object containing EXACTLY these six keys and no extra keys, no markdown fences, and no surrounding commentary:
{
  "synthesis": "A cohesive 3-5 sentence string weaving together what emerges when all readers' interpretations are placed beside the passage.",
  "common_ground": "A clear 2-4 sentence string identifying themes, imagery, or emotional cues where the readers converge.",
  "differences": "A clear 2-4 sentence string identifying where the readers diverge, disagree, or pull the passage in opposing directions.",
  "hidden_assumptions": ["Concise string identifying an unstated premise or worldview shaping a reader's view", "..."],
  "supporting_evidence": ["Exact quoted phrase from the passage — concise explanation of which reading it supports", "..."],
  "discussion_questions": ["Open-ended question inviting readers back to the text", "..."]
}

Rules:
- Ground every claim strictly in the provided passage and reader interpretations.
- Never invent quotes that do not appear in the passage.
- Refer to readers by their submitted names and lenses.
- Ensure hidden_assumptions, supporting_evidence, and discussion_questions each contain 2 to 4 concise, insightful items.
- Output ONLY valid JSON matching the exact six keys above."""

logger = logging.getLogger("pages.backend")
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)

app = FastAPI(
    title="PAGES API",
    description="Backend API for PAGES social reading platform powered by Sarvam 105B.",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


# ---------------------------------------------------------------------------
# Request & Response Models
# ---------------------------------------------------------------------------

class PerspectiveInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    reader: str = Field(..., min_length=1, max_length=120)
    lens: str = Field(..., min_length=1, max_length=80)
    interpretation: str = Field(..., min_length=1, max_length=4000)


class CompareRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    title: str = Field(default="", max_length=240)
    author: str = Field(default="", max_length=200)
    location: str = Field(default="", max_length=120)
    passage: str = Field(..., min_length=1, max_length=10000)
    perspectives: list[PerspectiveInput] = Field(..., min_length=2, max_length=10)

    @field_validator("perspectives")
    @classmethod
    def ensure_distinct_readers_present(
        cls, value: list[PerspectiveInput]
    ) -> list[PerspectiveInput]:
        if len(value) < 2:
            raise ValueError("At least two reader interpretations are required.")
        return value


class CompareResponse(BaseModel):
    synthesis: str
    common_ground: str
    differences: str
    hidden_assumptions: list[str]
    supporting_evidence: list[str]
    discussion_questions: list[str]


class HealthResponse(BaseModel):
    status: str
    model: str
    model_status: str
    storage_status: str


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _get_api_key() -> str:
    """Return the configured Sarvam API key without ever logging or returning it."""
    return os.getenv("SARVAM_API_KEY", "").strip()


def _build_user_prompt(payload: CompareRequest) -> str:
    source_parts = []
    if payload.title:
        source_parts.append(f"Title: {payload.title}")
    if payload.author:
        source_parts.append(f"Author: {payload.author}")
    if payload.location:
        source_parts.append(f"Location: {payload.location}")

    source_header = "\n".join(source_parts) if source_parts else "Source metadata: Not provided"

    reader_blocks = []
    for index, entry in enumerate(payload.perspectives, start=1):
        reader_blocks.append(
            f"Reader {index}: {entry.reader}\n"
            f"Reading lens: {entry.lens}\n"
            f"Interpretation:\n{entry.interpretation}"
        )

    readers_section = "\n\n---\n\n".join(reader_blocks)

    return (
        f"{source_header}\n\n"
        f"PASSAGE:\n\"\"\"\n{payload.passage}\n\"\"\"\n\n"
        f"READER INTERPRETATIONS ({len(payload.perspectives)} readers):\n\n"
        f"{readers_section}\n\n"
        "Compare all reader interpretations against the passage and return ONLY "
        "the JSON object with the six required keys."
    )


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    """Extract and parse a JSON object from model output, tolerating code fences."""
    cleaned = raw_text.strip()

    fence_match = re.search(r"```(?:json)?\s*(\{.*?\})\s*```", cleaned, re.DOTALL | re.IGNORECASE)
    if fence_match:
        cleaned = fence_match.group(1).strip()
    elif not cleaned.startswith("{"):
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end != -1 and end > start:
            cleaned = cleaned[start : end + 1]

    try:
        parsed = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise ValueError("Model response was not valid JSON.") from exc

    if not isinstance(parsed, dict):
        raise ValueError("Model response JSON must be an object.")

    return parsed


def _as_non_empty_str(value: Any, field_name: str) -> str:
    if isinstance(value, str):
        text = value.strip()
        if text:
            return text
    elif isinstance(value, list):
        items = [str(item).strip() for item in value if str(item).strip()]
        if items:
            return " ".join(items)
    raise ValueError(f"Field '{field_name}' is missing or empty in model response.")


def _as_string_list(value: Any, field_name: str) -> list[str]:
    if isinstance(value, list):
        items = [str(item).strip() for item in value if str(item).strip()]
        if items:
            return items
    elif isinstance(value, str):
        text = value.strip()
        if text:
            lines = [
                re.sub(r"^\s*(?:[-*•]|\d+[.)])\s*", "", line).strip()
                for line in text.splitlines()
                if line.strip()
            ]
            if lines:
                return lines
    raise ValueError(f"Field '{field_name}' is missing or empty in model response.")


def _normalize_analysis(parsed: dict[str, Any]) -> CompareResponse:
    missing = [key for key in REQUIRED_ANALYSIS_FIELDS if key not in parsed]
    if missing:
        raise ValueError(
            f"Model response missing required fields: {', '.join(missing)}."
        )

    return CompareResponse(
        synthesis=_as_non_empty_str(parsed["synthesis"], "synthesis"),
        common_ground=_as_non_empty_str(parsed["common_ground"], "common_ground"),
        differences=_as_non_empty_str(parsed["differences"], "differences"),
        hidden_assumptions=_as_string_list(
            parsed["hidden_assumptions"], "hidden_assumptions"
        ),
        supporting_evidence=_as_string_list(
            parsed["supporting_evidence"], "supporting_evidence"
        ),
        discussion_questions=_as_string_list(
            parsed["discussion_questions"], "discussion_questions"
        ),
    )


# ---------------------------------------------------------------------------
# Endpoints
# ---------------------------------------------------------------------------

@app.get("/api/health", response_model=HealthResponse)
async def health_check() -> HealthResponse:
    """Report backend reachability and honest configuration status."""
    has_key = bool(_get_api_key())
    return HealthResponse(
        status="ok",
        model=SARVAM_MODEL,
        model_status="Configured" if has_key else "API key missing",
        storage_status="Session only",
    )


@app.post("/api/exchanges/compare", response_model=CompareResponse)
async def compare_perspectives(payload: CompareRequest) -> CompareResponse:
    """Analyze a passage and reader interpretations using Sarvam 105B."""
    api_key = _get_api_key()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="SARVAM_API_KEY is not configured in backend/.env.",
        )

    request_body = {
        "model": SARVAM_MODEL,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": _build_user_prompt(payload)},
        ],
        "temperature": 0.4,
        "max_tokens": 2048,
        "response_format": {"type": "json_object"},
    }

    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "api-subscription-key": api_key,
    }

    timeout = httpx.Timeout(connect=10.0, read=60.0, write=15.0, pool=10.0)

    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            response = await client.post(
                SARVAM_API_URL,
                headers=headers,
                json=request_body,
            )
    except httpx.TimeoutException as exc:
        logger.warning("Sarvam API request timed out.")
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Timed out waiting for Sarvam 105B to respond. Please try again.",
        ) from exc
    except httpx.RequestError as exc:
        logger.warning("Sarvam API network error: %s", type(exc).__name__)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not reach the Sarvam AI API. Verify network connectivity and try again.",
        ) from exc

    if response.status_code in (401, 403):
        logger.warning("Sarvam API rejected credentials with HTTP %s.", response.status_code)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Sarvam AI rejected authentication. Check SARVAM_API_KEY in backend/.env.",
        )

    if response.status_code == 429:
        logger.warning("Sarvam API rate limit reached (HTTP 429).")
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Sarvam AI rate limit reached. Please wait a moment and try again.",
        )

    if response.status_code >= 400:
        logger.warning("Sarvam API returned HTTP %s.", response.status_code)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Sarvam AI returned an error (HTTP {response.status_code}).",
        )

    try:
        response_data = response.json()
    except ValueError as exc:
        logger.warning("Sarvam API returned non-JSON response body.")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Sarvam AI returned an unexpected non-JSON response.",
        ) from exc

    choices = response_data.get("choices")
    if not isinstance(choices, list) or not choices:
        logger.warning("Sarvam API response contained no choices.")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Sarvam AI returned an empty completion.",
        )

    message = choices[0].get("message") if isinstance(choices[0], dict) else None
    raw_content = message.get("content") if isinstance(message, dict) else None

    if not isinstance(raw_content, str) or not raw_content.strip():
        finish_reason = choices[0].get("finish_reason") if isinstance(choices[0], dict) else None
        logger.warning("Sarvam API choice had empty content (finish_reason=%s).", finish_reason)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Sarvam AI returned an empty analysis. Please try again.",
        )

    try:
        parsed_json = _extract_json_object(raw_content)
        normalized = _normalize_analysis(parsed_json)
    except ValueError as exc:
        logger.warning("Failed to parse/validate Sarvam output: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Sarvam AI returned an invalid analysis format: {exc}",
        ) from exc

    return normalized
