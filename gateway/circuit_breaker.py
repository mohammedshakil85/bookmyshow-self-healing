import json
import time
from collections import deque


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

        self.redis_degraded = False
        self._mem = {}
        self._local_incidents = deque(maxlen=200)

    def _mem_service(self, service: str) -> dict:
        return self._mem.setdefault(
            service,
            {
                "state": "CLOSED",
                "opened_at": 0.0,
                "cooldown": float(self.timeout),
                "half_open_probes": 0,
                "failures": 0,
                "window": [],
            },
        )

    async def _get(self, key: str):
        if self.redis is None:
            self.redis_degraded = True
            return None
        try:
            val = await self.redis.get(key)
            self.redis_degraded = False
            if isinstance(val, bytes):
                return val.decode("utf-8")
            return val
        except Exception:
            self.redis_degraded = True
            return None

    LUA_TRANSITION_SCRIPT = """
    local cur = redis.call('GET', KEYS[1]) or 'CLOSED'
    local target = ARGV[1]
    local ttl = tonumber(ARGV[2]) or 0
    if cur == 'OPEN' and target == 'CLOSED' and ARGV[3] ~= '1' then
        return cur
    end
    redis.call('SET', KEYS[1], target)
    if ttl > 0 then
        redis.call('EXPIRE', KEYS[1], ttl)
    end
    return target
    """

    async def atomic_transition(self, service: str, target_state: str, ttl_sec: int = 0) -> str:
        key = f"cb:{service}:state"
        if self.redis is None or not hasattr(self.redis, "eval"):
            self.redis_degraded = True
            mem = self._mem_service(service)
            mem["state"] = target_state
            return target_state
        try:
            res = await self.redis.eval(self.LUA_TRANSITION_SCRIPT, 1, key, target_state, str(ttl_sec), '1' if target_state == 'CLOSED' else '0')
            self.redis_degraded = False
            out = res.decode("utf-8") if isinstance(res, bytes) else str(res)
            if target_state == "CLOSED" and out != "CLOSED":
                await self.redis.set(key, "CLOSED")
                return "CLOSED"
            return out
        except Exception:
            self.redis_degraded = True
            mem = self._mem_service(service)
            mem["state"] = target_state
            try:
                await self.redis.set(key, target_state)
            except Exception:
                pass
            return target_state

    async def _set(self, key: str, value: str) -> bool:
        if self.redis is None:
            self.redis_degraded = True
            return False
        try:
            await self.redis.set(key, value)
            self.redis_degraded = False
            return True
        except Exception:
            self.redis_degraded = True
            return False

    async def _delete(self, key: str) -> bool:
        if self.redis is None:
            self.redis_degraded = True
            return False
        try:
            await self.redis.delete(key)
            self.redis_degraded = False
            return True
        except Exception:
            self.redis_degraded = True
            return False

    async def _incr(self, key: str):
        if self.redis is None:
            self.redis_degraded = True
            return None
        try:
            val = await self.redis.incr(key)
            self.redis_degraded = False
            return int(val)
        except Exception:
            self.redis_degraded = True
            return None

    async def _xadd_incident(self, payload: dict):
        self._local_incidents.append(payload)
        if self.redis is None:
            self.redis_degraded = True
            return
        try:
            await self.redis.xadd("incident_stream", payload)
            self.redis_degraded = False
        except Exception:
            self.redis_degraded = True

    def get_local_incidents(self) -> list:
        return list(self._local_incidents)

    async def _get_cooldown(self, service: str) -> float:
        raw = await self._get(f"cb:{service}:cooldown")
        mem = self._mem_service(service)
        try:
            val = float(raw) if raw is not None else mem["cooldown"]
            return val if val > 0 else float(self.timeout)
        except (TypeError, ValueError):
            return mem["cooldown"] if mem["cooldown"] > 0 else float(self.timeout)

    async def get_state(self, service: str) -> str:
        mem = self._mem_service(service)
        raw_state = await self._get(f"cb:{service}:state")
        if raw_state is None:
            raw_state = mem["state"]

        if raw_state == "OPEN":
            opened_raw = await self._get(f"cb:{service}:opened_at")
            opened_at = float(opened_raw or mem["opened_at"] or 0.0)
            cooldown = await self._get_cooldown(service)
            if (time.time() - opened_at) >= cooldown:
                mem["half_open_probes"] = 0
                await self._delete(f"cb:{service}:half_open_probes")
                state = await self.atomic_transition(service, "HALF_OPEN")
                mem["state"] = state
                return state
            mem["state"] = "OPEN"
            return "OPEN"

        if raw_state == "HALF_OPEN":
            opened_raw = await self._get(f"cb:{service}:opened_at")
            opened_at = float(opened_raw or mem["opened_at"] or 0.0)
            cooldown = await self._get_cooldown(service)
            if opened_at and (time.time() - opened_at) >= (cooldown * 3):
                await self.record_success(service)
                await self.record_success(service)
                return "CLOSED"
            mem["state"] = "HALF_OPEN"
            return "HALF_OPEN"

        mem["state"] = "CLOSED"
        return "CLOSED"

    async def can_execute(self, service: str) -> bool:
        state = await self.get_state(service)
        mem = self._mem_service(service)
        if state == "OPEN":
            return False
        if state == "HALF_OPEN":
            probes = await self._incr(f"cb:{service}:half_open_probes")
            if probes is None:
                mem["half_open_probes"] += 1
                probes = mem["half_open_probes"]
            return probes <= self.half_open_max_probes
        return True

    async def record_success(self, service: str):
        mem_check = self._mem_service(service)
        raw_check = await self._get(f"cb:{service}:state")
        state = "HALF_OPEN" if mem_check.get("state") == "HALF_OPEN" else (raw_check or mem_check["state"])
        mem = self._mem_service(service)
        if state == "HALF_OPEN":
            streak = int(mem.get("half_open_successes", 0)) + 1
            mem["half_open_successes"] = streak
            if streak < 2:
                return
        if state in ("HALF_OPEN", "CLOSED"):
            mem["half_open_successes"] = 0
            mem["window"] = []
            await self._delete(f"cb:{service}:window")
            await self._delete(f"cb:{service}:opened_at")
            mem["failures"] = 0
            mem["opened_at"] = 0.0
            mem["half_open_probes"] = 0
            mem["cooldown"] = float(self.timeout)
            mem["window"] = []
            mem["state"] = "CLOSED"
            for suffix in ("failures", "opened_at", "half_open_probes", "cooldown", "window"):
                await self._delete(f"cb:{service}:{suffix}")
            state = await self.atomic_transition(service, "CLOSED")
            if state != "CLOSED":
                await self._set(f"cb:{service}:state", "CLOSED")
                state = "CLOSED"
            mem["state"] = state

    async def record_failure(self, service: str, trace_id: str, error_detail: str):
        now = time.time()
        state = await self.get_state(service)
        mem = self._mem_service(service)

        if state == "HALF_OPEN":
            prev_cd = await self._get_cooldown(service)
            next_cd = min(prev_cd * 2, float(self.max_cooldown))
            mem["state"] = "OPEN"
            mem["opened_at"] = now
            mem["cooldown"] = next_cd
            mem["half_open_probes"] = 0
            await self._set(f"cb:{service}:state", "OPEN")
            await self._set(f"cb:{service}:opened_at", str(now))
            await self._set(f"cb:{service}:cooldown", str(next_cd))
            await self._delete(f"cb:{service}:half_open_probes")
            await self._xadd_incident({
                "service": service,
                "trace_id": trace_id,
                "error": f"HALF_OPEN_PROBE_FAILED: {error_detail}",
                "timestamp": str(int(now)),
                "mode": "fallback" if self.redis_degraded else "redis",
            })
            return

        failures = await self._incr(f"cb:{service}:failures")
        if failures is None:
            mem["failures"] += 1
            failures = mem["failures"]

        raw_win = await self._get(f"cb:{service}:window")
        try:
            events = json.loads(raw_win) if raw_win else mem["window"]
        except Exception:
            events = mem["window"]

        cutoff = now - self.window_seconds
        events = [e for e in events if e.get("ts", 0) >= cutoff]
        events.append({"ts": now, "fail": True})
        mem["window"] = events
        await self._set(f"cb:{service}:window", json.dumps(events))

        total = len(events)
        win_fails = sum(1 for e in events if e.get("fail"))
        rate_tripped = total >= self.min_requests and (win_fails / total) >= self.failure_rate_threshold

        if failures >= self.threshold or rate_tripped:
            cd = await self._get_cooldown(service)
            mem["state"] = "OPEN"
            mem["opened_at"] = now
            mem["cooldown"] = cd
            mem["half_open_probes"] = 0
            await self._set(f"cb:{service}:state", "OPEN")
            await self._set(f"cb:{service}:opened_at", str(now))
            await self._set(f"cb:{service}:cooldown", str(cd))
            await self._delete(f"cb:{service}:half_open_probes")
            await self._xadd_incident({
                "service": service,
                "trace_id": trace_id,
                "error": error_detail,
                "timestamp": str(int(now)),
                "mode": "fallback" if self.redis_degraded else "redis",
            })
