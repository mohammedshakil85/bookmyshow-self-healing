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
- **Load Benchmark (`benchmark_stage3.py` -> `benchmark_results.json`):**
  - **Trial 1 (200 requests, 25 concurrency):** `10.72 req/s` | `p50: 2103.88 ms` | `p95: 3007.99 ms` | `p99: 3259.76 ms` | statuses `{"200": 103, "409": 97}`
  - **Trial 2 (200 requests, 25 concurrency):** `10.82 req/s` | `p50: 2158.86 ms` | `p95: 2713.83 ms` | `p99: 2785.46 ms` | statuses `{"200": 103, "409": 97}`

## Circuit Breaker & Recovery (`gateway/circuit_breaker.py` & `gateway/main.py`)
- Integrated sliding-window failure-rate evaluation with a minimum request threshold before opening the circuit.
- Integrated `HALF_OPEN` probe recovery (`CLOSED` on success) and exponential cooldown backoff (`OPEN` with doubled cooldown up to cap) on failed probes, wired into `/admin/status` via `cb.get_state(service)`.

## Known Constraints & Scale Boundaries
- Single-instance Render hosting yields roughly `~10.7-10.8 req/s` with `~2.1s` median latency at 25 concurrent hold requests.
- `1,000+` simultaneous users is not established on the current single-instance deployment and remains a future horizontal scaling target.
