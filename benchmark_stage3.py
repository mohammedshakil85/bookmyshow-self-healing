import asyncio
import json
import math
import time
import uuid
import httpx

BASE_URL = "https://bookmyshow-self-healing.onrender.com"
HOLD_PATH = "/bms_booking/api/seats/hold"
MOVIES_PATH = "/bms_booking/api/movies"


def percentile(values, p):
    if not values:
        return 0.0
    s = sorted(values)
    idx = max(0, min(len(s) - 1, math.ceil(p * len(s)) - 1))
    return round(s[idx], 2)


async def get_movie_id(client):
    try:
        r = await client.get(f"{BASE_URL}{MOVIES_PATH}", timeout=15.0)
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


async def run_trial(trial_num: int, total_reqs: int = 200, concurrency: int = 25):
    sem = asyncio.Semaphore(concurrency)
    latencies = []
    statuses = {}

    async with httpx.AsyncClient(timeout=20.0) as client:
        movie_id = await get_movie_id(client)
        hot_seats = [f"H{trial_num}A", f"H{trial_num}B", f"H{trial_num}C"]

        async def worker(i: int):
            async with sem:
                seat = hot_seats[i % len(hot_seats)] if i % 2 == 0 else f"S{trial_num}_{i}_{uuid.uuid4().hex[:3].upper()}"
                payload = {
                    "movieId": movie_id,
                    "seats": [seat],
                    "userId": f"load_u_{i % 30}",
                    "userName": f"User{i % 30}",
                    "idempotencyKey": f"bench-{trial_num}-{i}-{uuid.uuid4().hex[:6]}",
                }
                t0 = time.perf_counter()
                try:
                    resp = await client.post(f"{BASE_URL}{HOLD_PATH}", json=payload)
                    code = str(resp.status_code)
                except Exception as exc:
                    code = f"ERR_{type(exc).__name__}"
                dt_ms = (time.perf_counter() - t0) * 1000.0
                latencies.append(dt_ms)
                statuses[code] = statuses.get(code, 0) + 1

        start = time.perf_counter()
        await asyncio.gather(*(worker(i) for i in range(total_reqs)))
        elapsed = time.perf_counter() - start

        r_booking = await client.get(f"{BASE_URL}/admin/status", params={"service": "bms_booking"})
        r_payment = await client.get(f"{BASE_URL}/admin/status", params={"service": "bms_payment"})
        st_booking = r_booking.json() if r_booking.status_code == 200 else {}
        st_payment = r_payment.json() if r_payment.status_code == 200 else {}

    return {
        "trial": trial_num,
        "requests": total_reqs,
        "concurrency": concurrency,
        "duration_sec": round(elapsed, 2),
        "rps": round(total_reqs / elapsed, 2) if elapsed > 0 else 0,
        "p50_ms": percentile(latencies, 0.50),
        "p95_ms": percentile(latencies, 0.95),
        "p99_ms": percentile(latencies, 0.99),
        "statuses": statuses,
        "booking_circuit": st_booking.get("circuit_state"),
        "payment_circuit": st_payment.get("circuit_state"),
    }


async def main():
    results = []
    for t in (1, 2):
        res = await run_trial(t, total_reqs=200, concurrency=25)
        results.append(res)
        print(f"Trial {t}: rps={res['rps']} | p50={res['p50_ms']}ms | p95={res['p95_ms']}ms | p99={res['p99_ms']}ms | statuses={res['statuses']}")

    with open("benchmark_results.json", "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print("Saved benchmark_results.json")


if __name__ == "__main__":
    asyncio.run(main())
