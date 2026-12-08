import time

class CircuitBreaker:
    def __init__(self, redis_client, failure_threshold: int = 3, recovery_timeout: int = 5):
        self.redis = redis_client
        self.threshold = failure_threshold
        self.timeout = recovery_timeout

    async def can_execute(self, service: str) -> bool:
        state = await self.redis.get(f"cb:{service}:state")
        return state != "OPEN"

    async def record_success(self, service: str):
        state = await self.redis.get(f"cb:{service}:state")
        if state == "OPEN":
            return
        await self.redis.delete(f"cb:{service}:failures")
        await self.redis.set(f"cb:{service}:state", "CLOSED")

    async def record_failure(self, service: str, trace_id: str, error_detail: str):
        failures = await self.redis.incr(f"cb:{service}:failures")
        if failures >= self.threshold:
            already_open = await self.redis.get(f"cb:{service}:state")
            if already_open != "OPEN":
                await self.redis.set(f"cb:{service}:state", "OPEN", ex=self.timeout)
                await self.redis.xadd("incident_stream", {
                    "service": service,
                    "trace_id": trace_id,
                    "error": error_detail,
                    "timestamp": str(int(time.time()))
                })
