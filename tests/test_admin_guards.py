import os
os.environ.setdefault("ADMIN_API_KEY", "test-secret-key")
os.environ.setdefault("ENV", "test")

from fastapi.testclient import TestClient
from gateway.main import app


def main():
    with TestClient(app) as client:
        # 1. /healthz + X-Request-ID echo
        r = client.get("/healthz", headers={"X-Request-ID": "ci-guard-01"})
        assert r.status_code == 200, r.text
        assert r.headers.get("X-Request-ID") == "ci-guard-01"

        # 2. /admin/reload requires X-Admin-Key
        r_unauth = client.post("/admin/reload")
        assert r_unauth.status_code == 401, f"expected 401, got {r_unauth.status_code}"

        # 3. /admin/reload succeeds with valid key
        r_auth = client.post("/admin/reload", headers={"X-Admin-Key": "test-secret-key"})
        assert r_auth.status_code == 200, f"expected 200, got {r_auth.status_code}"

        # 4. /admin/status enforces 15 req / 10s rate limit -> 429
        statuses = [client.get("/admin/status").status_code for _ in range(17)]
        assert 429 in statuses, f"expected 429 in {statuses}"

    print("admin guards smoke test passed")


if __name__ == "__main__":
    main()
