import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());
let reqTimes=[]; let overloadUntil=0; app.use((req,res,next)=>{if(req.path.includes('health')||req.path.includes('heal'))return next();const now=Date.now();if(now<overloadUntil)return res.status(503).json({error:'CPU Overload: Payment Service Crashed under Heavy Traffic'});reqTimes=reqTimes.filter(t=>now-t<3000);reqTimes.push(now);if(reqTimes.length>=4){overloadUntil=now+15000;reqTimes=[];return res.status(503).json({error:'Traffic Spike Overload: Server Crashed!'});}next();});

const PORT = 5002;
let simulateOutage = false;
let autoHealTimer = null;

app.get("/api/health", (req, res) => {
  if (simulateOutage) {
    return res.status(500).json({ error: "Payment Bank Gateway Timeout (Simulated 500)" });
  }
  res.json({ service: "bms_payment", status: "UP" });
});

app.post("/api/chaos/:state", (req, res) => {
  simulateOutage = req.params.state === "true";
  if (autoHealTimer) clearTimeout(autoHealTimer);

  if (simulateOutage) {
    console.log("[Payment Service] Chaos Outage STARTED (Auto-recovers in 18s unless manually healed)");
    autoHealTimer = setTimeout(() => {
      simulateOutage = false;
      console.log("[Payment Service] Upstream Bank Node Auto-Recovered!");
    }, 18000);
  } else {
    console.log("[Payment Service] Manually Healed!");
  }

  res.json({ service: "bms_payment", broken: simulateOutage });
});

app.post("/api/pay", async (req, res) => {
  const { amount, method, upiId, cardNumber, userName } = req.body;

  if (simulateOutage) {
    return res.status(500).json({
      error: "PaymentProcessorException: Upstream Bank NPCI/UPI Node Unreachable",
      code: "BANK_500_TIMEOUT",
    });
  }

  if (!amount || amount <= 0) {
    return res.status(400).json({ error: "Invalid payment amount" });
  }

  if (method === "UPI" && (!upiId || !upiId.includes("@"))) {
    return res.status(400).json({ error: "Enter a valid UPI ID (e.g., shakil@okaxis)" });
  }

  if (method === "CARD" && (!cardNumber || cardNumber.replace(/\s/g, "").length < 12)) {
    return res.status(400).json({ error: "Enter a valid 16-digit card number" });
  }

  await new Promise((r) => setTimeout(r, 350));

  res.status(200).json({
    status: "SUCCESS",
    paymentId: "TXN" + Math.floor(100000000 + Math.random() * 900000000),
    amount,
    method,
    payer: userName || "Guest",
    timestamp: new Date().toISOString(),
  });
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`[Payment Service] Running on http://127.0.0.1:${PORT}`);
});