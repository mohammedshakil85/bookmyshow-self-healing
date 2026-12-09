# InstantBook Show — Self-Healing Microservices Platform

A full-stack ticket booking and self-healing microservices system built with **FastAPI**, **Node.js (Express)**, and **MongoDB Atlas**, featuring real-time circuit breaking, root-cause analysis (RCA), traffic telemetry, and automatic recovery.

## Live Links & Demo Video
- **Self-Healing Telemetry Dashboard:** [Open Self-Healing Dashboard](https://bookmyshow-self-healing.onrender.com/dashboard)
- **Live Website (Frontend App):** [Open InstantBook Show](https://bookmyshow-self-healing.vercel.app)
- **Walkthrough Video:** [Watch Complete Demo Video](https://github.com/mohammedshakil85/bookmyshow-self-healing/blob/main/Complete_Demo_With_Features.mp4)

## Architecture Overview          
- **API Gateway (`gateway/main.py` — Port `10000`):**

 Proxies incoming requests (`/{service}/{path:path}`), tracks circuit breaker states (`CLOSED`, `OPEN`, `HALF_OPEN`), logs traffic traces (`/admin/traffic`), records incidents (`/admin/incidents`), and serves the live `/dashboard`.
- **Booking Service (`backend/booking_service.js` — Port `5001`):** Handles movies/events listings (`/api/movies`), seat locking/release (`/api/seats/hold`, `/api/seats/release`), and booking confirmation/history (`/api/bookings/confirm`, `/api/bookings`) backed by MongoDB Atlas (`movies`, `bookings`, `idempotencyrecords`).
- **Payment Service (`backend/payment_service.js` — Port `5002`):** Handles payment processing (`/api/pay`, Razorpay order/verify/webhook routes) and supports chaos fault injection (`/api/chaos/:state`) with automatic recovery.

## Self-Healing & Circuit Breaker Flow
1. **Fault Injection:** Trigger simulated upstream failures via `POST /bms_payment/api/chaos/true` (`500 Internal Server Error`).
2. **Circuit Breaker Trip (`OPEN`):** After repeated failures, the gateway opens the circuit and fails fast with `503 Server Unavailable` while keeping unaffected services (such as `bms_booking`) healthy.
3. **Incident & Root-Cause Logging:** Captures `trace_id`, `raw_error`, `root_cause`, `suspected_file`, `severity`, and `suggested_fix` under `/admin/incidents`.
4. **Auto-Recovery (`CLOSED`):** Once the upstream recovers, health/traffic probes transition the circuit back to `CLOSED` (`200 OK`).

## Key Endpoints
- `GET /dashboard` — Live telemetry and circuit breaker console
- `GET /admin/status?service=bms_payment` — Service circuit state and failure count
- `GET /admin/traffic` — Recent gateway traffic logs and latency metrics
- `GET /admin/incidents` — Recorded failure incidents and RCA details
- `POST /bms_payment/api/chaos/:state` — Toggle simulated outage (`true` / `false`)
