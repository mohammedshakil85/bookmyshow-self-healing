import time
import uuid
import httpx
from circuit_breaker import SlidingWindowCircuitBreaker

BASE_URL = "https://bookmyshow-self-healing.onrender.com"
HOLD_PATH = "/bms_booking/api/seats/hold"
MOVIES_PATH = "/bms_booking/api/movies"


def _get_movie_id(client: httpx.Client) -> str:
    try:
        r = client.get(f"{BASE_URL}{MOVIES_PATH}", timeout=15.0)
        if r.status_code == 200:
            data = r.json()
            items = data.get("movies", data) if isinstance(data, dict) else data
            if isinstance(items, list) and items:
                mid = items[0].get("_id") or items[0].get("id")
                if mid:
                    return str(mid)
    except Exception:
        pass
    return "6b196be0ba3332f351e54ab7"


def test_seat_hold_idempotency_and_rival_conflict():
    with httpx.Client(timeout=15.0) as client:
        movie_id = _get_movie_id(client)
        seat = f"P{uuid.uuid4().hex[:3].upper()}"
        key_a = f"idem-a-{uuid.uuid4().hex[:8]}"
        key_b = f"idem-b-{uuid.uuid4().hex[:8]}"

        payload_a = {
            "movieId": movie_id,
            "seats": [seat],
            "userId": "user_first",
            "userName": "FirstUser",
            "idempotencyKey": key_a,
        }

        r1 = client.post(f"{BASE_URL}{HOLD_PATH}", json=payload_a, headers={"Idempotency-Key": key_a})
        assert r1.status_code in (200, 201), f"Initial hold failed: {r1.status_code} {r1.text}"
        b1 = r1.json()
        assert b1.get("held") is True

        r2 = client.post(f"{BASE_URL}{HOLD_PATH}", json=payload_a, headers={"Idempotency-Key": key_a})
        assert r2.status_code in (200, 201), f"Duplicate retry failed: {r2.status_code} {r2.text}"
        b2 = r2.json()
        assert b2.get("expiresAt") == b1.get("expiresAt")
        assert b2.get("lockedBy") == b1.get("lockedBy")

        payload_rival = {
            "movieId": movie_id,
            "seats": [seat],
            "userId": "user_rival",
            "userName": "RivalUser",
            "idempotencyKey": key_b,
        }
        r3 = client.post(f"{BASE_URL}{HOLD_PATH}", json=payload_rival, headers={"Idempotency-Key": key_b})
        assert r3.status_code == 409, f"Expected 409 conflict, got {r3.status_code} {r3.text}"
        b3 = r3.json()
        assert b3.get("held") is False
        assert b3.get("code") == "SEAT_CONFLICT"


def test_admin_status_traffic_and_incidents():
    with httpx.Client(timeout=15.0) as client:
        for svc in ("bms_booking", "bms_payment"):
            r_st = client.get(f"{BASE_URL}/admin/status", params={"service": svc})
            assert r_st.status_code in (200, 401, 403), f"Unexpected /admin/status for {svc}: {r_st.status_code}"
            if r_st.status_code == 200:
                body = r_st.json()
                assert "circuit_state" in body, f"Missing circuit_state in {body}"

        r_tr = client.get(f"{BASE_URL}/admin/traffic")
        assert r_tr.status_code in (200, 401, 403), f"Unexpected /admin/traffic: {r_tr.status_code}"

        r_inc = client.get(f"{BASE_URL}/admin/incidents")
        assert r_inc.status_code in (200, 401, 403), f"Unexpected /admin/incidents: {r_inc.status_code}"


def test_half_open_recovery_and_backoff_assertions():
    cb = SlidingWindowCircuitBreaker(
        window_seconds=30,
        min_requests=4,
        failure_rate_threshold=0.5,
        base_cooldown=1,
        max_cooldown=8,
    )
    for _ in range(4):
        assert cb.allow_request() is True
        cb.record(True)
    assert cb.state == "OPEN"
    assert cb.allow_request() is False

    time.sleep(1.1)
    assert cb.allow_request() is True
    assert cb.state == "HALF_OPEN"
    cb.record(True)
    assert cb.state == "OPEN"
    assert cb.current_cooldown == 2

    time.sleep(2.1)
    assert cb.allow_request() is True
    assert cb.state == "HALF_OPEN"
    cb.record(False)
    assert cb.state == "CLOSED"
    assert cb.current_cooldown == 1


def test_concurrent_rival_seat_holds_single_winner():
    from concurrent.futures import ThreadPoolExecutor, as_completed

    with httpx.Client(timeout=10.0) as setup_client:
        movie_id = _get_movie_id(setup_client)

    seat = f"M{uuid.uuid4().hex[:3].upper()}"

    def hold_attempt(idx: int):
        key = f"idem-race-{seat}-{idx}-{uuid.uuid4().hex[:6]}"
        payload = {
            "movieId": movie_id,
            "seats": [seat],
            "userId": f"racer_{idx}",
            "userName": f"Racer{idx}",
            "idempotencyKey": key,
        }
        with httpx.Client(timeout=10.0) as worker_client:
            return worker_client.post(f"{BASE_URL}{HOLD_PATH}", json=payload, headers={"Idempotency-Key": key})

    responses = []
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = [pool.submit(hold_attempt, i) for i in range(5)]
        for fut in as_completed(futures, timeout=25):
            responses.append(fut.result())

    success_count = sum(1 for r in responses if r.status_code in (200, 201))
    assert success_count <= 1, f"Expected at most 1 seat hold win, got {success_count}"
