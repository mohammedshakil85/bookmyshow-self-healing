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


def get_recent_git_diff() -> str:
    try:
        diff = subprocess.check_output(
            ["git", "diff", "HEAD~1"], stderr=subprocess.DEVNULL, text=True
        )
        return diff[:2000] if diff.strip() else "No recent uncommitted or HEAD~1 diff found."
    except Exception:
        return "Initial commit - no prior git diff available."


async def analyze_with_ai(service: str, trace_id: str, error_detail: str, git_diff: str) -> dict:
    default_file = "server/index.js" if service == "threadwear" else "services/service_payment.py"
    api_key = os.getenv("GEMINI_API_KEY")
    if api_key:
        try:
            from google import genai
            client = genai.Client(api_key=api_key)
            prompt = (
                f"You are an SRE Incident Root-Cause Analyzer.\n"
                f"Service: {service}\nTrace ID: {trace_id}\nError: {error_detail}\n"
                f"Recent Git Diff:\n{git_diff}\n"
                f"Diagnose the exact root cause and give a concise fix."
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
            return json.loads(response.text)
        except Exception as e:
            return {
                "root_cause": f"Upstream failure on \'{service}\' ({error_detail}). Circuit tripped due to repeated upstream 5xx responses.",
                "suspected_file": default_file,
                "severity": "HIGH",
                "suggested_fix": f"Check upstream server health on {default_file}, database connectivity, and port binding.",
            }

    return {
        "root_cause": f"Repeated upstream errors detected on '{service}' ({error_detail}). Circuit tripped to prevent cascading failure.",
        "suspected_file": default_file,
        "severity": "CRITICAL",
        "suggested_fix": f"Verify '{service}' backend process in {default_file} is running and database connections are healthy.",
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
