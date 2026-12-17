import json
import time


class CircuitBreaker:
    def __init__(
        self,
        redis_client,
        failure_threshold: int = 3,
        recovery_timeout: int = 5,
        half_open_max_probes: int = 1,
        window_seconds: int = 30,
        min_requests: int = 6,
        failure_rate_threshold: float = 0.5,
        max_cooldown: int = 80,
    ):
        self.redis = redis_client
        self.threshold = failure_threshold
        self.timeout = recovery_timeout
        self.half_open_max_probes = half_open_max_probes
        self.window_seconds = window_seconds
        self.min_requests = min_requests
        self.failure_rate_threshold = failure_rate_threshold
        self.max_cooldown = max_cooldown

    async def _get_cooldown(self, service: str) -> float:
        raw = await self.redis.get(f"cb:{service}:cooldown")
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        try:
            val = float(raw)
            return val if val > 0 else float(self.timeout)
        except (TypeError, ValueError):
            return float(self.timeout)

    async def get_state(self, service: str) -> str:
        raw_state = await self.redis.get(f"cb:{service}:state")
        if isinstance(raw_state, bytes):
            raw_state = raw_state.decode("utf-8")

        if raw_state == "OPEN":
            opened_at_raw = await self.redis.get(f"cb:{service}:opened_at")
            if isinstance(opened_at_raw, bytes):
                opened_at_raw = opened_at_raw.decode("utf-8")
            opened_at = float(opened_at_raw or 0)
            cooldown = await self._get_cooldown(service)
            if (time.time() - opened_at) >= cooldown:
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
            await self.redis.delete(f"cb:{service}:cooldown")
            await self.redis.delete(f"cb:{service}:window")
            await self.redis.set(f"cb:{service}:state", "CLOSED")

    async def record_failure(self, service: str, trace_id: str, error_detail: str):
        now = time.time()
        state = await self.get_state(service)
        if state == "HALF_OPEN":
            prev_cd = await self._get_cooldown(service)
            next_cd = min(prev_cd * 2, float(self.max_cooldown))
            await self.redis.set(f"cb:{service}:state", "OPEN")
            await self.redis.set(f"cb:{service}:opened_at", str(now))
            await self.redis.set(f"cb:{service}:cooldown", str(next_cd))
            await self.redis.delete(f"cb:{service}:half_open_probes")
            await self.redis.xadd("incident_stream", {
                "service": service,
                "trace_id": trace_id,
                "error": f"HALF_OPEN_PROBE_FAILED: {error_detail}",
                "timestamp": str(int(now)),
            })
            return

        failures = await self.redis.incr(f"cb:{service}:failures")

        raw_win = await self.redis.get(f"cb:{service}:window")
        if isinstance(raw_win, bytes):
            raw_win = raw_win.decode("utf-8")
        try:
            events = json.loads(raw_win) if raw_win else []
        except Exception:
            events = []
        cutoff = now - self.window_seconds
        events = [e for e in events if e.get("ts", 0) >= cutoff]
        events.append({"ts": now, "fail": True})
        await self.redis.set(f"cb:{service}:window", json.dumps(events))

        total = len(events)
        win_fails = sum(1 for e in events if e.get("fail"))
        rate_tripped = total >= self.min_requests and (win_fails / total) >= self.failure_rate_threshold

        if failures >= self.threshold or rate_tripped:
            cd = await self._get_cooldown(service)
            await self.redis.set(f"cb:{service}:state", "OPEN")
            await self.redis.set(f"cb:{service}:opened_at", str(now))
            await self.redis.set(f"cb:{service}:cooldown", str(cd))
            await self.redis.delete(f"cb:{service}:half_open_probes")
            await self.redis.xadd("incident_stream", {
                "service": service,
                "trace_id": trace_id,
                "error": error_detail,
                "timestamp": str(int(now)),
            })
