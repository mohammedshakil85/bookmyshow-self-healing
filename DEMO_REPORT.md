# InstantShow — Measured Load Test & Self-Healing Report

## 1. Overview
This report documents the observed load-test behavior and circuit-breaker self-healing workflow across the InstantShow booking flow, API gateway, and self-healing telemetry dashboard.

## 2. Recorded Load Test Summary (`burst1600.js`)
- **Request Volume:** `1,600` total requests (total request volume rather than `1,600` simultaneous connections)
- **Observed Status Breakdown:**
  - `HTTP 200` (Success): `566`
  - `HTTP 503` (Circuit Breaker OPEN — fail-fast protection): `680`
  - `HTTP 502` (Upstream error / unreachable): `327`
  - `HTTP 500` (Upstream/server error): `27`
- **Interpretation:** During upstream fault/overload conditions, the gateway opened the circuit breaker to fail fast (`503`) and protect upstream services from cascading overload.

## 3. Self-Healing & Recovery Workflow
1. **Fault / Chaos Injection:** Upstream failure or burst traffic pushes failure count past the threshold and transitions the circuit state to `OPEN`.
2. **Fail-Fast Protection:** Incoming requests while `OPEN` return `503` quickly instead of waiting on stalled upstream calls.
3. **Manual Heal (`Heal Upstream`):** Triggering manual heal sends `POST /bms_payment/api/chaos/false`, resets Redis circuit state/failures to `CLOSED`, and immediately updates the dashboard state to `CLOSED`.
4. **Automatic Recovery:** Recovery countdown / health probing transitions the circuit back to `CLOSED` once healthy.

## 4. Honest Scope & Limitations
- Results reflect a specific test run and deployment environment (`burst1600.js`); re-run under fixed concurrency, duration, and timestamps for strict benchmark comparisons.
- Multi-instance failover, full RBAC auth, and persistent incident history storage are outside the current baseline scope.


## 5. Healthy vs Failure & Recovery Measurement
- **Healthy Baseline (/bms_booking/api/movies):** 15/15 HTTP 200, avg latency ~738ms
- **Chaos / Failure Window (/bms_payment/api/chaos/true + 15 requests):** 0/15 non-200 (503s: 0), avg latency ~725ms on booking catalog route
- **Measured Recovery Time (/bms_payment/api/chaos/false):** 1013ms (~1.01s) with 200 OK confirmed on probe 1


## 5. Healthy vs Failure & Recovery Measurement
- **Healthy Baseline (/bms_booking/api/movies):** 15/15 HTTP 200, avg latency ~738ms
- **Chaos / Failure Window (/bms_payment/api/chaos/true + 15 requests):** 0/15 non-200 (503s: 0), avg latency ~725ms on booking catalog route
- **Measured Recovery Time (/bms_payment/api/chaos/false):** 1013ms (~1.01s) with 200 OK confirmed on probe 1
