import asyncio
import json
import os
import subprocess
from datetime import datetime, timezone
from pydantic import BaseModel


class IncidentReport(BaseModel):
    root_cause: str
    suspected_file: str
    severity: str
    suggested_fix: str


SERVICE_FILE_MAP = {
    "bms_booking": "backend/booking_service.js",
    "bms_payment": "backend/payment_service.js",
    "threadwear": "server/index.js",
}


def resolve_suspected_file(service: str, error_detail: str) -> str:
    err = (error_detail or "").lower()
    if "circuit" in err or "rate limit" in err or "429" in err or "503" in err:
        return "gateway/main.py"
    if service in SERVICE_FILE_MAP:
        return SERVICE_FILE_MAP[service]
    return "gateway/main.py"


def build_suggested_fix(service: str, suspected_file: str, error_detail: str) -> str:
    err = (error_detail or "").lower()
    if "timeout" in err or "timed out" in err:
        return f"Inspect slow queries, external calls, and timeout handling in {suspected_file} for '{service}'."
    if "chaos" in err or "overload" in err or "500" in err:
        return f"Check error handling, chaos/fault state, and upstream health in {suspected_file} for '{service}'."
    if suspected_file == "gateway/main.py":
        return f"Verify upstream reachability, Redis circuit state, and route config in gateway/main.py for '{service}'."
    return f"Check upstream server health in {suspected_file}, database connectivity, and port binding for '{service}'."


def get_recent_git_diff() -> str:
    try:
        diff = subprocess.check_output(
            ["git", "diff", "HEAD~1"], stderr=subprocess.DEVNULL, text=True
        )
        return diff[:2000] if diff.strip() else "No recent uncommitted or HEAD~1 diff found."
    except Exception:
        return "Initial commit - no prior git diff available."


async def analyze_with_ai(service: str, trace_id: str, error_detail: str, git_diff: str) -> dict:
    suspected_file = resolve_suspected_file(service, error_detail)
    suggested_fix = build_suggested_fix(service, suspected_file, error_detail)
    api_key = os.getenv("GEMINI_API_KEY")

    if api_key:
        try:
            from google import genai
            client = genai.Client(api_key=api_key)
            prompt = (
                f"You are an SRE Incident Root-Cause Analyzer.\n"
                f"Service: {service}\n"
                f"Trace ID: {trace_id}\n"
                f"Error: {error_detail}\n"
                f"Primary Suspected File: {suspected_file}\n"
                f"Known Service Files: {json.dumps(SERVICE_FILE_MAP)}\n"
                f"Recent Git Diff:\n{git_diff}\n"
                f"Diagnose the exact root cause, pick the most accurate suspected_file, and give a concise fix."
            )
            response = await asyncio.to_thread(
                client.models.generate_content,
                model="gemini-2.0-flash",
                contents=prompt,
                config={
                    "response_mime_type": "application/json",
                    "response_schema": IncidentReport,
                },
            )
            parsed = json.loads(response.text)
            parsed["suspected_file"] = parsed.get("suspected_file") or suspected_file
            parsed["suggested_fix"] = parsed.get("suggested_fix") or suggested_fix
            return parsed
        except Exception:
            return {
                "root_cause": f"Upstream failure on '{service}' ({error_detail}). Circuit tripped due to repeated upstream 5xx responses.",
                "suspected_file": suspected_file,
                "severity": "HIGH",
                "suggested_fix": suggested_fix,
            }

    return {
        "root_cause": f"Repeated upstream errors detected on '{service}' ({error_detail}). Circuit tripped to prevent cascading failure.",
        "suspected_file": suspected_file,
        "severity": "CRITICAL",
        "suggested_fix": suggested_fix,
    }


async def listen_incident_stream(redis_client):
    last_id = "0-0"
    while True:
        try:
            events = await redis_client.xread({"incident_stream": last_id}, block=1000, count=10)
            if not events:
                continue
            for _, messages in events:
                for msg_id, data in messages:
                    last_id = msg_id
                    git_diff = get_recent_git_diff()
                    diagnosis = await analyze_with_ai(
                        service=data.get("service", "unknown"),
                        trace_id=data.get("trace_id", "none"),
                        error_detail=data.get("error", ""),
                        git_diff=git_diff,
                    )
                    report = {
                        "incident_id": msg_id,
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "service": data.get("service"),
                        "trace_id": data.get("trace_id"),
                        "raw_error": data.get("error"),
                        **diagnosis,
                    }
                    await redis_client.lpush("incident_reports", json.dumps(report))
        except asyncio.CancelledError:
            break
        except Exception:
            await asyncio.sleep(1)
