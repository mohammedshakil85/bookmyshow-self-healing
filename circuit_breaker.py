import time
from collections import deque


class SlidingWindowCircuitBreaker:
    def __init__(
        self,
        window_seconds: int = 30,
        min_requests: int = 10,
        failure_rate_threshold: float = 0.5,
        base_cooldown: int = 10,
        max_cooldown: int = 120,
    ):
        self.window_seconds = window_seconds
        self.min_requests = min_requests
        self.failure_rate_threshold = failure_rate_threshold
        self.base_cooldown = base_cooldown
        self.max_cooldown = max_cooldown

        self.state = "CLOSED"
        self.events = deque()
        self.opened_at = 0.0
        self.current_cooldown = base_cooldown
        self.consecutive_open_trips = 0

    def _prune(self, now: float):
        cutoff = now - self.window_seconds
        while self.events and self.events[0][0] < cutoff:
            self.events.popleft()

    def allow_request(self) -> bool:
        now = time.time()
        if self.state == "OPEN":
            if now - self.opened_at >= self.current_cooldown:
                self.state = "HALF_OPEN"
                return True
            return False
        return True

    def record(self, is_failure: bool):
        now = time.time()
        if self.state == "HALF_OPEN":
            if is_failure:
                self.consecutive_open_trips += 1
                self.current_cooldown = min(
                    self.base_cooldown * (2 ** self.consecutive_open_trips),
                    self.max_cooldown,
                )
                self.state = "OPEN"
                self.opened_at = now
            else:
                self.state = "CLOSED"
                self.events.clear()
                self.current_cooldown = self.base_cooldown
                self.consecutive_open_trips = 0
            return

        self.events.append((now, is_failure))
        self._prune(now)

        total = len(self.events)
        if total >= self.min_requests:
            failures = sum(1 for _, fail in self.events if fail)
            if (failures / total) >= self.failure_rate_threshold:
                self.state = "OPEN"
                self.opened_at = now


if __name__ == "__main__":
    cb = SlidingWindowCircuitBreaker(window_seconds=30, min_requests=10, failure_rate_threshold=0.5, base_cooldown=2)

    # 8 requests with 3 failures -> below min_requests (10), stays CLOSED
    for i in range(8):
        fail = i in (1, 3, 5)
        if cb.allow_request():
            cb.record(fail)
    print("After 8 reqs (3 fails, below min_requests):", cb.state)

    # 4 more failures -> >= 50% failure rate with >= 10 reqs -> trips to OPEN
    for _ in range(4):
        if cb.allow_request():
            cb.record(True)
    print("After high failure rate:", cb.state, "| cooldown:", cb.current_cooldown)

    # Wait cooldown -> HALF_OPEN -> fail once -> exponential backoff doubles cooldown
    time.sleep(2.1)
    print("Allowed after cooldown:", cb.allow_request(), "| state:", cb.state)
    cb.record(True)
    print("After failed HALF_OPEN probe:", cb.state, "| new cooldown:", cb.current_cooldown)
