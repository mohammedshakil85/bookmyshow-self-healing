import asyncio
import unittest
from gateway.circuit_breaker import CircuitBreaker


class BrokenRedis:
    async def get(self, key):
        raise ConnectionError("redis down")

    async def set(self, key, value, ex=None):
        raise ConnectionError("redis down")

    async def delete(self, key):
        raise ConnectionError("redis down")

    async def incr(self, key):
        raise ConnectionError("redis down")

    async def xadd(self, stream, payload):
        raise ConnectionError("redis down")


class TestChaos(unittest.TestCase):
    def test_redis_fallback_no_crash(self):
        async def _run():
            cb = CircuitBreaker(BrokenRedis(), failure_threshold=2, recovery_timeout=5)
            self.assertTrue(await cb.can_execute("threadwear"))
            await cb.record_failure("threadwear", "t-1", "504 timeout")
            await cb.record_failure("threadwear", "t-2", "502 unreachable")
            self.assertTrue(cb.redis_degraded)
            self.assertEqual(await cb.get_state("threadwear"), "OPEN")
            self.assertFalse(await cb.can_execute("threadwear"))
            self.assertEqual(len(cb.get_local_incidents()), 1)

        asyncio.run(_run())


if __name__ == "__main__":
    unittest.main()
