# Self-Healing Gateway & Booking Consistency

## Architecture & Endpoints
- **Live Base URL:** `https://bookmyshow-self-healing.onrender.com`
- **Gateway Proxy Routes:** `/{service}/{path}` (such as `bms_booking` and `bms_payment`)
- **Admin & Observability Routes:** `/dashboard`, `/admin/status`, `/admin/traffic`, `/admin/incidents`, `/openapi.json`

## Verified Test & Benchmark Results
- **Consistency & Recovery Suite (`tests/test_gateway_consistency.py`):**
  - Verifies `200` seat holds on `/bms_booking/api/seats/hold`, idempotent retries with matching `expiresAt` and `lockedBy`, and `409` (`SEAT_CONFLICT`) on rival seat contention.
  - Checks `/admin/status`, `/admin/traffic`, and `/admin/incidents` endpoints.
  - Includes automated assertions for `OPEN -> HALF_OPEN -> CLOSED` recovery and `HALF_OPEN` failure exponential cooldown backoff.
- **Repeatable Load Benchmark (`benchmark_stage3.py` -> `benchmark_results.json`):**
  - **Trial 1 (200 requests, 25 concurrency):** `10.72 req/s` | `p50: 2103.88 ms` | `p95: 3007.99 ms` | `p99: 3259.76 ms` | statuses `{"200": 103, "409": 97}`
  - **Trial 2 (200 requests, 25 concurrency):** `10.82 req/s` | `p50: 2158.86 ms` | `p95: 2713.83 ms` | `p99: 2785.46 ms` | statuses `{"200": 103, "409": 97}`
- **1,000-User Concurrency Benchmark (`benchmark_1000.py` -> `benchmark_1000_results.json`):**
  - **1,000 total users (`35.95s`):** `27.82 req/s` | `p50: 10741.54 ms` | `p95: 30819.86 ms` | `p99: 33347.02 ms` | statuses `{"200": 5, "409": 7, "500": 723, "502": 164, "ERR:ReadTimeout": 101}`
  - Captures post-load `/admin/status` and `/admin/traffic` observability snapshots alongside latency percentiles and status counts.

## Circuit Breaker & Recovery (`gateway/circuit_breaker.py` & `gateway/main.py`)
- Integrated sliding-window failure-rate evaluation with a minimum request threshold before opening the circuit.
- Integrated `HALF_OPEN` probe recovery (`CLOSED` on success) and exponential cooldown backoff (`OPEN` with doubled cooldown up to cap) on failed probes, wired into `/admin/status` via `cb.get_state(service)`.
- Configured bounded `httpx.AsyncClient` connection pooling (`max_connections=200`, `max_keepalive_connections=50`) and gateway rate limiting (`429`) / circuit fail-fast (`503`) guards.

## Bottlenecks & Scaling Notes
- At 25 concurrency, single-instance Render runs cleanly (`~10.7-10.8 req/s`, `~2.1s` median latency, `200`/`409` responses).
- At 1,000 simultaneous connections, saturation surfaces (`500`/`502`/read timeouts and `~10.7s` p50), highlighting single-instance compute/connection limits and the need for horizontal scaling + connection pooling/backpressure for high-concurrency bursts.
