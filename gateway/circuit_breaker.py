import time


class CircuitBreaker:
    def __init__(
        self,
        redis_client,
        failure_threshold: int = 3,
        recovery_timeout: int = 5,
        half_open_max_probes: int = 1,
    ):
        self.redis = redis_client
        self.threshold = failure_threshold
        self.timeout = recovery_timeout
        self.half_open_max_probes = half_open_max_probes

    async def get_state(self, service: str) -> str:
        raw_state = await self.redis.get(f"cb:{service}:state")
        if isinstance(raw_state, bytes):
            raw_state = raw_state.decode("utf-8")

        if raw_state == "OPEN":
            opened_at_raw = await self.redis.get(f"cb:{service}:opened_at")
            if isinstance(opened_at_raw, bytes):
                opened_at_raw = opened_at_raw.decode("utf-8")
            opened_at = float(opened_at_raw or 0)
            if (time.time() - opened_at) >= self.timeout:
                await self.redis.set(f"cb:{service}:state", "HALF_OPEN")
                await self.redis.delete(f"cb:{service}:half_open_probes")
                return "HALF_OPEN"
            return "OPEN"

        if raw_state == "HALF_OPEN":
            return "HALF_OPEN"

        return "CLOSED"

    async def can_execute(self, service: str) -> bool:
        state = await self.get_state(service)
        if state == "OPEN":
            return False
        if state == "HALF_OPEN":
            probes = await self.redis.incr(f"cb:{service}:half_open_probes")
            if probes > self.half_open_max_probes:
                return False
            return True
        return True

    async def record_success(self, service: str):
        state = await self.get_state(service)
        if state in ("HALF_OPEN", "CLOSED"):
            await self.redis.delete(f"cb:{service}:failures")
            await self.redis.delete(f"cb:{service}:opened_at")
            await self.redis.delete(f"cb:{service}:half_open_probes")
            await self.redis.set(f"cb:{service}:state", "CLOSED")

    async def record_failure(self, service: str, trace_id: str, error_detail: str):
        state = await self.get_state(service)
        if state == "HALF_OPEN":
            now = time.time()
            await self.redis.set(f"cb:{service}:state", "OPEN")
            await self.redis.set(f"cb:{service}:opened_at", str(now))
            await self.redis.delete(f"cb:{service}:half_open_probes")
            await self.redis.xadd("incident_stream", {
                "service": service,
                "trace_id": trace_id,
                "error": f"HALF_OPEN_PROBE_FAILED: {error_detail}",
                "timestamp": str(int(now)),
            })
            return

        failures = await self.redis.incr(f"cb:{service}:failures")
        if failures >= self.threshold:
            now = time.time()
            await self.redis.set(f"cb:{service}:state", "OPEN")
            await self.redis.set(f"cb:{service}:opened_at", str(now))
            await self.redis.delete(f"cb:{service}:half_open_probes")
            await self.redis.xadd("incident_stream", {
                "service": service,
                "trace_id": trace_id,
                "error": error_detail,
                "timestamp": str(int(now)),
            })
