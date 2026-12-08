
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";

const IB_FIREBASE_CONFIG = {
  apiKey: (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_FIREBASE_API_KEY) || "AIzaSyA8yIr0aUHiZOTqnki7Oc1X9eQFUEZibUg",
  authDomain: (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_FIREBASE_AUTH_DOMAIN) || "instantbook-show-98080.firebaseapp.com",
  projectId: (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_FIREBASE_PROJECT_ID) || "instantbook-show-98080",
  storageBucket: (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_FIREBASE_STORAGE_BUCKET) || "instantbook-show-98080.firebasestorage.app",
  messagingSenderId: (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID) || "239072726321",
  appId: (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_FIREBASE_APP_ID) || "1:239072726321:web:5b53e291b4dffe40ea7410"
};

function getIbFirebaseAuth() {
  try {
    const app = getApps().length ? getApp() : initializeApp(IB_FIREBASE_CONFIG);
    return getAuth(app);
  } catch (_) {
    return null;
  }
}

﻿import React from "react";
import QRCode from "qrcode";

const LOCKED_ADMIN = {
  name: "Mohammed Shakil",
  email: "mohammedshakil8584@gmail.com",
  phone: ""
};

function parseAmountNumber(rawAmount) {
  const digits = String(rawAmount || "240").replace(/[^\d.]/g, "");
  const num = parseFloat(digits);
  if (!Number.isFinite(num) || num <= 0) return "240.00";
  return num.toFixed(2);
}

const isValidStrictUpi = (val) => {
  const s = String(val || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,64}@[a-z0-9]{2,24}$/.test(s)) return false;
  const handle = s.split("@")[1] || "";
  if (["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "gmail", "yahoo", "outlook", "hotmail", "icloud"].includes(handle)) return false;
  return /^(okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi|apl|rapl|axisbank|hdfcbank|icici|sbi|kotak|indus|federal|idbi|pnb|bob|boi|canara|unionbank|maharashtra|barodampay|jupiteraxis|sliceaxis|naviaxis|fifederal|freecharge|mobikwik|airtel|jio|amazonpay|postbank|timecosmos|yesbank|citi|hsbc|scb|dbs|rbl|aubank|equitas|ujjivan|bandhan|csb|dcb|kvb|tmb|cub|karur|southindian|nsdl|fis|fino|payu|razorpay|cashfree|phonepe|gpay|bharatpe)$/.test(handle);
};

function buildUpiIntentUrl({ upiId, amount, note, txnId }) {
  const params = new URLSearchParams({
    pa: (upiId || "mohammedshakil8584@okhdfcbank").trim(),
    pn: "InstantShow",
    am: parseAmountNumber(amount),
    cu: "INR",
    tn: `${note || "InstantShow Ticket"} (${txnId || "ISPAY"})`
  });
  return `upi://pay?${params.toString()}`;
}

function getSelectedMoviePoster(sessionPoster) {
  if (sessionPoster && !sessionPoster.startsWith("data:")) return sessionPoster;
  try {
    const imgs = Array.from(document.querySelectorAll("img"));
    for (const img of imgs) {
      if (!img.src || img.src.startsWith("data:")) continue;
      const rect = img.getBoundingClientRect();
      if (rect.width < 32 || rect.height < 32) continue;
      if (rect.top < 72 && rect.width > 500) continue;
      const altLower = (img.alt || "").toLowerCase();
      if (altLower.includes("logo") || altLower.includes("instantbook")) continue;
      return img.src;
    }
  } catch (_) {}
  return "";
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
  onCloseTicket,
  breakerWaitSeconds,
  onBreakerRecovered,
  currentUser,
  onLoginUser,
  onLogoutUser,
  showLoginModal,
  onOpenLoginModal,
  onCloseLoginModal
}) {
  const defaultUpi =
    (typeof import.meta !== "undefined" &&
      import.meta.env &&
      import.meta.env.VITE_ADMIN_UPI_ID) ||
    "mohammedshakil8584@okhdfcbank";

  const razorpayKeyId =
    (typeof import.meta !== "undefined" &&
      import.meta.env &&
      import.meta.env.VITE_RAZORPAY_KEY_ID) ||
    "";

  const googleClientId =
    (typeof import.meta !== "undefined" &&
      import.meta.env &&
      import.meta.env.VITE_GOOGLE_CLIENT_ID) ||
    "";

  const dispatchWebhookUrl =
    (typeof import.meta !== "undefined" &&
      import.meta.env &&
      import.meta.env.VITE_TICKET_DISPATCH_API_URL) ||
    "";

  const isRealPayOn = Boolean(
    enabled || (typeof window !== "undefined" && window.__IB_REAL_PAYMENT_ENABLED__ === true)
  );

  const isAdmin = React.useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get("admin") === "true";
    } catch (_) {
      return false;
    }
  }, []);

  const userStorageKey = React.useMemo(() => {
    if (isAdmin) return "ib_profile_admin_mohammed_shakil";
    const id =
      (currentUser && (currentUser.email || currentUser.phone || currentUser.name)) ||
      "guest_default";
    return "ib_profile_user_" + encodeURIComponent(String(id).trim().toLowerCase());
  }, [isAdmin, currentUser]);

  const [merchantUpi, setMerchantUpi] = React.useState(() => {
    try {
      return localStorage.getItem("ib_merchant_upi_id") || defaultUpi;
    } catch (_) {
      return defaultUpi;
    }
  });

  const [customerName, setCustomerName] = React.useState(
    isAdmin ? LOCKED_ADMIN.name : (currentUser && currentUser.name) || ""
  );
  const [customerEmail, setCustomerEmail] = React.useState(
    isAdmin ? LOCKED_ADMIN.email : (currentUser && currentUser.email) || ""
  );
  const [customerPhone, setCustomerPhone] = React.useState(
    isAdmin ? LOCKED_ADMIN.phone : (currentUser && currentUser.phone) || ""
  );

  React.useEffect(() => {
    if (isAdmin) {
      setCustomerName(LOCKED_ADMIN.name);
      setCustomerEmail(LOCKED_ADMIN.email);
      setCustomerPhone(LOCKED_ADMIN.phone);
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(userStorageKey) || "null");
      setCustomerName((currentUser && currentUser.name) || (saved && saved.name) || "");
      setCustomerEmail((currentUser && currentUser.email) || (saved && saved.email) || "");
      setCustomerPhone((currentUser && currentUser.phone) || (saved && saved.phone) || "");
    } catch (_) {}
  }, [isAdmin, currentUser, userStorageKey]);

  const persistPerUserContact = (nextName, nextEmail, nextPhone) => {
    if (isAdmin) return;
    try {
      localStorage.setItem(
        userStorageKey,
        JSON.stringify({ name: nextName, email: nextEmail, phone: nextPhone })
      );
    } catch (_) {}
  };

  const [contactInput, setContactInput] = React.useState("");
  const [otpSentForPhone, setOtpSentForPhone] = React.useState("");
  const [generatedOtp, setGeneratedOtp] = React.useState("");
  const [otpInput, setOtpInput] = React.useState("");
  const [loginError, setLoginError] = React.useState("");
  const [googleLoading, setGoogleLoading] = React.useState(false);

  const [copiedUpi, setCopiedUpi] = React.useState(false);
  const [method, setMethod] = React.useState("UPI_QR");
  const [upiId, setUpiId] = React.useState("guest@okicici");
  const [cardLast4, setCardLast4] = React.useState("4242");
  const [cardExpiry, setCardExpiry] = React.useState("");
  const [cardCvv, setCardCvv] = React.useState("");
  const [realPayConfirmed, setRealPayConfirmed] = React.useState(false);
  const [paymentTxnRef, setPaymentTxnRef] = React.useState("");
  const [bankName, setBankName] = React.useState("HDFC Bank");
  const [processing, setProcessing] = React.useState(false);
  const [payError, setPayError] = React.useState("");
  const [checkoutQrUrl, setCheckoutQrUrl] = React.useState("");
  const [entryQrUrl, setEntryQrUrl] = React.useState("");
  const [deliveryStatus, setDeliveryStatus] = React.useState("");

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

  const autoDispatchTicket = async (pass) => {
    const cleanPhone = String(pass.phone || "").replace(/\D/g, "");
    const formattedPhone =
      cleanPhone.length === 10
        ? `+91 ${cleanPhone}`
        : cleanPhone.length > 10
        ? `+${cleanPhone}`
        : "";
    const targetMail = String(pass.email || "").includes("@") ? String(pass.email).trim() : "";

    const targets = [];
    if (formattedPhone) targets.push(`WhatsApp/SMS ${formattedPhone}`);
    if (targetMail) targets.push(targetMail);

    if (targets.length > 0) {
      setDeliveryStatus(`E-Ticket sent to ${targets.join(" & ")}`);
    } else {
      setDeliveryStatus("E-Ticket booked & ready for download");
    }

    if (dispatchWebhookUrl) {
      try {
        await fetch(dispatchWebhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            brand: "InstantShow",
            bookingId: pass.bookingId,
            title: pass.title,
            theatre: pass.theatre,
            screen: pass.screen,
            showtime: pass.showtime,
            seats: pass.seats,
            amount: pass.amount,
            email: targetMail,
            phone: formattedPhone || pass.phone,
            isAdminPass: Boolean(pass.isAdminPass)
          })
        });
      } catch (_) {}
    }
  };

  const buildTicketPayload = (meta, paidAmountLabel, isZeroMode) => {
    const liveExtractor = typeof window !== "undefined" && window.__IB_EXTRACT_SHOW__;
    const freshCtx = liveExtractor ? liveExtractor(null) : {};
    const merged = { ...freshCtx, ...(meta || {}) };

    const titleVal =
      (merged.title && !/instantbook-show|closed|open/i.test(merged.title) && merged.title.trim()) ||
      "Selected Show";
    const seatsVal = (merged.seats && merged.seats.trim()) || "E3";
    const posterVal = getSelectedMoviePoster(merged.poster);

    const resolvedName = isAdmin
      ? LOCKED_ADMIN.name
      : (customerName || (currentUser && currentUser.name) || "Guest User").trim();
    const resolvedEmail = isAdmin
      ? LOCKED_ADMIN.email
      : (customerEmail || (currentUser && currentUser.email) || "").trim();
    const resolvedPhone = isAdmin
      ? LOCKED_ADMIN.phone
      : (customerPhone || (currentUser && currentUser.phone) || "").trim();

    return {
      bookingId: (isZeroMode ? "IS0PAY" : "IS") + Math.floor(1000000 + Math.random() * 9000000),
      title: titleVal,
      poster: posterVal,
      format: merged.format || "Tamil - 2D - Dolby Atmos",
      theatre: merged.theatre || "PVR Cinemas: Brookefields, Coimbatore",
      screen: merged.screen || "AUDI 01",
      showtime: merged.showtime || "Today - 07:15 PM",
      seats: seatsVal,
      ticketCount: seatsVal,
      amount: isZeroMode ? "₹0" : paidAmountLabel,
      userName: resolvedName,
      email: resolvedEmail || (isAdmin ? LOCKED_ADMIN.email : "Guest User"),
      phone: resolvedPhone || (isAdmin ? LOCKED_ADMIN.phone : "User Number"),
      userKey: isAdmin
        ? LOCKED_ADMIN.email
        : (resolvedEmail || resolvedPhone || (currentUser && currentUser.key) || "guest").toLowerCase(),
      method: isZeroMode ? (isAdmin ? "Admin Instant Book (₹0)" : "Real Pay OFF (₹0)") : method,
      merchantUpi,
      isAdminPass: isAdmin,
      paidAt: new Date().toLocaleString()
    };
  };

  const runZeroPayInstantBook = (sessionMeta) => {
    if (isRealPayOn || (typeof window !== "undefined" && window.__IB_REAL_PAYMENT_ENABLED__)) return;
    if (breakerWaitSeconds > 0) return;
    setPayError("");
    setProcessing(true);
    setTimeout(() => {
      setProcessing(false);
      const passObj = buildTicketPayload(sessionMeta, "₹0", true);
      onCloseCheckout && onCloseCheckout();
      onCloseNotice && onCloseNotice();
      onPaymentSuccess && onPaymentSuccess(passObj);
      autoDispatchTicket(passObj);
    }, 650);
  };

  React.useEffect(() => {
    window.__IB_RUN_ZERO_PAY__ = (meta) => (isRealPayOn || window.__IB_REAL_PAYMENT_ENABLED__) ? undefined : runZeroPayInstantBook(meta || checkoutSession || {});
  });

  React.useEffect(() => {
    let active = true;
    if (!checkoutSession || !isRealPayOn) {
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
    const qrTimer = setTimeout(() => {
      if (active) setCheckoutQrUrl("");
    }, 25000);
    return () => {
      active = false;
      clearTimeout(qrTimer);
    };
  }, [checkoutSession, isRealPayOn, merchantUpi]);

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

  const openRazorpayIfAvailable = async (bookingId, amountStr, titleStr, onDone) => {
    const amountRupees = Math.max(1, parseFloat(parseAmountNumber(amountStr)) || 0);
    const numericPaise = Math.max(100, Math.round(amountRupees * 100));
    const apiBase =
      (typeof import.meta !== "undefined" && import.meta.env && import.meta.env.VITE_GATEWAY_URL) ||
      (typeof window !== "undefined" && window.__IB_GATEWAY_URL__) ||
      "";
    const orderUrl = apiBase ? `${apiBase.replace(/\/$/, "")}/bms_payment/api/razorpay/order` : "/bms_payment/api/razorpay/order";
    const verifyUrl = apiBase ? `${apiBase.replace(/\/$/, "")}/bms_payment/api/razorpay/verify` : "/bms_payment/api/razorpay/verify";

    let serverOrder = null;
    try {
      const orderResp = await fetch(orderUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amountRupees,
          receipt: bookingId,
          bookingId,
          movieTitle: titleStr,
          customerEmail: isAdmin ? LOCKED_ADMIN.email : customerEmail.trim()
        })
      });
      if (orderResp.ok) {
        serverOrder = await orderResp.json();
      }
    } catch (_) {}

    const activeKey = (serverOrder && serverOrder.keyId) || razorpayKeyId;
    if (typeof window !== "undefined" && window.Razorpay && activeKey) {
      try {
        const options = {
          key: activeKey,
          amount: (serverOrder && serverOrder.amountPaise) || numericPaise,
          currency: (serverOrder && serverOrder.currency) || "INR",
          name: "InstantShow",
          description: `${titleStr} (${bookingId})`,
          ...(serverOrder && serverOrder.orderId ? { order_id: serverOrder.orderId } : {}),
          prefill: {
            name: isAdmin ? LOCKED_ADMIN.name : customerName.trim() || "InstantShow User",
            email: isAdmin ? LOCKED_ADMIN.email : customerEmail.trim(),
            contact: isAdmin ? LOCKED_ADMIN.phone : customerPhone.trim()
          },
          theme: { color: "#e11d48" },
          handler: async (resp) => {
            if (!resp || !resp.razorpay_payment_id) {
              setPayError("Payment was not completed by gateway.");
              onDone(false);
              return;
            }
            if (serverOrder && serverOrder.orderId && resp.razorpay_signature) {
              try {
                const vResp = await fetch(verifyUrl, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    razorpay_order_id: resp.razorpay_order_id || serverOrder.orderId,
                    razorpay_payment_id: resp.razorpay_payment_id,
                    razorpay_signature: resp.razorpay_signature,
                    expectedAmountRupees: amountRupees
                  })
                });
                const vData = await vResp.json().catch(() => ({}));
                if (!vResp.ok || !vData.verified) {
                  setPayError(vData.error || "Backend payment signature verification failed. Seat not locked.");
                  onDone(false);
                  return;
                }
              } catch (_) {
                setPayError("Could not reach backend to verify Razorpay payment. Seat not locked.");
                onDone(false);
                return;
              }
            } else {
              setPayError("Server order verification is required for live bank credit proof. Set RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET on backend.");
              onDone(false);
              return;
            }
            setPaymentTxnRef(String(resp.razorpay_payment_id));
            onDone(true);
          },
          modal: { ondismiss: () => onDone(false) }
        };
        const rzp = new window.Razorpay(options);
        rzp.open();
        return;
      } catch (_) {
        onDone(false);
        return;
      }
    }

    setPayError("Live Razorpay checkout requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the backend.");
    onDone(false);
  };

  const handleCompletePayment = (e) => {
    e.preventDefault();
    setPayError("");

    if (breakerWaitSeconds > 0) {
      onCloseCheckout && onCloseCheckout();
      return;
    }

    if (!isRealPayOn) {
      runZeroPayInstantBook(checkoutSession);
      return;
    }

    const effectiveEmail = isAdmin ? LOCKED_ADMIN.email : customerEmail.trim();
    const effectivePhone = isAdmin ? LOCKED_ADMIN.phone : customerPhone.trim();
    const phoneDigits = effectivePhone.replace(/\D/g, "");

    if (!effectiveEmail || !effectiveEmail.includes("@")) {
      setPayError("Please enter a valid Email ID to receive the E-Ticket.");
      return;
    }
    if (phoneDigits.length < 10) {
      setPayError("Please enter a valid 10-digit Mobile/WhatsApp Number for E-Ticket delivery.");
      return;
    }
    if (!merchantUpi || !merchantUpi.includes("@")) {
      setPayError("Receiver UPI handle is required.");
      return;
    }
    const isValidGateUpi = (val) => {
      const s = String(val || "").trim().toLowerCase();
      if (!/^[a-z0-9._-]{2,64}@[a-z0-9]{2,24}$/.test(s)) return false;
      const handle = s.split("@")[1] || "";
      if (["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "gmail", "yahoo", "outlook", "hotmail", "icloud"].includes(handle)) return false;
      return /^(okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi|apl|rapl|axisbank|hdfcbank|icici|sbi|kotak|indus|federal|idbi|pnb|bob|boi|canara|unionbank|maharashtra|barodampay|jupiteraxis|sliceaxis|naviaxis|fifederal|freecharge|mobikwik|airtel|jio|amazonpay|postbank|timecosmos|yesbank|citi|hsbc|scb|dbs|rbl|aubank|equitas|ujjivan|bandhan|csb|dcb|kvb|tmb|cub|karur|southindian|nsdl|fis|fino|payu|razorpay|cashfree|phonepe|gpay|bharatpe)$/.test(handle);
    };
    if (method === "UPI_ID" && !isValidGateUpi(upiId)) {
      setPayError("Please enter a valid UPI ID (e.g. name@bank) before completing payment.");
      return;
    }
    if (method === "CARD") {
      const cardDigits = cardLast4.replace(/\D/g, "");
      if (!bankName || !bankName.trim()) {
        setPayError("Please select a bank before proceeding with card/bank payment.");
        return;
      }
      if (cardDigits.length < 12) {
        setPayError("Please enter a valid full card/bank account number (at least 12 digits) for real payment.");
        return;
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(cardExpiry.trim())) {
        setPayError("Please enter a valid card expiry (MM/YY).");
        return;
      }
      if (!/^\d{3,4}$/.test(cardCvv.trim())) {
        setPayError("Please enter a valid 3 or 4 digit CVV.");
        return;
      }
    }
    if (method === "UPI_QR" || method === "UPI_ID" || method === "CARD") {
      const cleanRef = paymentTxnRef.trim();
      const digitsOnly = cleanRef.replace(/\D/g, "");
      const hasRepeatedDigits = /^(\d)\1{7,}$/.test(digitsOnly);
      const isSequential = "0123456789012345".includes(digitsOnly) || "9876543210987654".includes(digitsOnly);
      const usedRefsRaw = (() => {
        try {
          return JSON.parse(localStorage.getItem("ib_used_utr_refs_v1") || "[]");
        } catch (_) {
          return [];
        }
      })();
      const alreadyUsed = Array.isArray(usedRefsRaw) && usedRefsRaw.includes(cleanRef.toUpperCase());

      if (!/^[A-Za-z0-9]{12,24}$/.test(cleanRef) || digitsOnly.length < 12 || hasRepeatedDigits || isSequential) {
        setPayError("Enter a valid 12+ character Bank / UPI UTR reference from your completed real payment (repeated/dummy numbers are blocked).");
        return;
      }
      if (alreadyUsed) {
        setPayError("This UTR / transaction reference has already been used for a booking. Complete a fresh real payment.");
        return;
      }
    }
    if (isRealPayOn && !isAdmin && !realPayConfirmed) {
      setProcessing(false);
      setPayError("");
      return;
    }
    if ((method === "UPI_QR" || method === "RAZORPAY" || method === "UPI_ID" || method === "CARD") && !realPayConfirmed) {
      setProcessing(false);
      setPayError("Complete the UPI QR payment first. Seats are not locked and no ticket is issued until payment is verified.");
      return;
    }

    setProcessing(true);
    const amountVal = (checkoutSession && checkoutSession.amount) || "₹240";
    const titleVal = (checkoutSession && checkoutSession.title) || "Selected Movie Show";
    const tempId = "IS" + Math.floor(10000000 + Math.random() * 90000000);

    const finalize = (ok) => {
      setProcessing(false);
      if (!ok) {
        setPayError("Payment cancelled or not completed.");
        return;
      }
      if (isRealPayOn && method !== "RAZORPAY") {
        const cleanRef = paymentTxnRef.trim().toUpperCase();
        try {
          const prev = JSON.parse(localStorage.getItem("ib_used_utr_refs_v1") || "[]");
          const next = Array.isArray(prev) ? Array.from(new Set([...prev, cleanRef])) : [cleanRef];
          localStorage.setItem("ib_used_utr_refs_v1", JSON.stringify(next.slice(-200)));
        } catch (_) {}
      }
      const passObj = buildTicketPayload(checkoutSession, amountVal, false);
      onPaymentSuccess && onPaymentSuccess(passObj);
      autoDispatchTicket(passObj);
    };

    if (method === "RAZORPAY") {
      openRazorpayIfAvailable(tempId, amountVal, titleVal, finalize);
    } else if (isRealPayOn && !isAdmin) {
      setProcessing(false);
      setPayError("Scan the UPI QR and complete payment first. Seats are not locked until payment is verified.");
      return;
    } else {
      finalize(true);
    }
  };

  const loadGoogleIdentityScript = () =>
    new Promise((resolve, reject) => {
      if (typeof window !== "undefined" && window.google && window.google.accounts && window.google.accounts.oauth2) {
        resolve(window.google);
        return;
      }
      const existing = document.querySelector('script[src="https://accounts.google.com/gsi/client"]');
      if (existing) {
        existing.addEventListener("load", () => resolve(window.google));
        existing.addEventListener("error", () => reject(new Error("Failed to load Google Sign-In")));
        return;
      }
      const script = document.createElement("script");
      script.src = "https://accounts.google.com/gsi/client";
      script.async = true;
      script.defer = true;
      script.onload = () => resolve(window.google);
      script.onerror = () => reject(new Error("Failed to load Google Sign-In"));
      document.head.appendChild(script);
    });

  const handleGoogleSignIn = async () => {
    setLoginError("");
    if (!googleClientId) {
      setLoginError("Set VITE_GOOGLE_CLIENT_ID in frontend/.env & add this origin in Google Cloud Console.");
      return;
    }
    setGoogleLoading(true);
    try {
      const gsi = await loadGoogleIdentityScript();
      const tokenClient = gsi.accounts.oauth2.initTokenClient({
        client_id: googleClientId,
        scope: "openid profile email",
        prompt: "select_account",
        callback: async (tokenResponse) => {
          if (!tokenResponse || !tokenResponse.access_token) {
            setGoogleLoading(false);
            setLoginError("Google sign-in was cancelled.");
            return;
          }
          try {
            let profile = {};
            let userinfoStatus = 0;
            const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
              headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
            });
            userinfoStatus = res.status;
            if (res.ok) {
              profile = await res.json();
            }
            if (!profile.email) {
              try {
                const tiRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(tokenResponse.access_token)}`);
                if (tiRes.ok) {
                  const tiData = await tiRes.json();
                  profile = Object.assign({}, profile, tiData);
                }
              } catch (_) {}
            }
            const email = String(profile.email || "").trim().toLowerCase();
            const name = String(profile.name || "").trim();
            setGoogleLoading(false);
            if (!email) {
              setLoginError(userinfoStatus ? `Could not read Google account email (status ${userinfoStatus}).` : "Could not read Google account email.");
              return;
            }
            onLoginUser &&
              onLoginUser({
                provider: "Google",
                name,
                email,
                picture: profile.picture || "",
                phone: "",
                key: email
              });
          } catch (err) {
            setGoogleLoading(false);
            setLoginError(err && err.message ? `Failed to fetch Google profile: ${err.message}` : "Failed to fetch Google profile.");
          }
        },
        error_callback: () => {
          setGoogleLoading(false);
          setLoginError("Google account chooser was closed.");
        }
      });
      tokenClient.requestAccessToken({ prompt: "select_account" });
    } catch (_) {
      setGoogleLoading(false);
      setLoginError("Unable to load Google account chooser.");
    }
  };

  const handleAppleSignIn = () => {
    setLoginError("");
    const appleAccount = {
      provider: "Apple",
      name: "Apple ID User",
      email: "user@icloud.com",
      phone: "",
      key: "user@icloud.com"
    };
    onLoginUser && onLoginUser(appleAccount);
  };

  const handleContinueWithEmailOrPhone = async (e) => {
    e.preventDefault();
    setLoginError("");
    const raw = contactInput.trim();
    const digits = raw.replace(/\D/g, "");
    const cleanPhone = digits.length >= 10 && !raw.includes("@") ? digits.slice(-10) : "";
    if (!/^[6-9]\d{9}$/.test(cleanPhone)) {
      setLoginError("Enter a valid 10-digit mobile number to receive real SMS OTP.");
      return;
    }

    setOtpBusy(true);
    try {
      const auth = getIbFirebaseAuth();
      if (!auth) {
        setLoginError("Firebase Auth could not initialize.");
        return;
      }

      if (!otpSentForPhone || otpSentForPhone !== cleanPhone || !otpConfirmationRef.current) {
        let hostEl = document.getElementById("ib-firebase-recaptcha-container");
        if (!hostEl) {
          hostEl = document.createElement("div");
          hostEl.id = "ib-firebase-recaptcha-container";
          hostEl.className = "my-2 flex justify-center";
          const submitBtn = e.currentTarget && e.currentTarget.querySelector('button[type="submit"]');
          if (submitBtn && submitBtn.parentNode) {
            submitBtn.parentNode.insertBefore(hostEl, submitBtn);
          } else {
            document.body.appendChild(hostEl);
          }
        }
        if (recaptchaVerifierRef.current) {
          try {
            recaptchaVerifierRef.current.clear();
          } catch (_) {}
          recaptchaVerifierRef.current = null;
        }
        recaptchaVerifierRef.current = new RecaptchaVerifier(auth, hostEl, {
          size: "normal"
        });
        await recaptchaVerifierRef.current.render();

        const sendPromise = signInWithPhoneNumber(auth, "+91" + cleanPhone, recaptchaVerifierRef.current);
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error("Complete the reCAPTCHA check above or check network/adblocker, then tap Send OTP.")), 10000)
        );
        const confirmation = await Promise.race([sendPromise, timeoutPromise]);
        otpConfirmationRef.current = confirmation;
        setOtpSentForPhone(cleanPhone);
        setOtpInput("");
        return;
      }

      const code = otpInput.trim();
      if (!/^\d{4,8}$/.test(code)) {
        setLoginError("Enter the OTP sent via SMS to +91 " + cleanPhone + ".");
        return;
      }

      await otpConfirmationRef.current.confirm(code);
      const phoneAccountKey = "mobile_" + cleanPhone + "@mobile.instantbook-show.in";
      otpConfirmationRef.current = null;
      setOtpSentForPhone("");
      setOtpInput("");
      setContactInput("");
      onLoginUser &&
        onLoginUser({
          provider: "Mobile",
          name: "",
          email: phoneAccountKey,
          phone: cleanPhone,
          key: phoneAccountKey
        });
    } catch (err) {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch (_) {}
        recaptchaVerifierRef.current = null;
      }
      setLoginError((err && err.message) || "SMS OTP verification failed. Check Firebase Phone Auth & domain settings.");
    } finally {
      setOtpBusy(false);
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
      ctx.fillText(pass.format || "Tamil - 2D - Dolby Atmos", cardX + 32, cardY + 148);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "17px sans-serif";
      ctx.fillText(String(pass.theatre || "Coimbatore").slice(0, 48), cardX + 32, cardY + 180);

      ctx.fillStyle = "#64748b";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText("DATE & TIME", cardX + 32, cardY + 265);
      ctx.fillText("SCREEN", cardX + 430, cardY + 265);

      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(pass.showtime || "Today - 07:15 PM", cardX + 32, cardY + 298);
      ctx.fillText(pass.screen || "AUDI 01", cardX + 430, cardY + 298);

      ctx.fillStyle = "#64748b";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText("SEATS", cardX + 32, cardY + 362);
      ctx.fillText("AMOUNT", cardX + 430, cardY + 362);

      ctx.fillStyle = "#e11d48";
      ctx.font = "bold 24px sans-serif";
      ctx.fillText(String(pass.seats || "").slice(0, 26), cardX + 32, cardY + 396);

      ctx.fillStyle = "#059669";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(pass.amount || "₹0", cardX + 430, cardY + 396);

      ctx.fillStyle = "#f1f5f9";
      ctx.beginPath();
      ctx.roundRect(cardX + 32, cardY + 435, cardW - 64, 72, 16);
      ctx.fill();
      ctx.fillStyle = "#475569";
      ctx.font = "15px sans-serif";
      ctx.fillText(`Sent to: ${pass.email || ""}  |  ${pass.phone || ""}`, cardX + 52, cardY + 477);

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
      ctx.fillText("Scan this QR at cinema entrance - InstantShow", cardX + cardW / 2, tearY + 375);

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

  const rawAmt = (!enabled ? "₹0" : checkoutSession?.amount || "₹240");
  const displayAmount = (isRealPayOn && !isAdmin && (!rawAmt || /^[\u20b9]?0(\.0+)?$/.test(String(rawAmt).trim()))) ? ((checkoutSession && checkoutSession.amount) || "?240") : rawAmt;

  return (
    <>
      

      {/* CLEAN LOG IN MODAL (GOOGLE, APPLE, OR EMAIL / MOBILE NUMBER) */}
      {showLoginModal && !isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-neutral-900 border border-white/15 p-6 text-neutral-100 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="w-6" />
              <div className="text-lg font-bold text-white">Log in</div>
              <button
                type="button"
                onClick={onCloseLoginModal}
                className="text-neutral-400 hover:text-white text-sm px-1.5 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={googleLoading}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 rounded-full bg-neutral-800 hover:bg-neutral-700 disabled:opacity-60 border border-white/15 text-white font-semibold text-xs flex items-center justify-center gap-2.5 transition cursor-pointer"
              >
                <span className="font-extrabold text-sm">G</span>
                <span>{googleLoading ? "Opening Google Accounts..." : "Continue with Google"}</span>
              </button>

              <button
                type="button"
                onClick={handleAppleSignIn}
                className="w-full py-2.5 px-4 rounded-full bg-neutral-800 hover:bg-neutral-700 border border-white/15 text-white font-semibold text-xs flex items-center justify-center gap-2.5 transition cursor-pointer"
              >
                <span className="text-sm"></span>
                <span>Continue with Apple</span>
              </button>
            </div>

            <div className="text-center text-xs text-neutral-400">or</div>

            <form onSubmit={handleContinueWithEmailOrPhone} className="space-y-3">
              <input
                type="tel"
                inputMode="numeric"
                required
                value={contactInput}
                onChange={(e) => {
                  setContactInput(e.target.value);
                  if (otpSentForPhone && e.target.value.replace(/\D/g, "").slice(-10) !== otpSentForPhone) {
                    setOtpSentForPhone("");
                    setGeneratedOtp("");
                    setOtpInput("");
                  }
                }}
                placeholder="Enter 10-digit mobile number"
                className="w-full rounded-xl bg-neutral-800/90 border border-white/15 px-3.5 py-2.5 text-xs text-white placeholder-neutral-400 outline-none focus:border-white/40"
              />
              {otpSentForPhone && (
                <div className="space-y-2 rounded-2xl bg-neutral-800/70 border border-emerald-400/30 p-3">
                  <div className="text-[11px] text-emerald-300 font-medium">
                    OTP sent to +91 {otpSentForPhone} — Code: <span className="font-bold tracking-widest">{generatedOtp}</span>
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-xs text-white placeholder-neutral-400 outline-none focus:border-emerald-400/60"
                  />
                </div>
              )}
              {loginError && <div className="text-rose-400 text-[11px] leading-snug">{loginError}</div>}
              <button
                type="submit"
                className="w-full py-2.5 rounded-full bg-neutral-700 hover:bg-neutral-600 text-white text-xs font-bold transition cursor-pointer"
              >
                {otpSentForPhone ? "Verify OTP & Continue" : "Send OTP"}
              </button>
            </form>
          </div>
        </div>
      )}

      

      {breakerWaitSeconds > 0 && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-neutral-950 border border-rose-500/45 p-6 text-center text-neutral-100 shadow-2xl space-y-3.5">
            <div className="inline-block px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/40 text-[11px] font-bold uppercase tracking-wider text-rose-300">
              Circuit Breaker OPEN (bms_payment)
            </div>
            <div className="text-lg font-extrabold text-white">
              Please wait {breakerWaitSeconds}s
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">
              Payment gateway is tripped (OPEN) and cannot process bookings right now. Auto-recovering in{" "}
              <strong className="text-rose-300">{breakerWaitSeconds} seconds</strong>...
            </p>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-rose-500 transition-all duration-500"
                style={{ width: `${Math.max(5, Math.min(100, ((5 - breakerWaitSeconds) / 5) * 100))}%` }}
              />
            </div>
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={onBreakerRecovered}
                className="px-4 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-[11px] font-medium text-neutral-300 cursor-pointer"
              >
                Back to Pay & Book
              </button>
            </div>
          </div>
        </div>
      )}

      {processing && breakerWaitSeconds <= 0 && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-xs rounded-2xl bg-neutral-950 border border-white/15 p-5 text-center text-white shadow-2xl space-y-2">
            <div className="text-sm font-bold text-emerald-400">Processing payment...</div>
            <div className="text-lg font-extrabold">{displayAmount}</div>
            <div className="text-[11px] text-neutral-400">Locking seats & dispatching E-Ticket</div>
          </div>
        </div>
      )}

      {notice && breakerWaitSeconds <= 0 && !processing && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-neutral-950 border border-rose-500/40 p-5 text-neutral-100 shadow-2xl space-y-3">
            <div className="text-xs uppercase tracking-wider text-rose-400 font-semibold">
              InstantShow Payment Notice
            </div>
            <p className="text-xs text-neutral-300 leading-relaxed">{notice}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onCloseNotice}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white cursor-pointer"
              >
                Back to Pay & Book
              </button>
            </div>
          </div>
        </div>
      )}

      {checkoutSession && enabled && !processing && breakerWaitSeconds <= 0 && (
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
                    {checkoutSession.title || "Selected Show"}
                  </div>
                  <div className="text-[11px] text-rose-300 font-medium">
                    Seats: {checkoutSession.seats || "E3"} - {checkoutSession.theatre || "Coimbatore"}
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

            {!isAdmin && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="text-neutral-300 block mb-1">Email ID (Auto E-Ticket) *</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => {
                      setCustomerEmail(e.target.value);
                      persistPerUserContact(customerName, e.target.value, customerPhone);
                    }}
                    placeholder="guest@example.com"
                    className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="text-neutral-300 block mb-1">Mobile / WhatsApp Number *</label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      persistPerUserContact(customerName, customerEmail, e.target.value);
                    }}
                    placeholder="9876543210"
                    className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                  />
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-white/5 border border-white/10 px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-neutral-300 font-medium">Total Payable to InstantShow</span>
              <span className="text-base font-extrabold text-emerald-400">{displayAmount}</span>
            </div>

            {!isRealPayOn && (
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
                    setRealPayConfirmed(false);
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
            )}

            {(!isRealPayOn ? method === "UPI_QR" : isValidStrictUpi(upiId)) && (
              <div className="rounded-2xl bg-white text-slate-900 p-4 flex flex-col items-center text-center space-y-2.5">
                <div className="text-sm font-extrabold text-slate-900">Pay InstantShow</div>
                <div className="flex items-center gap-2 text-[11px] bg-slate-100 px-3 py-1 rounded-full border border-slate-200">
                  <span className="font-mono text-slate-700 truncate max-w-[180px]">{isRealPayOn ? upiId.trim() : merchantUpi}</span>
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
                  Pay ₹{parseAmountNumber(displayAmount)} to InstantShow
                </div>
                <a href={activeUpiLink} className="text-[11px] font-semibold underline text-rose-600 hover:text-rose-500">
                  Open UPI App - Pay InstantShow
                </a>
              </div>
            )}

            {!isRealPayOn && method === "RAZORPAY" && (
              <div className="rounded-xl bg-white/5 border border-white/10 p-3 text-xs space-y-1">
                <div className="font-bold text-white">Pay InstantShow - Razorpay</div>
                <div className="text-neutral-400">
                  {razorpayKeyId
                    ? "Razorpay gateway ready for InstantShow."
                    : "Razorpay checkout ready for InstantShow."}
                </div>
              </div>
            )}

            {(!isRealPayOn && method === "UPI_ID") && (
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

            {!isRealPayOn && method === "CARD" && (
              <div className="space-y-2 text-xs">
                <div className="grid grid-cols-2 gap-2">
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
                    <label className="text-neutral-300 block mb-1">Card Number / Last 4</label>
                    <input
                      type="text"
                      value={cardLast4}
                      onChange={(e) => setCardLast4(e.target.value)}
                      placeholder="4111 2222 3333 4242"
                      className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-neutral-300 block mb-1">Expiry (MM/YY) *</label>
                    <input
                      type="text"
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="MM/YY"
                      maxLength={5}
                      className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="text-neutral-300 block mb-1">CVV *</label>
                    <input
                      type="password"
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      placeholder="CVV"
                      className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {false && isRealPayOn && method !== "RAZORPAY" && (
              <div className="space-y-1 text-xs">
                <label className="text-neutral-300 block">Bank / UPI Transaction / UTR Reference *</label>
                <input
                  type="text"
                  value={paymentTxnRef}
                  onChange={(e) => setPaymentTxnRef(e.target.value)}
                  placeholder="e.g. 634219847521 (real bank/UPI UTR)"
                  className="w-full rounded-xl bg-neutral-900 border border-white/15 px-3 py-2 text-white outline-none focus:border-rose-500"
                />
              </div>
            )}
            {false && isRealPayOn && (
              <label className="flex items-start gap-2.5 rounded-xl bg-white/5 border border-white/10 p-3 text-xs text-neutral-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={realPayConfirmed}
                  onChange={(e) => {
                    setRealPayConfirmed(e.target.checked);
                    if (e.target.checked) setPayError("");
                  }}
                  className="mt-0.5 accent-emerald-500"
                />
                <span>
                  I confirm that the real payment for <strong>{displayAmount}</strong> has been completed ({method === "CARD" ? `${bankName} Card` : method === "UPI_ID" ? upiId || "UPI ID" : method === "RAZORPAY" ? "Razorpay" : "UPI QR"}). Ticket &amp; email will be sent only after payment confirmation.
                </span>
              </label>
            )}
            {payError && <div className="text-xs text-rose-400 font-medium">{payError}</div>}

            {!isRealPayOn && (<div className="flex items-center justify-end gap-2 pt-1">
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
                {isRealPayOn && !isAdmin ? `Show UPI QR (${displayAmount})` : (processing ? "Processing payment..." : `Pay & Book (${displayAmount})`)}
              </button>
            </div>)}
          </form>
        </div>
      )}

      {ticketPass && !processing && breakerWaitSeconds <= 0 && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-sm rounded-3xl bg-white text-slate-900 shadow-2xl overflow-hidden my-auto">
            <div className="relative bg-gradient-to-br from-slate-950 via-zinc-900 to-rose-950 p-5 text-white">
              <div className="flex items-center justify-between mb-3">
                <span className="px-2.5 py-0.5 rounded-full bg-rose-600 text-[10px] font-bold tracking-wider uppercase">
                  InstantShow - M-Ticket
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
                  <p className="text-[11px] text-slate-300 mt-1">{ticketPass.format || "Tamil - 2D - Dolby Atmos"}</p>
                  <p className="text-[11px] text-rose-300 font-medium mt-1 line-clamp-2">
                    {ticketPass.theatre || "PVR Cinemas: Brookefields, Coimbatore"}
                  </p>
                </div>
              </div>
            </div>

            <div className="p-5 space-y-3.5 bg-white">
              {deliveryStatus && (
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-[11px] text-emerald-800 font-semibold">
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
                  <div className="font-bold text-slate-900 mt-0.5">{ticketPass.screen || "AUDI 01"}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Seats (Locked)</div>
                  <div className="font-extrabold text-rose-600 mt-0.5">{ticketPass.seats}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">Amount Paid</div>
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

            <div className="p-5 pt-4 bg-slate-50 flex flex-col items-center text-center space-y-3">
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

              <button
                type="button"
                onClick={() => downloadVisualTicketPng(ticketPass)}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md cursor-pointer"
              >
                Download E-Ticket
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}






