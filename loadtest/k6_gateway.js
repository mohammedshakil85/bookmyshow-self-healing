import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  vus: 20,
  duration: "30s",
  thresholds: {
    http_req_duration: ["p(95)<2500"],
  },
};

const BASE = __ENV.GATEWAY_URL || "https://bookmyshow-self-healing.onrender.com";

export default function () {
  const res = http.get(`${BASE}/bms_booking/api/movies`, {
    headers: { "X-Request-ID": `k6-${__VU}-${__ITER}` },
  });
  check(res, {
    "status is 200 or 503": (r) => r.status === 200 || r.status === 503,
    "has trace header": (r) => Boolean(r.headers["X-Request-Id"] || r.headers["x-request-id"]),
  });
  sleep(0.2);
}
