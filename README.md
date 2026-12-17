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
- **1,000-User Concurrency Benchmark (`benchmark_1000.py` -> `benchmark_1000_results.json` — 1,000 users, 200 concurrency):**
  - **Run 1 (`35.95s`, `27.82 req/s`):** `p50: 10741.54 ms` | `p95: 30819.86 ms` | `p99: 33347.02 ms` | statuses `{"200": 5, "409": 7, "500": 723, "502": 164, "ERR:ReadTimeout": 101}` (un-tuned baseline).
  - **Run 2 (`44.58s`, `22.43 req/s`):** `p50: 2335.47 ms` | `p95: 30148.95 ms` | `p99: 30349.69 ms` | statuses `{"500": 623, "200": 13, "ERR:ReadTimeout": 99, "502": 264, "503": 1}` (added `httpx` connection pool limits + Mongo `maxPoolSize: 25`; cut `p50` ~4.6x, `200`s rose from 5 to 13).
  - **Run 3 (`26.92s`, `37.15 req/s`):** `p50: 1935.41 ms` | `p95: 20550.22 ms` | `p99: 26056.94 ms` | statuses `{"500": 576, "502": 175, "503": 249}` (`ReadTimeout: 0`; post-load `/admin/status`: `"circuit_state": "OPEN"`, `failures: 53`, `30` traffic entries; cut extra DB round-trips & added upstream semaphore `50`, improving latency and `503` fail-fast, but `200`s dropped to 0).
  - **Run 4 (`96.95s`, `10.31 req/s`):** `p50: 24092.56 ms` | `p95: 30118.43 ms` | `p99: 30173.48 ms` | statuses `{"200": 196, "500": 318, "502": 186, "ERR:ReadTimeout": 298, "503": 2}` (post-load `/admin/status`: `"circuit_state": "OPEN"`, `failures: 87`, `30` traffic entries; simplified atomic `$push` update restored `196` `200` responses and reduced `500`s by ~44.8% from 576 to 318, while queuing/DB contention increased `p50` to ~24.1s and `ReadTimeout`s to 298).
  - **Run 5 (`46.85s`, `21.34 req/s`):** `p50: 5442.91 ms` | `p95: 26473.77 ms` | `p99: 30187.42 ms` | statuses `{"200": 96, "500": 407, "503": 273, "ERR:ReadTimeout": 21, "502": 203}` (post-load `/admin/status`: `"circuit_state": "CLOSED"`, `failures: 0`, `30` traffic entries; `1.5s` queue wait cap, fast `503` load shedding, and `6s` upstream timeout cut `p50` ~4.4x vs Run 4 and reduced timeouts from 298 to 21 while preserving `96` `200` seat holds).
  - **Run 6 (`53.81s`, `18.58 req/s`):** `p50: 3598.81 ms` | `p95: 30112.29 ms` | `p99: 31055.52 ms` | statuses `{"200": 24, "500": 482, "ERR:ReadTimeout": 68, "503": 186, "502": 240}` (post-load `/admin/status`: `"circuit_state": "CLOSED"`, `failures: 0`, `30` traffic entries; identical repeat of Run 5 showing variance across runs under shared single-instance & DB load).
  - **Run 7 (`39.43s`, `25.36 req/s`):** `p50: 3381.02 ms` | `p95: 25111.92 ms` | `p99: 30547.88 ms` | statuses `{"200": 20, "500": 533, "503": 179, "502": 239, "ERR:ReadTimeout": 29}` (post-load `/admin/status`: `"circuit_state": "OPEN"`, `failures: 40`, `30` traffic entries; post-index run improved `p50`/`p95` and RPS vs Run 6, while `200`s stayed `20` and `500`s `533` under single-instance & DB write contention).

## Circuit Breaker & Recovery (`gateway/circuit_breaker.py` & `gateway/main.py`)
- Integrated sliding-window failure-rate evaluation with a minimum request threshold before opening the circuit.
- Integrated `HALF_OPEN` probe recovery (`CLOSED` on success) and exponential cooldown backoff (`OPEN` with doubled cooldown up to cap) on failed probes, wired into `/admin/status` via `cb.get_state(service)`.
- Configured bounded `httpx.AsyncClient` connection pooling (`max_connections=200`, `max_keepalive_connections=50`), upstream concurrency semaphore (`50`) with a `1.5s` queue wait timeout and fast `503` load shedding, `6s` upstream timeout, and gateway rate limiting (`429`) / circuit fail-fast (`503`) guards.

## Multi-Instance & Shared Consistency
- **Gateway Shared State (`REDIS_URL`):** `gateway/main.py` reads `REDIS_URL` (`redis.asyncio.from_url`) when set so multiple gateway instances share rate-limit counters, circuit breaker state (`cb:{svc}:state`, `cb:{svc}:failures`), and traffic logs, while falling back to `FakeRedis` per process when `REDIS_URL` is unset (verified with `8001` vs `8002` isolation check).
- **Atomic Seat Locks & Idempotency (`backend/booking_service.js`):** `POST /api/seats/hold` prunes expired locks (`expiresAt <= now`) for target seats, performs an atomic `Movie.findOneAndUpdate` guard against `bookedSeats` and active `lockedSeats` (`expiresAt > now`), distinguishes missing movies (`404`) from `SEAT_CONFLICT` (`409`), and awaits `IdempotencyRecord` persistence before responding.

## Bottlenecks, Trade-Offs & Next Steps
- At 25 concurrency, single-instance Render runs cleanly (`~10.7-10.8 req/s`, `~2.1s` median latency, `200`/`409` responses).
- Across Runs 1–5 at 1,000 users / 200 concurrency, Run 5 balances booking completions (`96` x `200`), faster `p50` (`~5.44s`), fast `503` load shedding (`273`), and far fewer timeouts (`21` vs `298` in Run 4), while `500`/`502` counts and `p95`/`p99` tail latency still reflect single-instance Render + MongoDB contention.
- **Next engineering priorities:** (1) investigate MongoDB write contention, indexes, and atomic update latency, and (2) test horizontal scaling across multiple instances with shared seat-lock consistency.
- **Run 6?7 Variance & Post-Index Behavior:** Across **Runs 1?7** (`1,000` users at `200` concurrency), metrics vary from run to run because requests share single-instance compute, upstream connection pools, and MongoDB document-level write contention on the target show document. Run 6 (`53.81s`, `18.58 req/s`, `p50: 3598.81 ms`, `p95: 30112.29 ms`, `24` x `200`, `482` x `500`, `503: 186`, `502: 240`, `ERR:ReadTimeout: 68`, circuit `CLOSED`) repeated the Run 5 load profile with higher error/timeout spread, while Run 7 (`39.43s`, `25.36 req/s`, `p50: 3381.02 ms`, `p95: 25111.92 ms`, `20` x `200`, `533` x `500`, `503: 179`, `502: 239`, `ERR:ReadTimeout: 29`, circuit `OPEN`) improved `p50`/`p95` latency and throughput after adding MongoDB indexes?showing that indexing helps lookups/reads without eliminating single-document write contention or single-instance bottlenecks.
