import express from "express";
import cors from "cors";
import crypto from "node:crypto";

const app = express();
app.use(cors());
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString("utf8");
    },
  })
);

let reqTimes = [];
let overloadUntil = 0;
app.use((req, res, next) => {
  if (req.path.includes("health") || req.path.includes("heal") || req.path.includes("razorpay")) return next();
  const now = Date.now();
  if (now < overloadUntil) {
    return res.status(503).json({ error: "CPU Overload: Payment Service Crashed under Heavy Traffic" });
  }
  reqTimes = reqTimes.filter((t) => now - t < 3000);
  reqTimes.push(now);
  if (reqTimes.length >= 4) {
    overloadUntil = now + 15000;
    reqTimes = [];
    return res.status(503).json({ error: "Traffic Spike Overload: Server Crashed!" });
  }
  next();
});

const PORT = 5002;
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || "";
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "";
const RAZORPAY_WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || "";

let simulateOutage = false;
let autoHealTimer = null;

// In-memory store of server-verified Razorpay payments (plus TTL)
const verifiedPayments = new Map();
const PAYMENT_TTL_MS = 24 * 60 * 60 * 1000;

function pruneVerifiedPayments() {
  const cutoff = Date.now() - PAYMENT_TTL_MS;
  for (const [k, v] of verifiedPayments.entries()) {
    if (!v || v.verifiedAt < cutoff) verifiedPayments.delete(k);
  }
}

function getRazorpayAuthHeader() {
  const token = Buffer.from(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`).toString("base64");
  return `Basic ${token}`;
}

app.get("/api/health", (req, res) => {
  if (simulateOutage) {
    return res.status(500).json({ error: "Payment Bank Gateway Timeout (Simulated 500)" });
  }
  res.json({
    service: "bms_payment",
    status: "UP",
    razorpayConfigured: Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET),
  });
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

// Create a real Razorpay Order server-side
app.post("/api/razorpay/order", async (req, res) => {
  if (simulateOutage) {
    return res.status(503).json({ verified: false, error: "Upstream Bank / Payment Gateway Outage" });
  }
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
    return res.status(503).json({
      verified: false,
      error: "Razorpay keys not configured on server (set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET).",
    });
  }

  const amountRupees = Number(req.body?.amount);
  if (!Number.isFinite(amountRupees) || amountRupees <= 0) {
    return res.status(400).json({ verified: false, error: "Invalid payment amount" });
  }

  const amountPaise = Math.round(amountRupees * 100);
  const receipt = String(req.body?.receipt || `rcpt_${Date.now()}`).slice(0, 40);

  try {
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: getRazorpayAuthHeader(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt,
        notes: {
          bookingId: String(req.body?.bookingId || ""),
          movieTitle: String(req.body?.movieTitle || ""),
          customerEmail: String(req.body?.customerEmail || ""),
        },
      }),
    });

    const data = await rzpRes.json();
    if (!rzpRes.ok || !data?.id) {
      return res.status(502).json({
        verified: false,
        error: data?.error?.description || "Failed to create Razorpay order",
      });
    }

    return res.status(200).json({
      verified: false,
      keyId: RAZORPAY_KEY_ID,
      orderId: data.id,
      amountPaise: data.amount,
      currency: data.currency || "INR",
    });
  } catch (err) {
    return res.status(502).json({ verified: false, error: `Razorpay order error: ${err.message}` });
  }
});

// Verify Razorpay checkout signature (HMAC-SHA256) and confirm payment capture/status with Razorpay API
app.post("/api/razorpay/verify", async (req, res) => {
  pruneVerifiedPayments();
  if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
    return res.status(503).json({ verified: false, error: "Razorpay server credentials not configured" });
  }

  const { razorpay_order_id, razorpay_payment_id, razorpay_signature, expectedAmountRupees } = req.body || {};
  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ verified: false, error: "Missing Razorpay order, payment, or signature fields" });
  }

  const expectedSig = crypto
    .createHmac("sha256", RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const sigBuf = Buffer.from(String(razorpay_signature), "utf8");
  const expBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return res.status(400).json({ verified: false, error: "Invalid Razorpay payment signature" });
  }

  try {
    const payRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`, {
      method: "GET",
      headers: { Authorization: getRazorpayAuthHeader() },
    });
    const payData = await payRes.json();

    if (!payRes.ok || !payData?.id) {
      return res.status(502).json({ verified: false, error: "Could not fetch payment status from Razorpay" });
    }

    const validStatus = payData.status === "captured" || payData.status === "authorized";
    if (!validStatus) {
      return res.status(402).json({
        verified: false,
        error: `Payment not completed/captured (status: ${payData.status})`,
      });
    }

    if (expectedAmountRupees && Number(expectedAmountRupees) > 0) {
      const expectedPaise = Math.round(Number(expectedAmountRupees) * 100);
      if (Number(payData.amount) !== expectedPaise) {
        return res.status(400).json({
          verified: false,
          error: `Paid amount (${payData.amount} paise) does not match order amount (${expectedPaise} paise)`,
        });
      }
    }

    const record = {
      paymentId: payData.id,
      orderId: payData.order_id || razorpay_order_id,
      amountPaise: payData.amount,
      status: payData.status,
      method: payData.method || "razorpay",
      verifiedAt: Date.now(),
    };
    verifiedPayments.set(payData.id, record);

    return res.status(200).json({
      verified: true,
      paymentId: payData.id,
      orderId: record.orderId,
      status: payData.status,
      method: record.method,
    });
  } catch (err) {
    return res.status(502).json({ verified: false, error: `Razorpay verification error: ${err.message}` });
  }
});

// Razorpay Webhook endpoint (verifies X-Razorpay-Signature HMAC-SHA256)
app.post("/api/razorpay/webhook", (req, res) => {
  pruneVerifiedPayments();
  if (!RAZORPAY_WEBHOOK_SECRET) {
    return res.status(503).json({ ok: false, error: "RAZORPAY_WEBHOOK_SECRET not configured" });
  }

  const signature = req.get("x-razorpay-signature") || "";
  const rawBody = req.rawBody || JSON.stringify(req.body || {});
  const digest = crypto
    .createHmac("sha256", RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest("hex");

  const sigBuf = Buffer.from(signature, "utf8");
  const digBuf = Buffer.from(digest, "utf8");
  if (!signature || sigBuf.length !== digBuf.length || !crypto.timingSafeEqual(sigBuf, digBuf)) {
    return res.status(400).json({ ok: false, error: "Invalid webhook signature" });
  }

  const event = req.body?.event;
  const paymentEntity = req.body?.payload?.payment?.entity;
  if ((event === "payment.captured" || event === "order.paid") && paymentEntity?.id) {
    verifiedPayments.set(paymentEntity.id, {
      paymentId: paymentEntity.id,
      orderId: paymentEntity.order_id || "",
      amountPaise: paymentEntity.amount || 0,
      status: paymentEntity.status || "captured",
      method: paymentEntity.method || "webhook",
      verifiedAt: Date.now(),
    });
  }

  return res.status(200).json({ ok: true, event: event || "received" });
});

// Internal/service lookup so booking_service can confirm paymentId before locking seats
app.get("/api/payments/verified/:paymentId", (req, res) => {
  pruneVerifiedPayments();
  const id = String(req.params.paymentId || "").trim();
  const entry = verifiedPayments.get(id);
  if (!entry) {
    return res.status(404).json({ verified: false, error: "Payment not verified by gateway/webhook" });
  }
  return res.status(200).json({ verified: true, payment: entry });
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
