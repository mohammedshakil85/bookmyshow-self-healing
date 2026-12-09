const url = "https://bookmyshow-self-healing.onrender.com/bms_booking/api/movies";
const total = 1600;
const concurrency = 50;

(async () => {
  const t0 = Date.now();
  const counts = {};
  let idx = 0;

  async function worker() {
    while (idx < total) {
      idx++;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
        const k = String(res.status);
        counts[k] = (counts[k] || 0) + 1;
      } catch {
        counts.ERR = (counts.ERR || 0) + 1;
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));
  const sec = ((Date.now() - t0) / 1000).toFixed(2);
  console.log(`Done in ${sec}s`, counts);
})();
