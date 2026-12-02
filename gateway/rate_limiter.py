import time
import uuid

class RateLimiter:
    def __init__(self, redis_client):
        self.redis = redis_client

    async def is_allowed(self, client_ip: str, limit: int = 5, window_ms: int = 10000) -> bool:
        key = f"rl:{client_ip}"
        now_ms = int(time.time() * 1000)
        window_start = now_ms - window_ms

        await self.redis.zremrangebyscore(key, 0, window_start)
        current_count = await self.redis.zcard(key)

        if current_count < limit:
            await self.redis.zadd(key, {f"{now_ms}-{uuid.uuid4()}": now_ms})
            await self.redis.pexpire(key, window_ms)
            return True
        return False
