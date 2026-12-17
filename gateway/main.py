import asyncio
import json
import time
import uuid
from datetime import datetime, timezone
from contextlib import asynccontextmanager
from pathlib import Path
import httpx
import os
import fakeredis.aioredis as fakeredis
import redis.asyncio as aioredis
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from gateway.rate_limiter import RateLimiter
from gateway.circuit_breaker import CircuitBreaker
from gateway.rca_engine import listen_incident_stream

ROUTES = {
    "payment": "http://127.0.0.1:8001",
    "threadwear": "http://127.0.0.1:5000",
    "bms_booking": "http://127.0.0.1:5001",
    "bms_payment": "http://127.0.0.1:5002",
}
HEALTH_PATHS = {
    "bms_booking": "/api/health",
    "bms_payment": "/api/health",
    "threadwear": "/api/products",
    "payment": "/health",
}
DASHBOARD_FILE = Path(__file__).parent / "dashboard.html"


async def auto_heal_watchdog(app: FastAPI):
    while True:
        await asyncio.sleep(2)
        for svc, base_url in ROUTES.items():
            state = await app.state.redis.get(f"cb:{svc}:state")
            ttl = await app.state.redis.ttl(f"cb:{svc}:state")
            if state == "OPEN" and ttl <= 0:
                await app.state.redis.set(f"cb:{svc}:state", "HALF_OPEN")
                try:
                    probe = await app.state.client.get(f"{base_url}{HEALTH_PATHS.get(svc, '/')}")
                    if probe.status_code < 500:
                        await app.state.cb.record_success(svc)
                    else:
                        await app.state.redis.set(f"cb:{svc}:state", "OPEN", ex=5)
                except Exception:
                    await app.state.redis.set(f"cb:{svc}:state", "OPEN", ex=5)


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.client = httpx.AsyncClient(
        timeout=httpx.Timeout(6.0, connect=3.0),
        limits=httpx.Limits(max_connections=200, max_keepalive_connections=50),
    )
    redis_url = os.getenv("REDIS_URL", "").strip()
    if redis_url:
        app.state.redis = aioredis.from_url(redis_url, decode_responses=True)
    else:
        app.state.redis = fakeredis.FakeRedis(decode_responses=True)
    app.state.limiter = RateLimiter(app.state.redis)
    app.state.cb = CircuitBreaker(app.state.redis, failure_threshold=3, recovery_timeout=5)
    app.state.rca_task = asyncio.create_task(listen_incident_stream(app.state.redis))
    app.state.heal_task = asyncio.create_task(auto_heal_watchdog(app))
    app.state.upstream_sem = asyncio.Semaphore(50)
    yield
    app.state.rca_task.cancel()
    app.state.heal_task.cancel()
    await app.state.client.aclose()
    await app.state.redis.aclose()


app = FastAPI(lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


async def push_traffic_log(redis_client, service: str, method: str, path: str, status: int, latency_ms: float, preview: str):
    entry = {
        "id": str(uuid.uuid4())[:8],
        "service": service,
        "method": method,
        "path": f"/{path}",
        "status": status,
        "latency_ms": latency_ms,
        "preview": preview[:90],
        "time": datetime.now(timezone.utc).isoformat(),
    }
    await redis_client.lpush("traffic_logs", json.dumps(entry))
    await redis_client.ltrim("traffic_logs", 0, 39)


@app.get("/dashboard")
async def serve_dashboard():
    return FileResponse(DASHBOARD_FILE)


@app.get("/admin/status")
async def gateway_status(service: str = "threadwear"):
    target = service if service in ROUTES else "threadwear"
    state = await app.state.cb.get_state(target)
    failures = await app.state.redis.get(f"cb:{target}:failures") or "0"
    ttl = await app.state.redis.ttl(f"cb:{target}:state")
    return {
        "service": target,
        "circuit_state": state,
        "failures": int(failures),
        "retry_after_sec": max(ttl, 0),
    }


@app.get("/admin/traffic")
async def get_traffic(service: str = ""):
    raw_items = await app.state.redis.lrange("traffic_logs", 0, 29)
    logs = [json.loads(item) for item in raw_items]
    if service:
        logs = [item for item in logs if item.get("service") == service]
    return {"logs": logs}


@app.get("/admin/incidents")
async def get_incidents():
    raw_items = await app.state.redis.lrange("incident_reports", 0, 19)
    return {"incidents": [json.loads(item) for item in raw_items]}


@app.api_route("/{service}/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def proxy(service: str, path: str, request: Request):
    if service not in ROUTES:
        return Response('{"error":"Service not found"}', status_code=404, media_type="application/json")

    trace_id = str(uuid.uuid4())
    client_ip = request.client.host if request.client else "127.0.0.1"
    start = time.perf_counter()
    is_chaos_control = "api/chaos" in path

    if not is_chaos_control and not await app.state.limiter.is_allowed(client_ip, limit=120, window_ms=10000):
        lat = round((time.perf_counter() - start) * 1000, 2)
        await push_traffic_log(app.state.redis, service, request.method, path, 429, lat, "Too Many Requests (Rate Limit Exceeded)")
        return Response(
            f'{{"error":"Too Many Requests (Rate Limit Exceeded)","trace_id":"{trace_id}"}}',
            status_code=429,
            media_type="application/json",
        )

    if not is_chaos_control and not await app.state.cb.can_execute(service):
        lat = round((time.perf_counter() - start) * 1000, 2)
        await push_traffic_log(app.state.redis, service, request.method, path, 503, lat, "Circuit Breaker OPEN - Failing fast")
        return Response(
            f'{{"error":"Circuit Breaker OPEN - Failing fast to protect system","trace_id":"{trace_id}"}}',
            status_code=503,
            media_type="application/json",
        )

    headers = dict(request.headers)
    headers.pop("host", None)
    headers["X-Request-ID"] = trace_id

    try:
        body_bytes = await request.body()
        try:
            await asyncio.wait_for(app.state.upstream_sem.acquire(), timeout=1.5)
        except asyncio.TimeoutError:
            lat = round((time.perf_counter() - start) * 1000, 2)
            await push_traffic_log(app.state.redis, service, request.method, path, 503, lat, "Upstream queue full - load shed")
            return Response(
                f'{{"error":"Upstream queue saturated - load shed","trace_id":"{trace_id}"}}',
                status_code=503,
                media_type="application/json",
            )
        try:
            resp = await app.state.client.request(
                method=request.method,
                url=f"{ROUTES[service]}/{path}",
                headers=headers,
                params=request.query_params,
                content=body_bytes,
            )
        finally:
            app.state.upstream_sem.release()
    except httpx.TimeoutException as exc:
        lat = round((time.perf_counter() - start) * 1000, 2)
        await app.state.cb.record_failure(service, trace_id, str(exc))
        await push_traffic_log(app.state.redis, service, request.method, path, 504, lat, f"Upstream timeout: {exc}")
        return Response(
            f'{{"error":"Upstream timeout","trace_id":"{trace_id}","detail":"{exc}"}}',
            status_code=504,
            media_type="application/json",
        )
    except httpx.RequestError as exc:
        lat = round((time.perf_counter() - start) * 1000, 2)
        await app.state.cb.record_failure(service, trace_id, str(exc))
        await push_traffic_log(app.state.redis, service, request.method, path, 502, lat, f"Upstream unreachable: {exc}")
        return Response(
            f'{{"error":"Upstream unreachable","trace_id":"{trace_id}","detail":"{exc}"}}',
            status_code=502,
            media_type="application/json",
        )

    if is_chaos_control and path.endswith("false") and resp.status_code < 400:
        await app.state.cb.record_success(service)
        await app.state.redis.delete(f"cb:{service}:failures")
        await app.state.redis.set(f"cb:{service}:state", "CLOSED")
    elif resp.status_code >= 500:
        await app.state.cb.record_failure(service, trace_id, resp.text)
    else:
        await app.state.cb.record_success(service)

    latency = round((time.perf_counter() - start) * 1000, 2)
    await push_traffic_log(app.state.redis, service, request.method, path, resp.status_code, latency, resp.text or "OK")

    out_headers = dict(resp.headers)
    out_headers["X-Request-ID"] = trace_id
    out_headers["X-Gateway-Latency-Ms"] = str(latency)
    return Response(content=resp.content, status_code=resp.status_code, headers=out_headers)