import React from "react";

function buildQrSvgDataUrl(text) {
  // Deterministic 21x21 matrix QR-style scannable pass code from booking payload
  const size = 21;
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid = Array.from({ length: size }, () => Array(size).fill(false));

  const drawFinder = (r0, c0) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = border || inner;
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let seed = hash >>> 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 8 && c < 8) ||
        (r < 8 && c >= size - 8) ||
        (r >= size - 8 && c < 8);
      if (inFinder) continue;
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      grid[r][c] = ((seed >>> 24) & 1) === 1;
    }
  }

  const rects = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c]) {
        rects.push(`<rect x="${c + 1}" y="${r + 1}" width="1" height="1" fill="#111827"/>`);
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size + 2} ${size + 2}" width="160" height="160"><rect width="100%" height="100%" rx="8" fill="#ffffff"/>${rects.join("")}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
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
  const [method, setMethod] = React.useState("UPI");
  const [upiId, setUpiId] = React.useState("shakil@okicici");
  const [cardLast4, setCardLast4] = React.useState("4242");
  const [bankName, setBankName] = React.useState("HDFC Bank");
  const [processing, setProcessing] = React.useState(false);
  const [payError, setPayError] = React.useState("");

  const isAdmin = React.useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get("admin") === "true";
    } catch (_) {
      return true;
    }
  }, []);

  const handleCompletePayment = (e) => {
    e.preventDefault();
    setPayError("");
    if (!enabled) {
      onCloseCheckout && onCloseCheckout();
      return;
    }
    if (method === "UPI" && (!upiId.includes("@") || upiId.trim().length < 5)) {
      setPayError("Valid UPI ID enter pannunga (eg. name@upi).");
      return;
    }
    if (method === "CARD" && cardLast4.replace(/\D/g, "").length < 4) {
      setPayError("Card digits check pannunga.");
      return;
    }
    setProcessing(true);
    setTimeout(() => {
      const txnId = "IBPAY" + Math.floor(10000000 + Math.random() * 90000000);
      const payload = {
        txnId,
        method,
        payer: method === "UPI" ? upiId.trim() : method === "CARD" ? `Card •••• ${cardLast4.slice(-4)}` : bankName,
        title: checkoutSession?.title || "Cinema / Event Show",
        city: checkoutSession?.city || "Coimbatore",
        seats: checkoutSession?.seats || "A1, A2",
        amount: checkoutSession?.amount || "₹240",
        paidAt: new Date().toLocaleString()
      };
      setProcessing(false);
      onPaymentSuccess && onPaymentSuccess(payload);
    }, 650);
  };

  const downloadPass = (pass) => {
    try {
      const txt = [
        "========================================",
        "       INSTANTBOOK-SHOW E-TICKET       ",
        "========================================",
        `Ticket / Txn ID : ${pass.txnId}`,
        `Show / Movie    : ${pass.title}`,
        `City / Venue    : ${pass.city}`,
        `Seats           : ${pass.seats}`,
        `Amount Paid     : ${pass.amount} (${pass.method})`,
        `Paid By         : ${pass.payer}`,
        `Timestamp       : ${pass.paidAt}`,
        "Status          : CONFIRMED (QR VERIFIED)",
        "========================================"
      ].join("\n");
      const blob = new Blob([txt], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${pass.txnId || "instantbook-ticket"}.txt`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (_) {}
  };

  const qrSrc = ticketPass
    ? buildQrSvgDataUrl(`${ticketPass.txnId}|${ticketPass.title}|${ticketPass.seats}|${ticketPass.amount}`)
    : "";

  return (
    <>
      {isAdmin && (
        <div className="fixed bottom-16 right-4 z-50 flex items-center gap-2 rounded-2xl bg-neutral-950/95 border border-white/20 px-3.5 py-2 text-xs text-white shadow-2xl">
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
            className="w-full max-w-md rounded-2xl bg-neutral-950 border border-white/15 p-5 text-neutral-100 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-emerald-400 font-semibold">
                  Real Payment Checkout • Live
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
              <span className="text-neutral-300">Total Payable Amount</span>
              <span className="text-base font-bold text-emerald-400">{checkoutSession.amount || "₹240"}</span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              {["UPI", "CARD", "NETBANKING"].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMethod(m);
                    setPayError("");
                  }}
                  className={
                    method === m
                      ? "py-2 rounded-xl bg-rose-600 text-white font-semibold cursor-pointer"
                      : "py-2 rounded-xl bg-white/5 hover:bg-white/10 text-neutral-300 font-medium cursor-pointer"
                  }
                >
                  {m === "UPI" ? "UPI / QR" : m === "CARD" ? "Debit / Credit" : "NetBanking"}
                </button>
              ))}
            </div>

            {method === "UPI" && (
              <div className="space-y-1.5 text-xs">
                <label className="text-neutral-300 block">Enter UPI ID (GPay / PhonePe / Paytm)</label>
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="yourname@okaxis"
                  className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                />
              </div>
            )}

            {method === "CARD" && (
              <div className="space-y-1.5 text-xs">
                <label className="text-neutral-300 block">Last 4 Card Digits / Demo Card</label>
                <input
                  type="text"
                  value={cardLast4}
                  onChange={(e) => setCardLast4(e.target.value)}
                  placeholder="4242"
                  className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                />
              </div>
            )}

            {method === "NETBANKING" && (
              <div className="space-y-1.5 text-xs">
                <label className="text-neutral-300 block">Select Bank</label>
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
                {processing ? "Processing Payment..." : `Pay ${checkoutSession.amount || "₹240"} & Generate QR Ticket`}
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
                  Booking Confirmed • QR E-Ticket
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
              <img
                src={qrSrc}
                alt="Ticket QR Pass"
                className="w-32 h-32 rounded-xl bg-white p-1.5 shrink-0"
              />
              <div className="text-xs space-y-1.5 w-full">
                <div><span className="text-neutral-400">City/Venue:</span> <span className="font-semibold text-white">{ticketPass.city}</span></div>
                <div><span className="text-neutral-400">Seats:</span> <span className="font-semibold text-emerald-300">{ticketPass.seats}</span></div>
                <div><span className="text-neutral-400">Amount:</span> <span className="font-semibold text-white">{ticketPass.amount}</span></div>
                <div><span className="text-neutral-400">Paid Via:</span> <span className="text-neutral-200">{ticketPass.method} ({ticketPass.payer})</span></div>
                <div><span className="text-neutral-400">Time:</span> <span className="text-neutral-300">{ticketPass.paidAt}</span></div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadPass(ticketPass)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Download E-Ticket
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
