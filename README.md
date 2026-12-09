# InstantShow - Self-Healing Booking & API Gateway

Movie/event booking application paired with an API gateway, circuit breaker, chaos/heal controls, and live SRE telemetry dashboard.

## Architecture Overview

Browser / Client -> API Gateway (gateway/main.py, circuit_breaker.py, rate_limiter.py, rca_engine.py, dashboard.html)
- Redis: Circuit breaker state, failure counters, traffic logs, incident stream
- Booking Service (booking_service.js)
- Payment Service (payment_service.js, /api/chaos/:broken)

## Key Features
- Circuit Breaker & Fail-Fast: Opens circuit (OPEN) on repeated failures and returns fast 503 responses.
- Instant Manual Heal: Heal Upstream resets chaos mode (POST /bms_payment/api/chaos/false), resets Redis failure/state to CLOSED, and updates dashboard state immediately.
- Load & Burst Testing: Includes load_test_1000.js and burst1600.js scripts, summarized in DEMO_REPORT.md.

## Repository Layout
- frontend/ - React booking UI and dashboard source
- gateway/ - FastAPI gateway, circuit breaker, rate limiter, RCA engine, and dashboard.html
- backend/ & root services - booking_service.js and payment_service.js
- burst1600.js, load_test_1000.js, DEMO_REPORT.md - Load test scripts and measured summary

## Local Setup & Testing
1. Install Python dependencies (pip install -r requirements.txt) and Node dependencies as needed.
2. Configure environment variables in .env (never commit secrets or credentials).
3. Run load tests (node burst1600.js or node load_test_1000.js) and review DEMO_REPORT.md.
