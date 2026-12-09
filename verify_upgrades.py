import asyncio
import time
from unittest.mock import AsyncMock
from gateway.circuit_breaker import CircuitBreaker


class FakeRedis:
    def __init__(self):
        self.kv = {}
        self.streams = []

    async def get(self, key):
        return self.kv.get(key)

    async def set(self, key, val, ex=None):
        self.kv[key] = str(val)

    async def delete(self, key):
        self.kv.pop(key, None)

    async def incr(self, key):
        cur = int(self.kv.get(key, 0)) + 1
        self.kv[key] = str(cur)
        return cur

    async def xadd(self, stream, payload):
        self.streams.append((stream, payload))


async def test_cb_transitions():
    r = FakeRedis()
    cb = CircuitBreaker(r, failure_threshold=2, recovery_timeout=1, half_open_max_probes=1)

    assert await cb.get_state("booking") == "CLOSED"
    assert await cb.can_execute("booking") is True

    await cb.record_failure("booking", "t1", "timeout")
    assert await cb.get_state("booking") == "CLOSED"

    await cb.record_failure("booking", "t2", "500")
    assert await cb.get_state("booking") == "OPEN"
    assert await cb.can_execute("booking") is False

    time.sleep(1.1)
    assert await cb.get_state("booking") == "HALF_OPEN"
    assert await cb.can_execute("booking") is True
    assert await cb.can_execute("booking") is False

    await cb.record_success("booking")
    assert await cb.get_state("booking") == "CLOSED"
    assert await cb.can_execute("booking") is True
    print("PASS: CircuitBreaker CLOSED -> OPEN -> HALF_OPEN -> CLOSED")


if __name__ == "__main__":
    asyncio.run(test_cb_transitions())
