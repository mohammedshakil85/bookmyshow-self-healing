import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

import fakeredis.aioredis
from gateway.circuit_breaker import CircuitBreaker

async def run():
    r = fakeredis.aioredis.FakeRedis(decode_responses=True)
    cb = CircuitBreaker(r, failure_threshold=3, recovery_timeout=1)
    svc = "bms_payment"

    assert await cb.get_state(svc) == "CLOSED"

    for i in range(3):
        await cb.record_failure(svc, f"smoke-trace-{i}", "503 upstream timeout")
    assert await cb.get_state(svc) == "OPEN"

    await asyncio.sleep(1.1)
    assert await cb.get_state(svc) == "HALF_OPEN"

    await cb.record_success(svc)
    await cb.record_success(svc)
    assert await cb.get_state(svc) == "CLOSED"
    print("ALL CIRCUIT BREAKER STATE TRANSITIONS PASSED")

asyncio.run(run())
