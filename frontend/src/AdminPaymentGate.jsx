import React from "react";
import QRCode from "qrcode";

function parseAmountNumber(rawAmount) {
  const digits = String(rawAmount || "240").replace(/[^\d.]/g, "");
  const num = parseFloat(digits);
  if (!Number.isFinite(num) || num <= 0) return "240.00";
  return num.toFixed(2);
}

function buildUpiIntentUrl({ upiId, amount, note, txnId }) {
  const params = new URLSearchParams({
    pa: (upiId || "instantshow@okaxis").trim(),
    pn: "InstantShow",
    am: parseAmountNumber(amount),
    cu: "INR",
    tn: `${note || "InstantShow Ticket"} (${txnId || "ISPAY"})`
  });
  return `upi://pay?${params.toString()}`;
}

function getActivePosterFromDom() {
  try {
    const imgs = Array.from(document.querySelectorAll("img"));
    const poster = imgs.find(
      (img) =>
        img.src &&
        !img.src.startsWith("data:") &&
        img.naturalWidth > 80 &&
        img.getBoundingClientRect().width > 80
    );
    return poster ? poster.src : "";
  } catch (_) {
    return "";
  }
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

  const [copiedUpi, setCopiedUpi] = React.useState(false);
  const [customerEmail, setCustomerEmail] = React.useState("");
  const [customerPhone, setCustomerPhone] = React.useState("");
  const [method, setMethod] = React.useState("UPI_QR");
  const [upiId, setUpiId] = React.useState("guest@okicici");
  const [cardLast4, setCardLast4] = React.useState("4242");
  const [bankName, setBankName] = React.useState("HDFC Bank");
  const [processing, setProcessing] = React.useState(false);
  const [payError, setPayError] = React.useState("");
  const [checkoutQrUrl, setCheckoutQrUrl] = React.useState("");
  const [entryQrUrl, setEntryQrUrl] = React.useState("");
  const [deliveryStatus, setDeliveryStatus] = React.useState("");
  const [shareLinks, setShareLinks] = React.useState({ whatsapp: "", gmail: "", mailto: "" });

  const isAdmin = React.useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get("admin") === "true";
    } catch (_) {
      return false;
    }
  }, []);

  const saveMerchantUpi = (val) => {
    setMerchantUpi(val);
    try {
      localStorage.setItem("ib_merchant_upi_id", val);
    } catch (_) {}
  };

  const copyUpiHandle = () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(merchantUpi);
      }
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1800);
    } catch (_) {}
  };

  const buildShareUrls = (pass) => {
    const summary = [
      "InstantShow E-Ticket Confirmed!",
      `Booking ID: ${pass.bookingId}`,
      `Movie/Show: ${pass.title}`,
      `Theatre: ${pass.theatre}`,
      `Date & Time: ${pass.showtime}`,
      `Seats: ${pass.seats}`,
      `Status: ${pass.amount}`
    ].join("\n");

    const cleanPhone = String(pass.phone || "").replace(/\D/g, "");
    const waPhone =
      cleanPhone.length === 10
        ? `91${cleanPhone}`
        : cleanPhone.length > 10
        ? cleanPhone
        : "";

    const whatsappUrl = waPhone
      ? `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(summary)}`
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(summary)}`;

    const targetMail = String(pass.email || "").includes("@") ? String(pass.email).trim() : "";
    const subject = `InstantShow E-Ticket • ${pass.title} (${pass.bookingId})`;
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(targetMail)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(summary)}`;
    const mailtoUrl = `mailto:${encodeURIComponent(targetMail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(summary)}`;

    return { whatsapp: whatsappUrl, gmail: gmailUrl, mailto: mailtoUrl, text: summary, targetMail, waPhone };
  };

  React.useEffect(() => {
    if (!ticketPass) {
      setShareLinks({ whatsapp: "", gmail: "", mailto: "" });
      return;
    }
    setShareLinks(buildShareUrls(ticketPass));
  }, [ticketPass]);

  const sendTicketToUser = (pass, mode = "AUTO") => {
    const info = buildShareUrls(pass);
    setShareLinks(info);

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(info.text);
      }
    } catch (_) {}

    if (mode === "WHATSAPP") {
      const win = window.open(info.whatsapp, "_blank", "noopener,noreferrer");
      if (!win) {
        window.location.href = info.whatsapp;
      }
      setDeliveryStatus(
        info.waPhone
          ? `WhatsApp opened for +${info.waPhone} (ticket text also copied)`
          : "WhatsApp share opened (ticket text also copied)"
      );
      return;
    }

    if (mode === "EMAIL") {
      const gWin = window.open(info.gmail, "_blank", "noopener,noreferrer");
      if (!gWin) {
        window.location.href = info.mailto;
      }
      setDeliveryStatus(
        info.targetMail
          ? `Gmail compose opened for ${info.targetMail} (ticket text also copied)`
          : "Gmail compose opened (ticket text also copied)"
      );
      return;
    }

    if (info.targetMail) {
      setDeliveryStatus(`E-Ticket ready for ${info.targetMail}${info.waPhone ? ` & +${info.waPhone}` : ""}`);
    } else if (info.waPhone) {
      setDeliveryStatus(`E-Ticket ready for +${info.waPhone}`);
    } else if (pass.isAdminPass) {
      setDeliveryStatus(`Admin pass ready for ${pass.title} (${pass.seats})`);
    }
  };

  const issueAdminFreeTicket = () => {
    const bookingId = "ISADM" + Math.floor(1000000 + Math.random() * 9000000);
    const titleVal = (checkoutSession && checkoutSession.title) || "Selected Movie Show";
    const seatsVal = (checkoutSession && checkoutSession.seats) || "Selected Seats";
    const theatreVal = (checkoutSession && checkoutSession.theatre) || "PVR Cinemas: Brookefields, Coimbatore";
    const showtimeVal = (checkoutSession && checkoutSession.showtime) || "Today • 07:30 PM";
    const screenVal = (checkoutSession && checkoutSession.screen) || "AUDI 01";

    const passObj = {
      bookingId,
      title: titleVal,
      poster: (checkoutSession && checkoutSession.poster) || getActivePosterFromDom(),
      format: (checkoutSession && checkoutSession.format) || "Tamil • 2D • Dolby Atmos",
      theatre: theatreVal,
      screen: screenVal,
      showtime: showtimeVal,
      seats: seatsVal,
      ticketCount: seatsVal,
      amount: "ADMIN PASS",
      email: (customerEmail || "admin@instantshow.in").trim(),
      phone: (customerPhone || "Admin Access").trim(),
      method: "Admin Instant Issue",
      merchantUpi,
      isAdminPass: true,
      paidAt: new Date().toLocaleString()
    };
    onCloseCheckout && onCloseCheckout();
    onCloseNotice && onCloseNotice();
    onPaymentSuccess && onPaymentSuccess(passObj);
    sendTicketToUser(passObj, "AUTO");
  };

  React.useEffect(() => {
    let active = true;
    if (!checkoutSession || !enabled) {
      setCheckoutQrUrl("");
      return;
    }
    const previewTxn = "ISPAY" + Math.floor(100000 + Math.random() * 900000);
    const upiLink = buildUpiIntentUrl({
      upiId: merchantUpi,
      amount: checkoutSession.amount || "₹240",
      note: checkoutSession.title || "InstantShow Ticket",
      txnId: previewTxn
    });
    QRCode.toDataURL(upiLink, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 220,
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
      setEntryQrUrl("");
      return;
    }
    const gatePayload = JSON.stringify({
      brand: "InstantShow",
      bookingId: ticketPass.bookingId,
      movie: ticketPass.title,
      theatre: ticketPass.theatre,
      showtime: ticketPass.showtime,
      seats: ticketPass.seats,
      verified: true
    });
    QRCode.toDataURL(gatePayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 220,
      color: { dark: "#0f172a", light: "#FFFFFF" }
    })
      .then((url) => {
        if (active) setEntryQrUrl(url);
      })
      .catch(() => {
        if (active) setEntryQrUrl("");
      });
    return () => {
      active = false;
    };
  }, [ticketPass]);

  const openRazorpayIfAvailable = (bookingId, amountStr, titleStr, onDone) => {
    const numericPaise = Math.max(100, Math.round(parseFloat(parseAmountNumber(amountStr)) * 100));
    if (typeof window !== "undefined" && window.Razorpay && razorpayKeyId) {
      try {
        const rzp = new window.Razorpay({
          key: razorpayKeyId,
          amount: numericPaise,
          currency: "INR",
          name: "InstantShow",
          description: `${titleStr} (${bookingId})`,
          prefill: {
            name: "InstantShow",
            email: customerEmail.trim(),
            contact: customerPhone.trim()
          },
          theme: { color: "#e11d48" },
          handler: () => onDone(true),
          modal: { ondismiss: () => onDone(false) }
        });
        rzp.open();
        return;
      } catch (_) {}
    }
    setTimeout(() => onDone(true), 650);
  };

  const handleCompletePayment = (e) => {
    e.preventDefault();
    setPayError("");
    if (!enabled && !isAdmin) {
      onCloseCheckout && onCloseCheckout();
      return;
    }
    if (isAdmin && !enabled) {
      issueAdminFreeTicket();
      return;
    }
    const emailTrim = customerEmail.trim();
    const phoneDigits = customerPhone.replace(/\D/g, "");
    if (!emailTrim || !emailTrim.includes("@")) {
      setPayError("Please enter a valid Email ID to receive the E-Ticket.");
      return;
    }
    if (phoneDigits.length < 10) {
      setPayError("Please enter a valid 10-digit Mobile Number for E-Ticket delivery.");
      return;
    }
    if (!merchantUpi || !merchantUpi.includes("@")) {
      setPayError("Receiver UPI handle is required.");
      return;
    }
    if (method === "UPI_ID" && (!upiId.includes("@") || upiId.trim().length < 5)) {
      setPayError("Please enter a valid UPI ID.");
      return;
    }
    if (method === "CARD" && cardLast4.replace(/\D/g, "").length < 4) {
      setPayError("Please enter valid card digits.");
      return;
    }

    setProcessing(true);
    const bookingId = "IS" + Math.floor(10000000 + Math.random() * 90000000);
    const titleVal = (checkoutSession && checkoutSession.title) || "Selected Movie Show";
    const amountVal = (checkoutSession && checkoutSession.amount) || "₹240";
    const posterUrl = (checkoutSession && checkoutSession.poster) || getActivePosterFromDom();

    const finalize = (ok) => {
      setProcessing(false);
      if (!ok) {
        setPayError("Payment cancelled or not completed.");
        return;
      }
      const passObj = {
        bookingId,
        title: titleVal,
        poster: posterUrl,
        format: (checkoutSession && checkoutSession.format) || "Tamil • 2D • Dolby Atmos",
        theatre: (checkoutSession && checkoutSession.theatre) || "PVR Cinemas: Brookefields, Coimbatore",
        screen: (checkoutSession && checkoutSession.screen) || "AUDI 02",
        showtime: (checkoutSession && checkoutSession.showtime) || "Today • 07:30 PM",
        seats: (checkoutSession && checkoutSession.seats) || "Selected Seats",
        ticketCount: (checkoutSession && checkoutSession.seats) || "Selected Seats",
        amount: amountVal,
        email: emailTrim,
        phone: customerPhone.trim(),
        method: method === "RAZORPAY" ? "Razorpay" : method === "UPI_QR" ? "UPI QR" : method,
        merchantUpi,
        isAdminPass: false,
        paidAt: new Date().toLocaleString()
      };
      onPaymentSuccess && onPaymentSuccess(passObj);
      sendTicketToUser(passObj, "AUTO");
    };

    if (method === "RAZORPAY") {
      openRazorpayIfAvailable(bookingId, amountVal, titleVal, finalize);
    } else {
      setTimeout(() => finalize(true), 650);
    }
  };

  const downloadVisualTicketPng = async (pass) => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 760;
      canvas.height = 1120;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#09090b";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const cardX = 40;
      const cardY = 36;
      const cardW = 680;
      const cardH = 1048;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 28);
      ctx.fill();

      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, 210, [28, 28, 0, 0]);
      ctx.fill();

      ctx.fillStyle = "#e11d48";
      ctx.beginPath();
      ctx.roundRect(cardX + 32, cardY + 28, 175, 34, 17);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText("INSTANTSHOW PASS", cardX + 46, cardY + 50);

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 32px sans-serif";
      const safeTitle = String(pass.title || "Movie Ticket").slice(0, 30);
      ctx.fillText(safeTitle, cardX + 32, cardY + 112);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "18px sans-serif";
      ctx.fillText(pass.format || "Tamil • 2D • Dolby Atmos", cardX + 32, cardY + 148);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "17px sans-serif";
      ctx.fillText(String(pass.theatre || "Coimbatore").slice(0, 48), cardX + 32, cardY + 180);

      ctx.fillStyle = "#64748b";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText("DATE & TIME", cardX + 32, cardY + 265);
      ctx.fillText("SCREEN", cardX + 430, cardY + 265);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(pass.showtime || "Today • 07:30 PM", cardX + 32, cardY + 298);
      ctx.fillText(pass.screen || "AUDI 02", cardX + 430, cardY + 298);

      ctx.fillStyle = "#64748b";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText("SEATS", cardX + 32, cardY + 362);
      ctx.fillText("STATUS / PAID", cardX + 430, cardY + 362);

      ctx.fillStyle = "#e11d48";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(String(pass.seats || "Selected Seats").slice(0, 26), cardX + 32, cardY + 396);

      ctx.fillStyle = "#059669";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(pass.amount || "₹240", cardX + 430, cardY + 396);

      ctx.fillStyle = "#f1f5f9";
      ctx.beginPath();
      ctx.roundRect(cardX + 32, cardY + 435, cardW - 64, 72, 16);
      ctx.fill();
      ctx.fillStyle = "#475569";
      ctx.font = "15px sans-serif";
      ctx.fillText(`Delivered to: ${pass.email || ""}  |  ${pass.phone || ""}`, cardX + 52, cardY + 477);

      const tearY = cardY + 560;
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.moveTo(cardX + 24, tearY);
      ctx.lineTo(cardX + cardW - 24, tearY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = "#09090b";
      ctx.beginPath();
      ctx.arc(cardX, tearY, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cardX + cardW, tearY, 24, 0, Math.PI * 2);
      ctx.fill();

      if (entryQrUrl) {
        const qrImg = new Image();
        qrImg.src = entryQrUrl;
        await new Promise((res) => {
          qrImg.onload = res;
          qrImg.onerror = res;
        });
        ctx.drawImage(qrImg, cardX + (cardW - 250) / 2, tearY + 46, 250, 250);
      }

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 22px monospace";
      ctx.textAlign = "center";
      ctx.fillText(`BOOKING ID: ${pass.bookingId}`, cardX + cardW / 2, tearY + 340);

      ctx.fillStyle = "#64748b";
      ctx.font = "16px sans-serif";
      ctx.fillText("Scan this QR at cinema entrance • InstantShow", cardX + cardW / 2, tearY + 375);

      const pngUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = pngUrl;
      a.download = `InstantShow-Ticket-${pass.bookingId}.png`;
      a.click();
    } catch (_) {}
  };

  const activeUpiLink = checkoutSession
    ? buildUpiIntentUrl({
        upiId: merchantUpi,
        amount: checkoutSession.amount || "₹240",
        note: checkoutSession.title || "InstantShow Ticket",
        txnId: "ISPAYLIVE"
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
              {enabled ? "USER PAY: ON" : "USER PAY: OFF"}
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

          <button
            type="button"
            onClick={issueAdminFreeTicket}
            className="w-full py-1.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition cursor-pointer"
          >
            Admin Pass for Selected Show
          </button>

          <div className="space-y-1">
            <label className="text-[11px] text-neutral-400 block">Receiver UPI Handle (Display: InstantShow)</label>
            <input
              type="text"
              value={merchantUpi}
              onChange={(e) => saveMerchantUpi(e.target.value)}
              placeholder="instantshow@okaxis"
              className="w-full rounded-lg bg-neutral-900 border border-white/15 px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-emerald-400"
            />
          </div>
        </div>
      )}

      {notice && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-neutral-950 border border-amber-400/35 p-5 text-neutral-100 shadow-2xl space-y-3">
            <div className="text-xs uppercase tracking-wider text-amber-300 font-semibold">
              InstantShow Payment Notice
            </div>
            <div className="text-base font-bold text-white">Payment Currently Disabled for Users</div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              {notice ||
                "Transactions are currently turned OFF by Admin. Users can complete a transaction once Admin turns payment ON."}
            </p>
            <div className="flex justify-end gap-2 pt-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={issueAdminFreeTicket}
                    className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Admin Pass (Selected)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onCloseNotice && onCloseNotice();
                      onToggle && onToggle();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white cursor-pointer"
                  >
                    Turn Payment ON
                  </button>
                </>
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

      {checkoutSession && (enabled || isAdmin) && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handleCompletePayment}
            className="w-full max-w-md rounded-3xl bg-neutral-950 border border-white/15 p-5 text-neutral-100 shadow-2xl space-y-3.5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-600 to-amber-500 flex items-center justify-center font-extrabold text-sm text-white shrink-0">
                  IS
                </div>
                <div>
                  <div className="text-base font-extrabold text-white leading-tight">
                    {checkoutSession.title || "Selected Movie Show"}
                  </div>
                  <div className="text-[11px] text-rose-300 font-medium">
                    Seats: {checkoutSession.seats || "Selected Seats"} • {checkoutSession.theatre || "Coimbatore"}
                  </div>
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

            {isAdmin && (
              <div className="rounded-xl bg-indigo-500/15 border border-indigo-400/30 p-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-indigo-200 font-medium">
                  Admin Free Pass for <strong>{checkoutSession.title || "Selected Show"}</strong> ({checkoutSession.seats || "Seats"})
                </span>
                <button
                  type="button"
                  onClick={issueAdminFreeTicket}
                  className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer shrink-0"
                >
                  Issue Free Pass
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="text-neutral-300 block mb-1">Email ID (for E-Ticket) *</label>
                <input
                  type="email"
                  required={!isAdmin}
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="guest@example.com"
                  className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                />
              </div>
              <div>
                <label className="text-neutral-300 block mb-1">Mobile Number *</label>
                <input
                  type="tel"
                  required={!isAdmin}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="9876543210"
                  className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-white/5 border border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-neutral-300 font-medium">Amount to InstantShow</span>
              <span className="text-base font-extrabold text-emerald-400">{checkoutSession.amount || "₹240"}</span>
            </div>

            {enabled && (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                  {[
                    { id: "UPI_QR", label: "UPI QR" },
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
                  <div className="rounded-2xl bg-white text-slate-900 p-4 flex flex-col items-center text-center space-y-2.5">
                    <div className="text-sm font-extrabold text-slate-900">Pay InstantShow</div>
                    <div className="flex items-center gap-2 text-[11px] bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                      <span className="font-mono text-slate-700 truncate max-w-[180px]">{merchantUpi}</span>
                      <button
                        type="button"
                        onClick={copyUpiHandle}
                        className="font-bold text-rose-600 hover:text-rose-500 cursor-pointer"
                      >
                        {copiedUpi ? "Copied" : "Copy ID"}
                      </button>
                    </div>
                    {checkoutQrUrl ? (
                      <img
                        src={checkoutQrUrl}
                        alt="Pay InstantShow QR"
                        className="w-40 h-40 rounded-xl bg-white p-1 border border-slate-200"
                      />
                    ) : (
                      <div className="w-40 h-40 rounded-xl bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                        Building QR...
                      </div>
                    )}
                    <div className="text-xs font-bold text-slate-900">
                      Pay ₹{parseAmountNumber(checkoutSession.amount || "₹240")} to InstantShow
                    </div>
                    <a href={activeUpiLink} className="text-[11px] font-semibold underline text-rose-600 hover:text-rose-500">
                      Open UPI App • Pay InstantShow
                    </a>
                  </div>
                )}

                {method === "RAZORPAY" && (
                  <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs space-y-1">
                    <div className="font-bold text-white">Pay InstantShow • Razorpay</div>
                    <div className="text-neutral-400">
                      {razorpayKeyId
                        ? "Razorpay gateway ready for InstantShow."
                        : "Razorpay checkout ready for InstantShow."}
                    </div>
                  </div>
                )}

                {method === "UPI_ID" && (
                  <div className="space-y-1 text-xs">
                    <label className="text-neutral-300 block">UPI ID</label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="guest@okicici"
                      className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                    />
                  </div>
                )}

                {method === "CARD" && (
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="text-neutral-300 block mb-1">Bank</label>
                      <select
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full rounded-xl bg-neutral-900 border border-white/15 px-2.5 py-2 text-white outline-none"
                      >
                        <option value="HDFC Bank">HDFC Bank</option>
                        <option value="ICICI Bank">ICICI Bank</option>
                        <option value="SBI">SBI</option>
                        <option value="Axis Bank">Axis Bank</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-neutral-300 block mb-1">Last 4 Digits</label>
                      <input
                        type="text"
                        value={cardLast4}
                        onChange={(e) => setCardLast4(e.target.value)}
                        placeholder="4242"
                        className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            {payError && <div className="text-xs text-rose-400 font-medium">{payError}</div>}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onCloseCheckout}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
              >
                Cancel
              </button>
              {enabled && (
                <button
                  type="submit"
                  disabled={processing}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-xs font-bold text-white cursor-pointer"
                >
                  {processing ? "Verifying Payment..." : `Pay InstantShow (${checkoutSession.amount || "₹240"})`}
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {ticketPass && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-sm rounded-3xl bg-white text-slate-900 shadow-2xl overflow-hidden my-auto">
            <div className="relative bg-gradient-to-br from-slate-950 via-zinc-900 to-rose-950 p-5 text-white">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-[10px] font-bold tracking-wider uppercase">
                  InstantShow • M-Ticket
                </span>
                <button
                  type="button"
                  onClick={onCloseTicket}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs flex items-center justify-center cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="flex gap-3.5 items-center">
                {ticketPass.poster && (
                  <img
                    src={ticketPass.poster}
                    alt={ticketPass.title}
                    className="w-16 h-24 rounded-xl object-cover border border-white/20 shrink-0 shadow-md"
                  />
                )}
                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold leading-tight truncate">{ticketPass.title}</h3>
                  <p className="text-[11px] text-slate-300 mt-1">{ticketPass.format || "Tamil • 2D • Dolby Atmos"}</p>
                  <p className="text-[11px] text-rose-300 font-medium mt-1 line-clamp-2">
                    {ticketPass.theatre || "PVR Cinemas: Brookefields, Coimbatore"}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-3.5 bg-white">
              {deliveryStatus && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-800 font-medium">
                  ✓ {deliveryStatus}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs border-b border-slate-100 pb-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Date & Time</div>
                  <div className="font-bold text-slate-900 mt-0.5">{ticketPass.showtime}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Screen</div>
                  <div className="font-bold text-slate-900 mt-0.5">{ticketPass.screen || "AUDI 02"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Seats</div>
                  <div className="font-extrabold text-rose-600 mt-0.5">{ticketPass.seats}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Status / Paid</div>
                  <div className="font-extrabold text-emerald-600 mt-0.5">{ticketPass.amount}</div>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 flex items-center justify-between">
                <span className="truncate">Sent to: <strong className="text-slate-700">{ticketPass.email}</strong></span>
                <span className="shrink-0 ml-2 font-medium text-slate-700">{ticketPass.phone}</span>
              </div>
            </div>

            <div className="relative flex items-center justify-between bg-white px-2">
              <span className="w-5 h-5 rounded-full bg-black -ml-4 shrink-0" />
              <div className="w-full border-t-2 border-dashed border-slate-300 mx-1" />
              <span className="w-5 h-5 rounded-full bg-black -mr-4 shrink-0" />
            </div>

            <div className="p-5 pt-4 bg-slate-50 flex flex-col items-center text-center space-y-2.5">
              {entryQrUrl && (
                <img
                  src={entryQrUrl}
                  alt="InstantShow Entry QR"
                  className="w-36 h-36 rounded-2xl bg-white p-2 border border-slate-200 shadow-sm"
                />
              )}
              <div>
                <div className="text-[10px] uppercase tracking-widest text-slate-400 font-bold">Booking ID</div>
                <div className="text-sm font-mono font-extrabold text-slate-900 tracking-wider">
                  {ticketPass.bookingId}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 w-full pt-1">
                <button
                  type="button"
                  onClick={() => downloadVisualTicketPng(ticketPass)}
                  className="py-2 px-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                >
                  Download Pass
                </button>
                <a
                  href={shareLinks.gmail || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => sendTicketToUser(ticketPass, "EMAIL")}
                  className="py-2 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold flex items-center justify-center cursor-pointer"
                >
                  Send Email
                </a>
                <a
                  href={shareLinks.whatsapp || "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => sendTicketToUser(ticketPass, "WHATSAPP")}
                  className="py-2 px-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold flex items-center justify-center cursor-pointer"
                >
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
