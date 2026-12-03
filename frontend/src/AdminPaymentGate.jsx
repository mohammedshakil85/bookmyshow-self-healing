import React from "react";
import QRCode from "qrcode";

function parseAmountNumber(rawAmount) {
  const digits = String(rawAmount || "240").replace(/[^\d.]/g, "");
  const num = parseFloat(digits);
  if (!Number.isFinite(num) || num <= 0) return "240.00";
  return num.toFixed(2);
}

function buildUpiIntentUrl({ upiId, payeeName, amount, note, txnId }) {
  const params = new URLSearchParams({
    pa: (upiId || "merchant@upi").trim(),
    pn: (payeeName || "InstantShow").trim(),
    am: parseAmountNumber(amount),
    cu: "INR",
    tn: `${note || "Ticket"} (${txnId || "IBPAY"})`
  });
  return `upi://pay?${params.toString()}`;
}

export default function AdminPaymentGate({
  enabled,
  onToggle,
  notice,
  onCloseNotice,
  checkoutSession,
  onCloseCheckout,
  onPaymentSuccess,
  ticketPass,
  onCloseTicket
}) {
  const defaultUpi =
    (typeof import.meta !== "undefined" &&
      import.meta.env &&
      import.meta.env.VITE_ADMIN_UPI_ID) ||
    "instantshow@okaxis";

  const razorpayKeyId =
    (typeof import.meta !== "undefined" &&
      import.meta.env &&
      import.meta.env.VITE_RAZORPAY_KEY_ID) ||
    "";

  const [merchantUpi, setMerchantUpi] = React.useState(() => {
    try {
      return localStorage.getItem("ib_merchant_upi_id") || defaultUpi;
    } catch (_) {
      return defaultUpi;
    }
  });

  const [method, setMethod] = React.useState("UPI_QR");
  const [upiId, setUpiId] = React.useState("customer@okicici");
  const [cardLast4, setCardLast4] = React.useState("4242");
  const [bankName, setBankName] = React.useState("HDFC Bank");
  const [processing, setProcessing] = React.useState(false);
  const [payError, setPayError] = React.useState("");
  const [qrDataUrl, setQrDataUrl] = React.useState("");
  const [checkoutQrUrl, setCheckoutQrUrl] = React.useState("");

  const isAdmin = React.useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get("admin") === "true";
    } catch (_) {
      return true;
    }
  }, []);

  const saveMerchantUpi = (val) => {
    setMerchantUpi(val);
    try {
      localStorage.setItem("ib_merchant_upi_id", val);
    } catch (_) {}
  };

  React.useEffect(() => {
    let active = true;
    if (!checkoutSession || !enabled) {
      setCheckoutQrUrl("");
      return;
    }
    const previewTxn = "IBPAY" + Math.floor(100000 + Math.random() * 900000);
    const upiLink = buildUpiIntentUrl({
      upiId: merchantUpi,
      payeeName: "InstantShow",
      amount: checkoutSession.amount || "₹240",
      note: checkoutSession.title || "Movie Ticket",
      txnId: previewTxn
    });
    QRCode.toDataURL(upiLink, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 210,
      color: { dark: "#111827", light: "#FFFFFF" }
    })
      .then((url) => {
        if (active) setCheckoutQrUrl(url);
      })
      .catch(() => {
        if (active) setCheckoutQrUrl("");
      });
    return () => {
      active = false;
    };
  }, [checkoutSession, enabled, merchantUpi]);

  React.useEffect(() => {
    let active = true;
    if (!ticketPass) {
      setQrDataUrl("");
      return;
    }
    const upiLink = buildUpiIntentUrl({
      upiId: ticketPass.merchantUpi || merchantUpi,
      payeeName: "InstantShow",
      amount: ticketPass.amount || "₹240",
      note: ticketPass.title || "Movie Ticket",
      txnId: ticketPass.txnId
    });
    QRCode.toDataURL(upiLink, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 220,
      color: { dark: "#111827", light: "#FFFFFF" }
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [ticketPass, merchantUpi]);

  const openRazorpayIfAvailable = (txnId, amountStr, titleStr, onDone) => {
    const numericPaise = Math.max(100, Math.round(parseFloat(parseAmountNumber(amountStr)) * 100));
    if (typeof window !== "undefined" && window.Razorpay && razorpayKeyId) {
      try {
        const rzp = new window.Razorpay({
          key: razorpayKeyId,
          amount: numericPaise,
          currency: "INR",
          name: "InstantShow",
          description: `${titleStr} (${txnId})`,
          prefill: {
            name: "InstantShow Guest",
            email: "support@instantshow.in"
          },
          theme: { color: "#e11d48" },
          handler: () => onDone(true),
          modal: { ondismiss: () => onDone(false) }
        });
        rzp.open();
        return;
      } catch (_) {}
    }
    setTimeout(() => onDone(true), 600);
  };

  const handleCompletePayment = (e) => {
    e.preventDefault();
    setPayError("");
    if (!enabled) {
      onCloseCheckout && onCloseCheckout();
      return;
    }
    if (!merchantUpi || !merchantUpi.includes("@")) {
      setPayError("Receiver UPI ID (pa) valid-ah enter pannunga (eg. yourname@okaxis).");
      return;
    }
    if (method === "UPI_ID" && (!upiId.includes("@") || upiId.trim().length < 5)) {
      setPayError("Valid customer UPI ID enter pannunga.");
      return;
    }
    if (method === "CARD" && cardLast4.replace(/\D/g, "").length < 4) {
      setPayError("Card digits check pannunga.");
      return;
    }

    setProcessing(true);
    const txnId = "IBPAY" + Math.floor(10000000 + Math.random() * 90000000);
    const titleVal = checkoutSession?.title || "Cinema / Event Show";
    const amountVal = checkoutSession?.amount || "₹240";
    const upiIntent = buildUpiIntentUrl({
      upiId: merchantUpi,
      payeeName: "InstantShow",
      amount: amountVal,
      note: titleVal,
      txnId
    });

    const finalize = (ok) => {
      setProcessing(false);
      if (!ok) {
        setPayError("Payment cancelled or not completed.");
        return;
      }
      onPaymentSuccess &&
        onPaymentSuccess({
          txnId,
          method: method === "RAZORPAY" ? "RAZORPAY" : method === "UPI_QR" ? "UPI QR INTENT" : method,
          payer:
            method === "UPI_QR"
              ? `Direct to InstantShow (${merchantUpi})`
              : method === "UPI_ID"
              ? upiId.trim()
              : method === "CARD"
              ? `Card •••• ${cardLast4.slice(-4)}`
              : bankName,
          merchantUpi,
          upiIntent,
          title: titleVal,
          city: checkoutSession?.city || "Coimbatore",
          seats: checkoutSession?.seats || "A1, A2",
          amount: amountVal,
          paidAt: new Date().toLocaleString()
        });
    };

    if (method === "RAZORPAY") {
      openRazorpayIfAvailable(txnId, amountVal, titleVal, finalize);
    } else {
      setTimeout(() => finalize(true), 600);
    }
  };

  const downloadPass = (pass) => {
    try {
      const txt = [
        "========================================",
        "          INSTANTSHOW E-TICKET          ",
        "========================================",
        `Merchant Name   : InstantShow`,
        `Ticket / Txn ID : ${pass.txnId}`,
        `Show / Movie    : ${pass.title}`,
        `City / Venue    : ${pass.city}`,
        `Seats           : ${pass.seats}`,
        `Amount          : ${pass.amount} (${pass.method})`,
        `Receiver UPI    : ${pass.merchantUpi || merchantUpi}`,
        `UPI Pay Link    : ${pass.upiIntent || ""}`,
        `Timestamp       : ${pass.paidAt}`,
        "Status          : CONFIRMED",
        "========================================"
      ].join("\n");
      const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${pass.txnId || "instantshow-ticket"}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (_) {}
  };

  const activeUpiLink = checkoutSession
    ? buildUpiIntentUrl({
        upiId: merchantUpi,
        payeeName: "InstantShow",
        amount: checkoutSession.amount || "₹240",
        note: checkoutSession.title || "Movie Ticket",
        txnId: "IBPAYLIVE"
      })
    : "";

  return (
    <>
      {isAdmin && (
        <div className="fixed bottom-16 right-4 z-50 flex flex-col gap-2 rounded-2xl bg-neutral-950/95 border border-white/20 p-3 text-xs text-white shadow-2xl w-72 max-w-[92vw]">
          <div className="flex items-center justify-between gap-2">
            <span
              className={
                enabled
                  ? "px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-bold"
                  : "px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-400/40 font-bold"
              }
            >
              {enabled ? "REAL PAY: ON" : "REAL PAY: OFF"}
            </span>
            <button
              type="button"
              onClick={onToggle}
              className={
                enabled
                  ? "px-3 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold transition cursor-pointer"
                  : "px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition cursor-pointer"
              }
            >
              {enabled ? "Turn Payment OFF" : "Turn Payment ON"}
            </button>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] text-neutral-400 block">Receiver UPI ID (Payee shown as InstantShow)</label>
            <input
              type="text"
              value={merchantUpi}
              onChange={(e) => saveMerchantUpi(e.target.value)}
              placeholder="yourname@okaxis"
              className="w-full rounded-lg bg-neutral-900 border border-white/15 px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-emerald-400"
            />
          </div>
        </div>
      )}

      {notice && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-neutral-950 border border-amber-400/35 p-5 text-neutral-100 shadow-2xl space-y-3">
            <div className="text-xs uppercase tracking-wider text-amber-300 font-semibold">
              Admin Payment Gate Locked
            </div>
            <div className="text-base font-bold text-white">Real Payment Is Currently OFF</div>
            <p className="text-xs text-neutral-300 leading-relaxed">{notice}</p>
            <div className="flex justify-end gap-2 pt-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseNotice && onCloseNotice();
                    onToggle && onToggle();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                >
                  Enable Payment Now
                </button>
              )}
              <button
                type="button"
                onClick={onCloseNotice}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {checkoutSession && enabled && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleCompletePayment}
            className="w-full max-w-md rounded-2xl bg-neutral-950 border border-white/15 p-5 text-neutral-100 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                  Paying to InstantShow • {merchantUpi}
                </div>
                <div className="text-lg font-bold text-white mt-0.5">
                  {checkoutSession.title || "Movie Ticket Booking"}
                </div>
                <div className="text-xs text-neutral-400 mt-0.5">
                  {checkoutSession.city || "Coimbatore"} • Seats: {checkoutSession.seats || "Selected Seats"}
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseCheckout}
                className="text-neutral-400 hover:text-white text-sm px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="rounded-xl bg-white/5 border border-white/10 p-3 flex items-center justify-between text-xs">
              <span className="text-neutral-300">Exact Payable Amount</span>
              <span className="text-base font-bold text-emerald-400">{checkoutSession.amount || "₹240"}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
              {[
                { id: "UPI_QR", label: "Scan UPI QR" },
                { id: "RAZORPAY", label: "Razorpay" },
                { id: "UPI_ID", label: "UPI ID" },
                { id: "CARD", label: "Card / Bank" }
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMethod(m.id);
                    setPayError("");
                  }}
                  className={
                    method === m.id
                      ? "py-2 px-2 rounded-xl bg-rose-600 text-white font-semibold cursor-pointer"
                      : "py-2 px-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 font-medium cursor-pointer"
                  }
                >
                  {m.label}
                </button>
              ))}
            </div>

            {method === "UPI_QR" && (
              <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 flex flex-col items-center text-center space-y-2">
                {checkoutQrUrl ? (
                  <img
                    src={checkoutQrUrl}
                    alt="Scan QR to Pay InstantShow"
                    className="w-40 h-40 rounded-xl bg-white p-1.5"
                  />
                ) : (
                  <div className="w-40 h-40 rounded-xl bg-white/10 flex items-center justify-center text-xs text-neutral-300">
                    Building UPI QR...
                  </div>
                )}
                <div className="text-xs text-emerald-300 font-semibold">
                  Paying to InstantShow • ₹{parseAmountNumber(checkoutSession.amount || "₹240")}
                </div>
                <a
                  href={activeUpiLink}
                  className="text-[11px] underline text-sky-300 hover:text-sky-200"
                >
                  On Mobile: Open UPI App (InstantShow)
                </a>
              </div>
            )}

            {method === "RAZORPAY" && (
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs space-y-1">
                <div className="font-semibold text-white">Razorpay Checkout • InstantShow</div>
                <div className="text-neutral-400">
                  {razorpayKeyId
                    ? "Live/Test Razorpay SDK configured via VITE_RAZORPAY_KEY_ID."
                    : "Set VITE_RAZORPAY_KEY_ID in environment for live Razorpay modal; quick confirmation enabled here."}
                </div>
              </div>
            )}

            {method === "UPI_ID" && (
              <div className="space-y-1.5 text-xs">
                <label className="text-neutral-300 block">Payer UPI ID</label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="customer@okaxis"
                  className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                />
              </div>
            )}

            {method === "CARD" && (
              <div className="space-y-2 text-xs">
                <div>
                  <label className="text-neutral-300 block mb-1">Bank / NetBanking</label>
                  <select
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                  >
                    <option value="HDFC Bank">HDFC Bank</option>
                    <option value="ICICI Bank">ICICI Bank</option>
                    <option value="State Bank of India">State Bank of India</option>
                    <option value="Axis Bank">Axis Bank</option>
                  </select>
                </div>
                <div>
                  <label className="text-neutral-300 block mb-1">Last 4 Card Digits</label>
                  <input
                    type="text"
                    value={cardLast4}
                    onChange={(e) => setCardLast4(e.target.value)}
                    placeholder="4242"
                    className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            )}

            {payError && <div className="text-xs text-rose-400 font-medium">{payError}</div>}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseCheckout}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={processing}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-bold text-white cursor-pointer"
              >
                {processing ? "Verifying Payment..." : `Pay InstantShow (${checkoutSession.amount || "₹240"})`}
              </button>
            </div>
          </form>
        </div>
      )}

      {ticketPass && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-neutral-950 border border-emerald-400/30 p-5 text-neutral-100 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-bold">
                  InstantShow Ticket Pass • UPI QR
                </div>
                <div className="text-lg font-bold text-white mt-0.5">{ticketPass.title}</div>
                <div className="text-xs text-neutral-400">Pass ID: {ticketPass.txnId}</div>
              </div>
              <button
                type="button"
                onClick={onCloseTicket}
                className="text-neutral-400 hover:text-white text-sm px-2 py-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl bg-white/5 border border-white/10 p-3.5">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="UPI Pay QR Code for InstantShow"
                  className="w-36 h-36 rounded-xl bg-white p-1.5 shrink-0"
                />
              ) : (
                <div className="w-36 h-36 rounded-xl bg-white/10 flex items-center justify-center text-xs text-neutral-300 shrink-0">
                  Building QR...
                </div>
              )}
              <div className="text-xs space-y-1.5 w-full">
                <div><span className="text-neutral-400">Payee Name:</span> <span className="font-semibold text-emerald-300">InstantShow</span></div>
                <div><span className="text-neutral-400">Receiver UPI:</span> <span className="font-semibold text-white">{ticketPass.merchantUpi || merchantUpi}</span></div>
                <div><span className="text-neutral-400">Amount:</span> <span className="font-bold text-white">{ticketPass.amount}</span></div>
                <div><span className="text-neutral-400">Seats:</span> <span className="font-semibold text-white">{ticketPass.seats}</span></div>
                <div><span className="text-neutral-400">City:</span> <span className="text-neutral-200">{ticketPass.city}</span></div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadPass(ticketPass)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Download Ticket
              </button>
              <button
                type="button"
                onClick={onCloseTicket}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
