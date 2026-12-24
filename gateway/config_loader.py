from pathlib import Path
import yaml

DEFAULT_ROUTES = {
    "payment": {"upstream_url": "http://127.0.0.1:8001", "health_path": "/health", "timeout_ms": 6000, "max_concurrency": 50, "failure_threshold": 3, "cooldown_sec": 5},
    "threadwear": {"upstream_url": "http://127.0.0.1:5000", "health_path": "/api/products", "timeout_ms": 6000, "max_concurrency": 50, "failure_threshold": 3, "cooldown_sec": 5},
    "bms_booking": {"upstream_url": "http://127.0.0.1:5001", "health_path": "/api/health", "timeout_ms": 6000, "max_concurrency": 50, "failure_threshold": 3, "cooldown_sec": 5},
    "bms_payment": {"upstream_url": "http://127.0.0.1:5002", "health_path": "/api/health", "timeout_ms": 6000, "max_concurrency": 50, "failure_threshold": 3, "cooldown_sec": 5},
}

def load_routes(yaml_path: Path) -> dict:
    if not yaml_path.exists():
        return {k: dict(v) for k, v in DEFAULT_ROUTES.items()}
    data = yaml.safe_load(yaml_path.read_text(encoding="utf-8")) or {}
    routes = data.get("routes") or {}
    merged = {k: dict(v) for k, v in DEFAULT_ROUTES.items()}
    for svc, cfg in routes.items():
        if isinstance(cfg, dict):
            base = dict(merged.get(svc, DEFAULT_ROUTES["threadwear"]))
            base.update(cfg)
            merged[svc] = base
    return merged
