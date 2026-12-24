import hashlib
from contextlib import suppress
from fastapi import Header, HTTPException
import hmac
import asyncio
import json
import os
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
import fakeredis.aioredis as fakeredis
import httpx
import redis.asyncio as aioredis
from fastapi import Depends, FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse
from gateway.circuit_breaker import CircuitBreaker
from gateway.config_loader import load_routes
from gateway.rate_limiter import RateLimiter
from gateway.rca_engine import listen_incident_stream

ROUTES_FILE = Path(__file__).parent.parent / "routes.yaml"
ROUTE_CONFIG = load_routes(ROUTES_FILE)
ROUTES = {svc: cfg["upstream_url"] for svc, cfg in ROUTE_CONFIG.items()}
HEALTH_PATHS = {svc: cfg.get("health_path", "/") for svc, cfg in ROUTE_CONFIG.items()}
DASHBOARD_FILE = Path(__file__).parent / "dashboard.html"

METRICS = {
    "requests_total": {},
    "latency_sum_ms": {},
    "latency_count": {},
    "latency_samples": {},
}
P95_TRIP_MS = 2500.0


def _record_metric(service: str, status: int, latency_ms: float):
    key = (service, status)
    METRICS["requests_total"][key] = METRICS["requests_total"].get(key, 0) + 1
    METRICS["latency_sum_ms"][service] = METRICS["latency_sum_ms"].get(service, 0.0) + latency_ms
    METRICS["latency_count"][service] = METRICS["latency_count"].get(service, 0) + 1
    samples = METRICS["latency_samples"].setdefault(service, [])
    samples.append(latency_ms)
    if len(samples) > 100:
        del samples[:-100]


async def auto_heal_watchdog(app: FastAPI):
    while True:
        await asyncio.sleep(2)
        for svc, base_url in list(ROUTES.items()):
            try:
                state = await app.state.redis.get(f"cb:{svc}:state")
                ttl = await app.state.redis.ttl(f"cb:{svc}:state")
            except Exception:
                state = await app.state.cb.get_state(svc)
                ttl = -1
            if state == "OPEN" and ttl <= 0:
                import time
                now = time.time()
                try:
                    await app.state.redis.set(f"cb:{svc}:state", "HALF_OPEN")
                except Exception:
                    pass
                try:
                    probe = await app.state.client.get(f"{base_url}{HEALTH_PATHS.get(svc, '/')}")
                    ok = probe.status_code < 500
                except Exception:
                    ok = False
                if ok:
                    await app.state.cb.record_success(svc)
                    await app.state.cb.record_success(svc)
                else:
                    mem = app.state.cb._mem_service(svc)
                    mem["state"] = "OPEN"
                    mem["opened_at"] = now
                    mem["half_open_successes"] = 0
                    try:
                        await app.state.redis.set(f"cb:{svc}:state", "OPEN", ex=5)
                        await app.state.redis.set(f"cb:{svc}:opened_at", str(now))
                        await app.state.redis.delete(f"cb:{svc}:half_open_probes")
                    except Exception:
                        pass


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



if os.getenv("ENV", "").lower() == "production" and not os.getenv("ADMIN_API_KEY", "").strip():
    raise RuntimeError("ADMIN_API_KEY must be set when ENV=production")

app = FastAPI(lifespan=lifespan)

_allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "").strip()
ALLOWED_ORIGINS = [
    o.strip() for o in _allowed_origins_env.split(",") if o.strip()
] or [
    "https://bookmyshow-self-healing.vercel.app",
    "http://localhost:3000",
    "http://localhost:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Admin-Key", "X-Request-ID"],
)


async def push_traffic_log(redis_client, service: str, method: str, path: str, status: int, latency_ms: float, preview: str):
    _record_metric(service, status, latency_ms)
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
    try:
        await redis_client.lpush("traffic_logs", json.dumps(entry))
        await redis_client.ltrim("traffic_logs", 0, 39)
    except Exception:
        pass


@app.get("/dashboard")
async def serve_dashboard():
    return FileResponse(DASHBOARD_FILE)


def _require_admin_key(x_admin_key: str | None = Header(default=None, alias="X-Admin-Key")):
    expected = os.getenv("ADMIN_API_KEY", "").strip()
    if not expected:
        return
    if not x_admin_key or not hmac.compare_digest(x_admin_key, expected):
        raise HTTPException(status_code=401, detail="Unauthorized admin action")




async def _enforce_admin_rate_limit(request: Request):
    limiter = getattr(request.app.state, "limiter", None)
    if limiter is None:
        return
    admin_key = request.headers.get("X-Admin-Key", "").strip()
    client_ip = request.client.host if request.client else "unknown"
    bucket = f"admin:{hashlib.sha256(admin_key.encode()).hexdigest()[:12]}" if admin_key else f"admin:ip:{client_ip}"
    try:
        allowed = await limiter.is_allowed(bucket, limit=15, window_ms=10000)
    except Exception:
        allowed = True
    if not allowed:
        raise HTTPException(
            status_code=429,
            detail="Admin rate limit exceeded",
            headers={"Retry-After": "10"},
        )

@app.middleware("http")
async def request_context_middleware(request: Request, call_next):
    import json, time, uuid
    req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    start_t = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = round((time.perf_counter() - start_t) * 1000, 2)
    response.headers["X-Request-ID"] = req_id
    print(json.dumps({
        "event": "http_request",
        "request_id": req_id,
        "method": request.method,
        "path": request.url.path,
        "status": response.status_code,
        "latency_ms": elapsed_ms,
    }))
    return response

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}


@app.get("/readyz")
async def readyz():
    redis_ok = True
    try:
        if "redis_client" in globals() and redis_client is not None:
            await redis_client.ping()
    except Exception:
        redis_ok = False
    status_code = 200 if redis_ok else 503
    return Response(
        content='{"status":"ready"}' if redis_ok else '{"status":"degraded","redis":false}',
        status_code=status_code,
        media_type="application/json",
    )

@app.post("/admin/reload", dependencies=[Depends(_require_admin_key), Depends(_enforce_admin_rate_limit)])
async def reload_routes():
    global ROUTE_CONFIG, ROUTES, HEALTH_PATHS
    ROUTE_CONFIG = load_routes(ROUTES_FILE)
    ROUTES = {svc: cfg["upstream_url"] for svc, cfg in ROUTE_CONFIG.items()}
    HEALTH_PATHS = {svc: cfg.get("health_path", "/") for svc, cfg in ROUTE_CONFIG.items()}
    return {"reloaded": True, "services": list(ROUTES.keys())}


@app.get("/metrics")
async def prometheus_metrics():
    lines = [
        "# HELP gateway_requests_total Total proxied requests by service and status",
        "# TYPE gateway_requests_total counter",
    ]
    for (svc, status), count in sorted(METRICS["requests_total"].items()):
        lines.append(f'gateway_requests_total{{service="{svc}",status="{status}"}} {count}')

    lines.extend([
        "# HELP gateway_latency_avg_ms Average request latency in milliseconds",
        "# TYPE gateway_latency_avg_ms gauge",
    ])
    for svc, total_ms in sorted(METRICS["latency_sum_ms"].items()):
        cnt = max(METRICS["latency_count"].get(svc, 1), 1)
        lines.append(f'gateway_latency_avg_ms{{service="{svc}"}} {round(total_ms / cnt, 2)}')

    lines.extend([
        "# HELP gateway_circuit_state Circuit breaker state (0=CLOSED, 1=OPEN, 2=HALF_OPEN)",
        "# TYPE gateway_circuit_state gauge",
    ])
    state_map = {"CLOSED": 0, "OPEN": 1, "HALF_OPEN": 2}
    for svc in sorted(ROUTES.keys()):
        st = await app.state.cb.get_state(svc)
        lines.append(f'gateway_circuit_state{{service="{svc}"}} {state_map.get(st, 0)}')

    return PlainTextResponse("\n".join(lines) + "\n", media_type="text/plain; version=0.0.4")


@app.get("/admin/status", dependencies=[Depends(_enforce_admin_rate_limit)])
async def gateway_status(service: str = "threadwear"):
    target = service if service in ROUTES else "threadwear"
    state = await app.state.cb.get_state(target)
    try:
        failures = int(await app.state.redis.get(f"cb:{target}:failures") or "0")
        ttl = int(await app.state.redis.ttl(f"cb:{target}:state"))
    except Exception:
        failures = int(app.state.cb._mem_service(target)["failures"])
        ttl = -1
    return {
        "service": target,
        "circuit_state": state,
        "failures": failures,
        "retry_after_sec": max(ttl, 0),
        "redis_degraded": app.state.cb.redis_degraded,
    }


@app.get("/admin/traffic", dependencies=[Depends(_enforce_admin_rate_limit)])
async def get_traffic(service: str = ""):
    try:
        raw_items = await app.state.redis.lrange("traffic_logs", 0, 29)
        logs = [json.loads(item) for item in raw_items]
    except Exception:
        logs = []
    if service:
        logs = [item for item in logs if item.get("service") == service]
    return {"logs": logs}


@app.get("/admin/incidents", dependencies=[Depends(_enforce_admin_rate_limit)])
async def get_incidents():
    try:
        raw_items = await app.state.redis.lrange("incident_reports", 0, 19)
        items = [json.loads(item) for item in raw_items]
    except Exception:
        items = []
    local_items = app.state.cb.get_local_incidents()
    return {"incidents": items, "fallback_incidents": local_items}


@app.api_route("/{service}/{path:path}", methods=["GET", "POST", "PUT", "DELETE"])
async def proxy(service: str, path: str, request: Request):
    if service not in ROUTES:
        return Response('{"error":"Service not found"}', status_code=404, media_type="application/json")

    trace_id = request.headers.get("x-request-id") or str(uuid.uuid4())
    client_ip = request.client.host if request.client else "127.0.0.1"
    start = time.perf_counter()
    is_chaos_control = "api/chaos" in path

    try:
        allowed = await app.state.limiter.is_allowed(client_ip, limit=120, window_ms=10000)
    except Exception:
        allowed = True

    if not is_chaos_control and not allowed:
        lat = round((time.perf_counter() - start) * 1000, 2)
        await push_traffic_log(app.state.redis, service, request.method, path, 429, lat, "Too Many Requests (Rate Limit Exceeded)")
        return Response(
            f'{{"error":"Too Many Requests (Rate Limit Exceeded)","trace_id":"{trace_id}"}}',
            status_code=429,
            media_type="application/json",
            headers={"X-Request-ID": trace_id},
        )

    if not is_chaos_control and not await app.state.cb.can_execute(service):
        lat = round((time.perf_counter() - start) * 1000, 2)
        await push_traffic_log(app.state.redis, service, request.method, path, 503, lat, "Circuit Breaker OPEN - Failing fast")
        return Response(
            f'{{"error":"Circuit Breaker OPEN - Failing fast to protect system","trace_id":"{trace_id}"}}',
            status_code=503,
            media_type="application/json",
            headers={"X-Request-ID": trace_id, "Retry-After": "5", "X-Circuit-State": "OPEN"},
        )

    headers = dict(request.headers)
    headers.pop("host", None)
    headers["X-Request-ID"] = trace_id

    route_cfg = ROUTE_CONFIG.get(service, {})
    req_timeout = float(route_cfg.get("timeout_ms", 6000)) / 1000.0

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
                headers={"X-Request-ID": trace_id},
            )
        try:
            resp = await app.state.client.request(
                method=request.method,
                url=f"{ROUTES[service]}/{path}",
                headers=headers,
                params=request.query_params,
                content=body_bytes,
                timeout=req_timeout,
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
            headers={"X-Request-ID": trace_id},
        )
    except httpx.RequestError as exc:
        lat = round((time.perf_counter() - start) * 1000, 2)
        await app.state.cb.record_failure(service, trace_id, str(exc))
        await push_traffic_log(app.state.redis, service, request.method, path, 502, lat, f"Upstream unreachable: {exc}")
        return Response(
            f'{{"error":"Upstream unreachable","trace_id":"{trace_id}","detail":"{exc}"}}',
            status_code=502,
            media_type="application/json",
            headers={"X-Request-ID": trace_id},
        )

    if is_chaos_control and path.endswith("false") and resp.status_code < 400:
        await app.state.cb.record_success(service)
        try:
            await app.state.redis.delete(f"cb:{service}:failures")
            await app.state.redis.set(f"cb:{service}:state", "CLOSED")
        except Exception:
            pass
    elif resp.status_code >= 500:
        await app.state.cb.record_failure(service, trace_id, resp.text)
    else:
        lat_check = (time.perf_counter() - start) * 1000
        samples = METRICS["latency_samples"].get(service, [])
        p95 = sorted(samples)[int(0.95 * (len(samples) - 1))] if len(samples) >= 20 else lat_check
        if not is_chaos_control and p95 > P95_TRIP_MS and lat_check > P95_TRIP_MS:
            await app.state.cb.record_failure(service, trace_id, f"p95 latency breach: {round(p95, 1)}ms")
        else:
            await app.state.cb.record_success(service)

    latency = round((time.perf_counter() - start) * 1000, 2)
    await push_traffic_log(app.state.redis, service, request.method, path, resp.status_code, latency, resp.text or "OK")

    out_headers = {
        k: v
        for k, v in resp.headers.items()
        if k.lower() not in {"content-length", "transfer-encoding", "connection"}
    }
    out_headers["X-Request-ID"] = trace_id
    out_headers["X-Gateway-Latency-Ms"] = str(latency)
    print(f'{{"event":"proxy","service":"{service}","method":"{request.method}","status":{resp.status_code},"latency_ms":{latency},"trace_id":"{trace_id}"}}')
    return Response(content=resp.content, status_code=resp.status_code, headers=out_headers)
