import asyncio
import json
import time
import uuid
import httpx

BASE_URL = "https://bookmyshow-self-healing.onrender.com"
HOLD_PATH = "/bms_booking/api/seats/hold"
MOVIES_PATH = "/bms_booking/api/movies"
TOTAL_USERS = 1000
CONCURRENCY = 200


def percentile(values, p):
    if not values:
        return 0.0
    s = sorted(values)
    idx = int(round((p / 100.0) * (len(s) - 1)))
    return round(s[idx], 2)


async def fetch_movie_id(client: httpx.AsyncClient) -> str:
    try:
        r = await client.get(f"{BASE_URL}{MOVIES_PATH}", timeout=20.0)
        if r.status_code == 200:
            data = r.json()
            items = data.get("movies", data) if isinstance(data, dict) else data
            if isinstance(items, list) and items:
                mid = items[0].get("_id") or items[0].get("id")
                if mid:
                    return str(mid)
    except Exception:
        pass
    return "6b196be0ba3332f351e54ab7"


async def one_user(i: int, client: httpx.AsyncClient, movie_id: str, sem: asyncio.Semaphore):
    async with sem:
        seat = f"L{i}"
        key = f"load1k-{i}-{uuid.uuid4().hex[:6]}"
        payload = {
            "movieId": movie_id,
            "seats": [seat],
            "userId": f"user_{i}",
            "userName": f"LoadUser{i}",
            "idempotencyKey": key,
        }
        t0 = time.perf_counter()
        try:
            r = await client.post(
                f"{BASE_URL}{HOLD_PATH}",
                json=payload,
                headers={"Idempotency-Key": key},
            )
            ms = (time.perf_counter() - t0) * 1000.0
            return str(r.status_code), ms
        except Exception as e:
            ms = (time.perf_counter() - t0) * 1000.0
            return f"ERR:{type(e).__name__}", ms


async def main():
    print("Starting 1000-user load test...", flush=True)
    limits = httpx.Limits(max_connections=CONCURRENCY, max_keepalive_connections=100)
    timeout = httpx.Timeout(30.0, connect=20.0)
    async with httpx.AsyncClient(limits=limits, timeout=timeout) as client:
        movie_id = await fetch_movie_id(client)
        sem = asyncio.Semaphore(CONCURRENCY)
        start = time.perf_counter()
        results = await asyncio.gather(*[one_user(i, client, movie_id, sem) for i in range(TOTAL_USERS)])
        elapsed = time.perf_counter() - start

        admin_status = None
        admin_traffic_count = None
        try:
            st_r = await client.get(f"{BASE_URL}/admin/status", params={"service": "bms_booking"}, timeout=15.0)
            if st_r.status_code == 200:
                admin_status = st_r.json()
        except Exception:
            pass
        try:
            tr_r = await client.get(f"{BASE_URL}/admin/traffic", timeout=15.0)
            if tr_r.status_code == 200:
                tr_data = tr_r.json()
                if isinstance(tr_data, list):
                    admin_traffic_count = len(tr_data)
                elif isinstance(tr_data, dict):
                    admin_traffic_count = len(tr_data.get("logs", tr_data.get("traffic", [])))
        except Exception:
            pass

    statuses = {}
    latencies = []
    for st, ms in results:
        statuses[st] = statuses.get(st, 0) + 1
        latencies.append(ms)

    summary = {
        "total_users": TOTAL_USERS,
        "concurrency": CONCURRENCY,
        "elapsed_sec": round(elapsed, 2),
        "throughput_rps": round(TOTAL_USERS / elapsed, 2) if elapsed > 0 else 0.0,
        "p50_ms": percentile(latencies, 50),
        "p95_ms": percentile(latencies, 95),
        "p99_ms": percentile(latencies, 99),
        "statuses": statuses,
        "post_load_admin_status": admin_status,
        "post_load_traffic_entries": admin_traffic_count,
    }
    with open("benchmark_1000_results.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
    print(json.dumps(summary, indent=2), flush=True)


if __name__ == "__main__":
    asyncio.run(main())
