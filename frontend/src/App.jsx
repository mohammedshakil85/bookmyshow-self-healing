if (typeof Node !== "undefined" && Node.prototype && !Node.prototype.__ibSafeRemoveChild) {
  const origRemoveChild = Node.prototype.removeChild;
  Node.prototype.__ibSafeRemoveChild = true;
  Node.prototype.removeChild = function (child) {
    if (!child || child.parentNode !== this) return child;
    return origRemoveChild.call(this, child);
  };
}
import AdminPaymentGate from "./AdminPaymentGate";
import React, { useEffect, useState, useRef } from "react";
import {
  Ticket,
  CreditCard,
  ShieldAlert,
  CheckCircle2,
  Sparkles,
  RefreshCw,
  Flame,
  Search,
  MapPin,
  Clock,
  Film,
  RotateCcw,
  Menu,
  X,
  User,
  Mail,
  Phone,
  LogOut,
  Calendar,
  Star,
  Tv,
  Trophy,
  Music,
  ChevronRight,
  Database,
} from "lucide-react";

const GATEWAY_URL = "https://bookmyshow-self-healing.onrender.com";
const DEFAULT_ROWS = ["A", "B", "C", "D", "E"];
const DEFAULT_COLS = [1, 2, 3, 4, 5, 6, 7, 8];
const TOTAL_SEATS = DEFAULT_ROWS.length * DEFAULT_COLS.length;

function getShowSeatLayout(show) {
  if (!show) {
    return { rows: DEFAULT_ROWS, cols: DEFAULT_COLS, totalSeats: TOTAL_SEATS };
  }
  const cat = String(show.category || "").toLowerCase();
  const title = String(show.title || "").toLowerCase();
  const theater = String(show.theater || "").toLowerCase();
  const hash = Array.from(String(show._id || show.title || "")).reduce(
    (acc, ch) => acc + ch.charCodeAt(0),
    0
  );

  if (cat.includes("sport") || /ipl|isl|kabaddi|stadium|arena/.test(title + " " + theater)) {
    const rows = ["P", "G", "S", "N", "E", "V"];
    const cols = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    return { rows, cols, totalSeats: rows.length * cols.length };
  }
  if (cat.includes("event") || /tour|concert|standup|grounds|complex|academy/.test(title + " " + theater)) {
    const rows = ["F", "M", "B", "L", "T"];
    const cols = [1, 2, 3, 4, 5, 6, 7, 8, 9];
    return { rows, cols, totalSeats: rows.length * cols.length };
  }
  if (cat.includes("re-release") || /imax|4k|remastered/.test(title + " " + (show.showtime || "").toLowerCase())) {
    const rows = ["R", "S", "T", "U", "V", "W"];
    const cols = [1, 2, 3, 4, 5, 6, 7, 8];
    return { rows, cols, totalSeats: rows.length * cols.length };
  }
  if (cat.includes("premier") || cat.includes("stream")) {
    const rows = ["A", "B", "C", "D"];
    const cols = [1, 2, 3, 4, 5, 6];
    return { rows, cols, totalSeats: rows.length * cols.length };
  }

  const rowSets = [
    ["A", "B", "C", "D", "E"],
    ["A", "B", "C", "D", "E", "F"],
    ["D", "E", "F", "G", "H"],
  ];
  const colSets = [
    [1, 2, 3, 4, 5, 6, 7, 8],
    [1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 2, 3, 4, 5, 6, 7],
  ];
  const rows = rowSets[hash % rowSets.length];
  const cols = colSets[hash % colSets.length];
  return { rows, cols, totalSeats: rows.length * cols.length };
}


const CUSTOM_POSTER_MAP = {
  "Parasakthi": "https://mir-s3-cdn-cf.behance.net/project_modules/max_1200_webp/2b0f1d218024629.679a5c1c4868c.jpg",
  "Karuppu": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRGGNh948b6iGf6_e3t0h8pge2lPW4PU6YaEvaNzWmU9g&s=10",
  "Vaa Vaathiyaar": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQrDd43GNPYRLQQo2utu2WbYXluTmcoWr-7bLWO4NvlXg&s=10",
  "Thalaivar Thambi Thalaimaiyil": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQIrpuojx7iiv1RCOV7UnWaTAv3-pQZmWnHD-Wvyvolng&s=10",
  "With Love": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSNd7gF0XwdwC27eZfMxb4fBB6vgqvKPcILVvSmjMBS7A&s=10",
  "My Lord": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRn5ehnCIIq0xGrOuNwDex97oli3Uu4hSYYVqGYiKiO3g&s=10",
  "Lucky the Superstar": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSJOrfP-9WA5zh5jlfksX9jD8mwW2U7SlOigs9qLvBoaQ&s=10",
  "Avengers: Doomsday": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRa8kk--_y-UNyzEUvm7x98NT3kw_LxY-aYm8q5ctSWCQ&s=10",
  "Spider-Man: Brand New Day": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTGfr8YxGsVEeqvEIFb2a7MY8v5g2V6wwcwmWTPegFjaQ&s=10",
  "Ramayana": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_fWgjpbqgJxJBsU_kXvXr1E75oC_J7-A14pO2A1gkHw&s=10",
  "Dhurandhar: The Revenge": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRfTkZtRq2vyl2N1OJpnVaVHBZHGEj7DlqexoE6BYy0Dg&s=10",
  "Border 2": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSJ-0phNFdMGWfwIurlxw-IwG5oYymA9iIi1KnSV37cYQ&s=10",
  "Drishyam: The Conclusion": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQdwMs5XCPd3hTZKPNALm6q-8jUhpV3yk6eKXW-45w19Q&s=10",
  "Mardaani 3": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQgi67XrPFpeX0bN5xYcWfo2sdvgnGxU24LUEROTfcc_w&s=10",
  "O'Romeo": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRELaWpXHXGuntQlVM0iiStctSAVmxP2fN2wQkz2urDug&s=10",
  "Gandhi Talks": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRAhL_NUEs7Ubr7vmw6YooOZ1IM5bOzYNP4X82TGrMu-Q&s=10",
  "Ghilli (4K Dolby Re-Release)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT7QFnEpV7C8o7lWhE3QrgoBTqLU4Cyt7ksM5zMenl45g&s=10",
  "Interstellar (IMAX 70mm Re-Release)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSWN8D6OqO4tHkGh6Ue2T-tHBSwJ-_b46pApOcNL7zI2A&s=10",
  "Mankatha (4K Re-Release)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQFH4rn4FnO_0SkhNBqkXWCyXUCzomOGE_O2z8kqmqggA&s=10",
  "Vinnaithaandi Varuvaayaa (Re-Release)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_PaZcLyr1W5-EVxjKwVo6oCxC6eTOG9wtPnY6rLL8dQ&s=10",
  "Vaaranam Aayiram (4K Re-Release)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTsbxYrsNrPn2rJgab5B3rYsKcoBu4gZwbq55-HMl4NlQ&s=10",
  "3 (Moonu) (Re-Release)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRsL44jXFj8fAG4uQZJR57Cmy5zShaH67qCahRm3UTD_Q&s=10",
  "Baashha (Digitally Remastered)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQox-PrZRNiqo74BLCfU9CKZ0UBbIReTuB-OsyON6Nc8Q&s=10",
  "Sachien (Re-Release)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSOaQ15_SJZ59pVlZ9alyHEzVtguwYJxhgFzvSU3Eytrw&s=10",
  "IPL T20: CSK vs MI — Chepauk Clash": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRxGKzL8ZfrzYBK6ksQW2B-VdpoQeCtchYr5VLd6jJHiQ&s=10",
  "IPL T20: RCB vs CSK — Southern Derby": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_8DkDv5ginveYLcrwK2j4gVnSiHAIXGyvk8MC4hn_tQ&s=10",
  "ISL Football: Chennaiyin FC vs Bengaluru FC": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRFUQxhRct3Hua_XI-4I-FuJBVso_DdldNEFuV_mWMaAw&s=10",
  "Pro Kabaddi League: Tamil Thalaivas Live": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT1i36lMvOyvuvLEdbmbEOS547rjUxKUlyYhQxoXw7jWA&s=10",
  "Anirudh Ravichander: Hukum World Tour": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSBpFEOtkrGT85jl0M0FoKTJu6Dxe_HCqcwfbWKqtBmUw&s=10",
  "A.R. Rahman: Wonderment Live in Concert": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSGC7Piy-i9lGhA5KN0m7LY3m5l6aGWcaI7ILUC-q0Mbw&s=10",
  "Alexander Babu: Alex in Wonderland Standup": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmfJMHRpc-HoKl7vCA511oTFJ7ESKF8K3g_uOXy_YG5g&s=10",
  "Kennedy (Festival Director's Cut Premiere)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR8mrJh8x_v6zKXIJqnSzpsgdZUGl8dnK4BDds11XRYZg&s=10",
  "Pizza Boys (Special Preview Premiere)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTtr_LiAK_EgxA3x5wwWOWZDftiJNqgQEVrP_4kKO-ijw&s=10",
  "Slumdog: 33 Temple Road (Gala Premiere)": "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSRMweCfoZ_gZJRC8IFeCoaozx3OQMDi4kmYNcP4BXmXw&s=10"
};


const IB_ALL_IN_ONE_CSS = `
@keyframes ibShimmer {
  0% { background-position: -200% 0; }
  100% { background-position: 200% 0; }
}
.ib-shimmer {
  background: linear-gradient(90deg, rgba(255,255,255,0.04) 25%, rgba(255,255,255,0.11) 50%, rgba(255,255,255,0.04) 75%);
  background-size: 200% 100%;
  animation: ibShimmer 1.5s infinite linear;
}
@keyframes ibFadeUp {
  from { opacity: 0; transform: translateY(8px) scale(0.99); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.ib-modal-enter {
  animation: ibFadeUp 0.2s ease-out forwards;
}
`;

function BaseApp() {
  const [ibInitialLoading, setIbInitialLoading] = React.useState(true);
  const [ibTicketModal, setIbTicketModal] = React.useState(null);
  const [ibSreDrawerOpen, setIbSreDrawerOpen] = React.useState(false);
  const [ibPaymentNotice, setIbPaymentNotice] = React.useState("");
  const [ibRealPaymentEnabled, setIbRealPaymentEnabled] = React.useState(() => {
    try { return localStorage.getItem("ib_real_payment_enabled") === "true"; } catch (_) { return false; }
  });
  const toggleIbRealPayment = () => {
    setIbRealPaymentEnabled((prev) => {
      const next = !prev;
      try { localStorage.setItem("ib_real_payment_enabled", String(next)); } catch (_) {}
      return next;
    });
  };
  React.useEffect(() => {
    const t = setTimeout(() => setIbInitialLoading(false), 450);
    return () => clearTimeout(t);
  }, []);
  const [movies, setMovies] = useState([]);
  const [selectedMovieId, setSelectedMovieId] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [bookings, setBookings] = useState([]);

  // Clean empty checkout fields (no hardcoded defaults)
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userPhone, setUserPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
const isValidUpiHandle = (val) => {
  const s = String(val || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,64}@[a-z0-9]{2,24}$/.test(s)) return false;
  const handle = s.split("@")[1] || "";
  const blockedEmailDomains = ["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "proton.me", "gmail", "yahoo", "outlook", "hotmail", "icloud"];
  if (blockedEmailDomains.includes(handle)) return false;
  return /^(okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi|apl|rapl|axisbank|hdfcbank|icici|sbi|kotak|indus|federal|idbi|pnb|bob|boi|canara|unionbank|maharashtra|barodampay|jupiteraxis|sliceaxis|naviaxis|fifederal|freecharge|mobikwik|airtel|jio|amazonpay|postbank|timecosmos|yesbank|citi|hsbc|scb|dbs|rbl|aubank|equitas|ujjivan|bandhan|csb|dcb|kvb|tmb|cub|karur|southindian|nsdl|fis|fino|payu|razorpay|cashfree|phonepe|gpay|bharatpe)$/.test(handle);
};
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");

  // UI Drawers & Modals
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState("Movies");
  const [loading, setLoading] = useState(false);
  const [gatewayAlert, setGatewayAlert] = useState(null);
  const [conflictModal, setConflictModal] = useState(null);
  const [latestTicket, setLatestTicket] = useState(null);
  const [paymentChaos, setPaymentChaos] = useState(false);
  const [circuitState, setCircuitState] = useState("CLOSED");

  // Search, City & Language Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCity, setSelectedCity] = useState("All Cities");
  const [selectedLang, setSelectedLang] = useState("All");

  const isAdmin = new URLSearchParams(window.location.search).get("admin") === "true";

  // Persistent User Profile & Ticket Wallet stored in Profile Icon Drawer
  const [savedProfile, setSavedProfile] = useState(() =>
    (() => {
      try {
        if (new URLSearchParams(window.location.search).get("admin") === "true") {
          return JSON.parse(localStorage.getItem("ibs_user_profile") || "null");
        }
        if (!localStorage.getItem("ib_fresh_start_2026_12_05")) {
          ["ibs_user_profile", "ib_pure_user_session_v1", "ib_active_user_v1", "ib_google_user", "ib_user_profile", "google_user", "ib_auth_user"].forEach((k) => {
            try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (_) {}
          });
          localStorage.setItem("ib_fresh_start_2026_12_05", "1");
          return null;
        }
        const raw = localStorage.getItem("ibs_user_profile");
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed && parsed.email ? { email: String(parsed.email).trim().toLowerCase() } : null;
      } catch (_) {
        return null;
      }
    })()
  );
  const getUserTicketKey = (em) => {
    const clean = String(em || "").trim().toLowerCase();
    return clean ? `ibs_my_tickets_${clean}` : "";
  };
  const getActiveUserEmailForTickets = () => {
    try {
      if (new URLSearchParams(window.location.search).get("admin") === "true") return "";
      if (sessionStorage.getItem("ib_user_signed_out_v1") === "1") return "";
      const p = JSON.parse(localStorage.getItem("ibs_user_profile") || "null");
      const s = JSON.parse(localStorage.getItem("ib_pure_user_session_v1") || "null");
      return String(p?.email || s?.email || "").trim().toLowerCase();
    } catch (_) {
      return "";
    }
  };
  const readTicketsForEmail = (em) => {
    const key = getUserTicketKey(em);
    if (!key) return [];
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  };
  const [myTicketIds, setMyTicketIds] = useState(() =>
    readTicketsForEmail(getActiveUserEmailForTickets())
  );
  const [, setSessionSyncTick] = useState(0);

  const selectedSeatsRef = useRef(selectedSeats);
  const seatSectionRef = useRef(null);

  useEffect(() => {
    selectedSeatsRef.current = selectedSeats;
  }, [selectedSeats]);

  useEffect(() => {
    const applyUserEmailSync = (rawEmail) => {
      try {
        if (new URLSearchParams(window.location.search).get("admin") === "true") return;
        const signedOut = sessionStorage.getItem("ib_user_signed_out_v1") === "1";
        let resolvedEmail = String(rawEmail || "").trim().toLowerCase();
        let resolvedName = "";
        if (!signedOut) {
          for (const k of ["ib_google_user", "ib_user_profile", "ibs_user_profile", "ib_active_user_v1", "ib_pure_user_session_v1", "google_user", "ib_auth_user"]) {
            try {
              const rawVal = localStorage.getItem(k);
              if (!rawVal) continue;
              if (rawVal.includes("@") && !rawVal.trim().startsWith("{")) {
                if (!resolvedEmail) resolvedEmail = rawVal.trim().toLowerCase();
                continue;
              }
              const obj = JSON.parse(rawVal);
              const emCandidate = String(obj?.email || obj?.user?.email || "").trim().toLowerCase();
              const nmCandidate = String(obj?.name || obj?.user?.name || "").trim();
              if (emCandidate.includes("@") && !resolvedEmail) resolvedEmail = emCandidate;
              if (nmCandidate && !resolvedName) resolvedName = nmCandidate;
            } catch (_) {}
          }
        }
        if (resolvedEmail) { try { sessionStorage.removeItem("ib_user_signed_out_v1"); } catch (_) {} }
        const em = sessionStorage.getItem("ib_user_signed_out_v1") === "1" ? "" : resolvedEmail;
        if (em) {
          setSavedProfile((prev) => ({
            ...(prev || {}),
            email: em,
            name: resolvedName || (prev && prev.name && prev.name !== "Profile" ? prev.name : "") || (userName && userName !== "Profile" ? userName : "")
          }));
          setUserEmail(em);
          if (resolvedName && !userName) setUserName(resolvedName);
        } else {
          setSavedProfile(null);
          setUserEmail("");
          setUserName("");
          setUserPhone("");
          if (typeof setShowLoginModal === "function") if (typeof setShowLoginModal === "function") setShowLoginModal(false);
        }
        setSessionSyncTick((t) => t + 1);
      } catch (_) {}
    };

    window.__ibSyncUserSession = applyUserEmailSync;
    const syncHeaderBtnLive = () => {
      try {
        const signedOut = sessionStorage.getItem("ib_user_signed_out_v1") === "1";
        let signed = false;
        if (!signedOut) {
          for (const k of ["ib_google_user", "ib_user_profile", "ibs_user_profile", "ib_active_user_v1", "ib_pure_user_session_v1", "google_user", "ib_auth_user"]) {
            const raw = localStorage.getItem(k);
            if (!raw) continue;
            if (raw.includes("@")) { signed = true; break; }
            try {
              const obj = JSON.parse(raw);
              const em = String(obj?.email || obj?.user?.email || "").trim();
              if (em.includes("@")) { signed = true; break; }
            } catch (_) {}
          }
        }
        const dSignOut = document.getElementById("ib-user-drawer-signout");
        if (dSignOut) {
          if (signed) {
            dSignOut.style.removeProperty("display");
            dSignOut.style.visibility = "visible";
            dSignOut.style.opacity = "1";
          } else {
            dSignOut.style.setProperty("display", "none", "important");
          }
        }
        let keptLogin = false;
        let keptProfile = false;
        document.querySelectorAll("header button, nav button, button").forEach((b) => {
          if (!b || b.id === "ib-user-header-signout" || b.id === "ib-user-drawer-signout" || b.id === "ib-user-gmail-signout-btn" || b.getAttribute("data-ib-icon-profile") === "1") return;
          const r = b.getBoundingClientRect();
          const txt = (b.innerText || b.textContent || "").replace(/\s+/g, " ").trim();
          if (!txt || txt.length > 32 || /search|cities|all|turn payment|admin:/i.test(txt)) return;
          if (/log\s*in/i.test(txt) && txt.length <= 24) {
            if (signed) {
              b.style.setProperty("display", "none", "important");
            } else if (!keptLogin && !b.hasAttribute("data-ib-dup-login")) {
              keptLogin = true;
              b.style.removeProperty("display");
            } else {
              b.setAttribute("data-ib-dup-login", "1");
              b.style.setProperty("display", "none", "important");
            }
          } else if (r.top >= 0 && r.top < 180 && (/^profile(\s*\d+)?$/i.test(txt) || b.getAttribute("data-ib-styled-profile") === "1")) {
            if (!signed) {
              b.style.setProperty("display", "none", "important");
            } else if (!keptProfile) {
              keptProfile = true;
              b.style.removeProperty("display");
            } else {
              b.style.setProperty("display", "none", "important");
            }
          }
        });
      } catch (_) {}
    };
        try {
          const allLogins = [...document.querySelectorAll("header *, nav *, body *")].filter((el) => {
            if (!el || el.id === "ib-user-header-signout" || el.id === "ib-user-drawer-signout") return false;
            if (el.children && el.children.length > 0) {
              const directTxt = [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent || "").join("").replace(/\s+/g, " ").trim();
              if (!/^log\s*in(\s*\/\s*sign\s*up)?$/i.test(directTxt)) return false;
            } else {
              const leafTxt = (el.textContent || "").replace(/\s+/g, " ").trim();
              if (!/^log\s*in(\s*\/\s*sign\s*up)?$/i.test(leafTxt)) return false;
            }
            const target = el.closest("button, a, [role='button']") || el;
            const r = target.getBoundingClientRect();
            return r.top >= 0 && r.top < 160 && r.width > 0 && r.height > 0;
          }).map((el) => el.closest("button, a, [role='button']") || el);

          const uniqueLogins = [...new Set(allLogins)];
          uniqueLogins.forEach((btn, idx) => {
            if (signed || idx > 0) {
              btn.style.setProperty("display", "none", "important");
            } else {
              btn.style.removeProperty("display");
            }
          });
        } catch (_) {}
        try {
          const isSignedNow = Boolean((typeof signedUser !== "undefined" && signedUser && signedUser.email) || signed);
          const loginEls = [...document.querySelectorAll("header button, header a, nav button, nav a, button")].filter((el) => {
            if (!el || el.id === "ib-user-header-signout" || el.id === "ib-user-drawer-signout" || el.id === "ib-user-gmail-signout-btn") return false;
            const t = (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
            if (!/^log\s*in(\s*\/\s*sign\s*up)?$/i.test(t)) return false;
            const r = el.getBoundingClientRect();
            return r.top >= -10 && r.top < 220;
          });
          loginEls.forEach((el, idx) => {
            if (isSignedNow || idx > 0) {
              el.style.setProperty("display", "none", "important");
            } else {
              el.style.setProperty("display", "inline-flex", "important");
            }
          });
        } catch (_) {}
    window.__ibSyncHeaderAuthUI = syncHeaderBtnLive;

    const runInlineAuthSync = () => {
      try {
        if (typeof syncNativeProfileAndDrawerState === "function") {
          let u = null;
          for (const k of ["ib_google_user", "ib_user_profile", "ibs_user_profile", "ib_active_user_v1", "ib_pure_user_session_v1", "google_user", "ib_auth_user"]) {
            const raw = localStorage.getItem(k);
            if (!raw) continue;
            try {
              const obj = JSON.parse(raw);
              const em = String(obj?.email || obj?.user?.email || "").trim();
              if (em.includes("@")) { u = { email: em, name: String(obj?.name || obj?.user?.name || "").trim() }; break; }
            } catch (_) {
              if (raw.includes("@")) { u = { email: raw.trim(), name: "" }; break; }
            }
          }
          syncNativeProfileAndDrawerState(false, u);
        }
      } catch (_) {}
      try { if (typeof syncUserPageInlineAuth === "function") syncUserPageInlineAuth(); } catch (_) {}
      try { if (typeof window.__ibSyncHeaderAuthUI === "function") window.__ibSyncHeaderAuthUI(); } catch (_) {}
    };
    runInlineAuthSync();
    const onSessionEvt = (ev) => {
      applyUserEmailSync(ev?.detail?.email);
      runInlineAuthSync();
      setTimeout(runInlineAuthSync, 80);
      setTimeout(runInlineAuthSync, 300);
    };
    window.addEventListener("ib_user_session_changed", onSessionEvt);
    window.addEventListener("storage", onSessionEvt);
    const bumpSessionTick = () => {
      try { setSessionSyncTick((t) => t + 1); } catch (_) {}
    };
    window.addEventListener("ib_user_session_changed", bumpSessionTick);
    window.addEventListener("storage", bumpSessionTick);
    window.addEventListener("focus", bumpSessionTick);
    const authPoll = setInterval(runInlineAuthSync, 100);
    return () => {
      if (authPoll) clearInterval(authPoll);

      if (rafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafId);
      localStorage.setItem = origSetItem;
      localStorage.removeItem = origRemoveItem;
      sessionStorage.setItem = origSsSetItem;
      sessionStorage.removeItem = origSsRemoveItem;
      window.removeEventListener("ib_user_session_changed", onSessionEvt);
      window.removeEventListener("storage", onSessionEvt);
      window.removeEventListener("ib_user_session_changed", bumpSessionTick);
      window.removeEventListener("storage", bumpSessionTick);
      window.removeEventListener("focus", bumpSessionTick);
      if (window.__ibSyncUserSession === applyUserEmailSync) delete window.__ibSyncUserSession;
    };
  }, []);

  useEffect(() => {
    if (savedProfile) {
      if (!userName && savedProfile.name) setUserName(savedProfile.name);
      if (!userEmail && savedProfile.email) setUserEmail(savedProfile.email);
      if (!userPhone && savedProfile.phone) setUserPhone(savedProfile.phone);
    }
  }, [savedProfile]);

  const selectedMovie = movies.find((m) => m._id === selectedMovieId) || null;

  async function fetchMovies() {
    try {
      const res = await fetch(`${GATEWAY_URL}/bms_booking/api/movies`);
      if (!res.ok) throw new Error(`Booking Gateway HTTP ${res.status}`);
      const data = await res.json();
      setMovies(data);
    } catch (err) {
      setGatewayAlert({
        type: "error",
        title: "Booking Service Temporarily Protected",
        msg: err.message,
      });
    }
  }

  async function fetchBookings() {
    try {
      const res = await fetch(`${GATEWAY_URL}/bms_booking/api/bookings`);
      if (res.ok) {
        const rawB = await res.json();
        setBookings(Array.isArray(rawB) ? rawB : []);
      }
    } catch {}
  }

  async function syncGatewayHealth() {
    try {
      const res = await fetch(`${GATEWAY_URL}/admin/status?service=bms_payment`);
      if (res.ok) {
        const st = await res.json();
        setCircuitState(st.circuit_state);
        if (st.circuit_state === "CLOSED") setPaymentChaos(false);
      }
    } catch {}
  }

  useEffect(() => {
    fetchMovies();
    fetchBookings();
    syncGatewayHealth();

    const interval = setInterval(() => {
      fetchMovies();
      fetchBookings();
      syncGatewayHealth();
    }, 3000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!selectedMovie || conflictModal) return;
    const conflict = selectedSeatsRef.current.filter((s) =>
      selectedMovie.bookedSeats.includes(s)
    );
    if (conflict.length > 0) {
      setSelectedSeats((prev) =>
        prev.filter((s) => !selectedMovie.bookedSeats.includes(s))
      );
      setGatewayAlert({
        type: "warn",
        title: "Live Seat Sync",
        msg: `Seat ${conflict.join(", ")} was just booked by another user on the network!`,
      });
    }
  }, [movies, conflictModal]);

  function toggleSeat(seat) {
    if (selectedMovie.bookedSeats.includes(seat)) return;
    setSelectedSeats((prev) =>
      prev.includes(seat) ? prev.filter((s) => s !== seat) : [...prev, seat]
    );
  }

  function handleSaveProfile(e) {
    e.preventDefault();
    const profileObj = {
      name: userName.trim(),
      email: userEmail.trim(),
      phone: userPhone.trim(),
      city: selectedCity,
    };
    setSavedProfile(profileObj);
    localStorage.setItem("ibs_user_profile", JSON.stringify(profileObj));
    setGatewayAlert({
      type: "ok",
      title: "Profile Saved",
      msg: `Welcome ${profileObj.name || "Guest"}! Your profile & booked tickets are stored in your profile icon.`,
    });
  }

  function handleClearProfile() {
    setSavedProfile(null);
    setUserName("");
    setUserEmail("");
    setUserPhone("");
    setUpiId("");
    setCardNumber("");
    localStorage.removeItem("ibs_user_profile");
  }

  async function handleResetAllSeats() {
    try {
      const res = await fetch(`${GATEWAY_URL}/bms_booking/api/seats/reset`, {
        method: "POST",
      });
      if (res.ok) {
        setSelectedMovieId(null);
        setSelectedSeats([]);
        selectedSeatsRef.current = [];
        try {
          Object.keys(localStorage).forEach((k) => {
            if (/booking|recent|ticket|seat/i.test(k) && !/upi|merchant|admin_auth|token/i.test(k)) {
              localStorage.removeItem(k);
            }
          });
        } catch (_) {}
        await fetchMovies();
        setGatewayAlert({
          type: "ok",
          title: "All Theatre Seats & Bookings Reset",
          msg: "Every seat lock, user booking record, and recent booking entry has been cleared for a fresh start!",
        });
      }
    } catch {}
  }

  async function handleLoad30Movies() {
    try {
      const res = await fetch(`${GATEWAY_URL}/bms_booking/api/movies/reseed`, {
        method: "POST",
      });
      if (res.ok) {
        setSelectedMovieId(null);
        setSelectedSeats([]);
        await fetchMovies();
        setGatewayAlert({
          type: "ok",
          title: "30 Blockbuster Movies Loaded!",
          msg: "All 30 shows across Chennai, Coimbatore, Bengaluru & Madurai are now live with 100% open seats.",
        });
      }
    } catch {}
  }

  async function togglePaymentChaos() {
    const nextState = !paymentChaos;
    await fetch(`${GATEWAY_URL}/bms_payment/api/chaos/${nextState}`, { method: "POST" });
    setPaymentChaos(nextState);
    await syncGatewayHealth();
    setGatewayAlert(
      nextState
        ? {
            type: "warn",
            title: "Chaos Injected on Payment Service (:5002)",
            msg: "Auto-heals in 5s cooldown or click Heal anytime. Movies & Seat Selection stay 100% online!",
          }
        : {
            type: "ok",
            title: "Payment Service Healed",
            msg: "Upstream bank node restored and Gateway circuit reset to CLOSED.",
          }
    );
  }

  async function handleCheckout(e) {
    e.preventDefault();
    if (!selectedMovie || selectedSeats.length === 0) return;
    const hasEmailOrGoogle = Boolean(
      isAdmin ||
      (userEmail && userEmail.includes("@")) ||
      (savedProfile?.email && savedProfile.email.includes("@")) ||
      (() => {
        try {
          const g = JSON.parse(localStorage.getItem("ib_google_user") || localStorage.getItem("ib_user_profile") || "null");
          return Boolean(g && g.email && g.email.includes("@"));
        } catch (_) { return false; }
      })()
    );
    if (!hasEmailOrGoogle) {
      setGatewayAlert({ type: "error", title: "Sign In Required", msg: "Please sign in with Google or save your Email ID before booking seats." });
      try { window.dispatchEvent(new CustomEvent("ib_open_login_modal")); } catch (_) {}
      return;
    }

    setLoading(true);
    setGatewayAlert(null);
    const totalAmount = selectedSeats.length * selectedMovie.price;
    const isRealPayActive = Boolean(typeof window !== "undefined" && window.__IB_REAL_PAYMENT_ENABLED__);
    const isAdminUser = Boolean(isAdmin) || (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("admin") === "true");
    if (isRealPayActive && !isAdminUser) {
      setLoading(false);
      setGatewayAlert(null);
      return;
    }

    try {
      // Step 1: Atomic Pre-Payment Seat Hold
      const holdRes = await fetch(`${GATEWAY_URL}/bms_booking/api/seats/hold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: selectedMovie._id,
          seats: selectedSeats,
          userName,
        }),
      });
      const holdData = await holdRes.json();
            if (!holdRes.ok) {
        setConflictModal({
          title: "Seat Unavailable ? Payment Blocked",
          seats: [...selectedSeats],
          amount: totalAmount,
          msg:
            holdData.message ||
            "Another user locked or booked this seat a microsecond earlier. Your payment was NOT processed!",
        });
        await fetchMovies();
        setLoading(false);
        return;
      }

      // Step 2: Payment Service (:5002)
      const payRes = await fetch(`${GATEWAY_URL}/bms_payment/api/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: totalAmount,
          method: paymentMethod,
          upiId,
          cardNumber,
          userName,
        }),
      });

      const payData = await payRes.json();
      await syncGatewayHealth();

      if (!payRes.ok) {
        await fetch(`${GATEWAY_URL}/bms_booking/api/seats/release`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ movieId: selectedMovie._id, seats: selectedSeats }),
        }).catch(() => {});
      }

      if (payRes.status === 503 || payRes.status === 429 || payRes.status >= 500) {
        if (typeof setBreakerWaitSeconds === "function") setBreakerWaitSeconds(5);
        setGatewayAlert({
          type: "circuit",
          title: `Circuit Breaker / Gateway Guard (HTTP ${payRes.status})`,
          msg: "High load or upstream failure detected! Gateway triggered a 5s recovery countdown and will auto-heal.",
        });
        setLoading(false);
        return;
      }

      if (!payRes.ok) {
        setGatewayAlert({
          type: "error",
          title: `Payment Failed (HTTP ${payRes.status})`,
          msg: payData.error || "Upstream bank timeout — Gateway logged failure for AI RCA.",
        });
        setLoading(false);
        return;
      }

      // Step 3: Confirm Booking & Permanent Seat Lock
      const bookRes = await fetch(`${GATEWAY_URL}/bms_booking/api/bookings/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: selectedMovie._id,
          userName,
          userEmail: userEmail || "guest@instantbook-show.in",
          seats: selectedSeats,
          amount: totalAmount,
          paymentId: payData.paymentId,
          paymentMethod,
          isAdminPass: Boolean(isAdmin || (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("admin") === "true")),
          bookedByRole: (isAdmin || (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("admin") === "true")) ? "admin" : "user",
        }),
      });

      const bookData = await bookRes.json();
      if (!bookRes.ok) {
        setGatewayAlert({ type: "error", title: "Seat Conflict", msg: bookData.message });
        await fetchMovies();
        setLoading(false);
        return;
      }

      // Auto-save user profile & ticket into Profile Drawer ONLY for normal users (never overwrite Admin Mode)
      const isAdminBookingCtx = Boolean(isAdmin) || new URLSearchParams(window.location.search).get("admin") === "true";
      if (!isAdminBookingCtx && new URLSearchParams(window.location.search).get("admin") !== "true") {
        const profileSnapshot = {
          name: userName.trim(),
          email: userEmail.trim(),
          phone: userPhone.trim(),
          city: selectedCity,
        };
        setSavedProfile(profileSnapshot);
        localStorage.setItem("ibs_user_profile", JSON.stringify(profileSnapshot));
      }

      if (Boolean(isAdmin || (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("admin") === "true"))) {
        recordAdminBookingId(bookData);
      }
      setLatestTicket(bookData);
      selectedSeatsRef.current = [];
      const isAdminBookingNow = Boolean(
        isAdmin ||
        (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("admin") === "true")
      );
      if (!isAdminBookingNow) {
        const activeEm = getActiveUserEmailForTickets() || String(userEmail || savedProfile?.email || "").trim().toLowerCase();
        if (activeEm) {
          const baseIds = readTicketsForEmail(activeEm);
          const updatedIds = Array.from(new Set([bookData._id, ...baseIds]));
          setMyTicketIds(updatedIds);
          const tKey = getUserTicketKey(activeEm);
          if (tKey) {
            localStorage.setItem(tKey, JSON.stringify(updatedIds));
          }
        }
      }
      setSelectedSeats([]);
      await fetchMovies();
      await fetchBookings();
    } catch {
      setGatewayAlert({
        type: "error",
        title: "Gateway Unreachable",
        msg: `Ensure Self-Healing Gateway is running on ${GATEWAY_URL}`,
      });
    } finally {
      setLoading(false);
    }
  }

  const filteredMovies = movies.filter((m) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      m.title.toLowerCase().includes(q) ||
      m.genre.toLowerCase().includes(q) ||
      m.theater.toLowerCase().includes(q) ||
      m.language.toLowerCase().includes(q);
    const matchesCity =
      selectedCity === "All Cities" ||
      m.theater.toLowerCase().includes(selectedCity.toLowerCase());
    const matchesLang =
      selectedLang === "All" ||
      m.language.toLowerCase().includes(selectedLang.toLowerCase());
    const itemCat = m.category || "Movies";
    const matchesCat = itemCat.toLowerCase() === activeCategory.toLowerCase();
    return matchesSearch && matchesCity && matchesLang && matchesCat;
  });

  const activeEmailNow = String(getActiveUserEmailForTickets() || "").trim().toLowerCase();
  const effectiveTicketIds = activeEmailNow ? readTicketsForEmail(activeEmailNow) : [];
  const myBookings = activeEmailNow
    ? bookings.filter((b) => {
        if (!b || isAdminTrackedBooking(b)) return false;
        const bEm = String(b?.userEmail || b?.email || "").trim().toLowerCase();
        return Boolean(bEm) && bEm === activeEmailNow;
      })
    : [];
  const visibleBookings = isAdmin ? bookings : myBookings;

  
  const downloadIbTicket = (ticket) => {
    try {
      const content = [
        "INSTANTBOOK-SHOW // E-TICKET PASS",
        "----------------------------------------",
        "Title: " + (ticket.title || "Booking Confirmed"),
        "City: " + (ticket.city || "All Cities"),
        "Seats: " + (Array.isArray(ticket.seats) ? ticket.seats.join(", ") : (ticket.seats || "Confirmed")),
        "Amount: " + (ticket.amount || "Paid"),
        "Status: CONFIRMED & VERIFIED"
      ].join("\n");
      const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "instantbook-ticket.txt";
      a.click();
      URL.revokeObjectURL(url);
    } catch (_) {}
  };

  const renderIbUnifiedOverlays = () => (
    <>
      <style>{IB_ALL_IN_ONE_CSS}</style>

      {ibInitialLoading && (
        <div className="fixed bottom-4 left-4 z-40 px-3 py-1.5 rounded-full bg-neutral-900/95 border border-white/10 text-xs text-neutral-300 flex items-center gap-2 shadow-lg">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="ib-shimmer px-2 py-0.5 rounded">Syncing catalog & posters...</span>
        </div>
      )}

      

      {ibSreDrawerOpen && (
        <div className="fixed bottom-16 right-4 z-50 w-80 max-w-[92vw] rounded-2xl bg-neutral-950/95 border border-white/15 p-4 text-xs text-neutral-200 shadow-2xl ib-modal-enter">
          <div className="flex items-center justify-between mb-2.5">
            <span className="font-semibold text-white">Self-Healing Gateway Status</span>
            <button type="button" onClick={() => setIbSreDrawerOpen(false)} className="text-neutral-400 hover:text-white">?</button>
          </div>
          <div className="rounded-xl bg-white/5 p-3 space-y-1.5 text-[11px] text-neutral-300">
            <div>? Circuit Breaker: <span className={circuitState === "OPEN" ? "text-rose-400 font-semibold" : "text-emerald-400 font-semibold"}>{circuitState}</span></div>
            <div>? Payment Chaos / Recovery: <span className="text-amber-300 font-semibold">{paymentChaos || circuitState === "OPEN" ? "Degraded / Healing" : "Healthy"}</span></div>
            <div>? Payment Gate: <span className={ibRealPaymentEnabled ? "text-emerald-400 font-semibold" : "text-amber-300 font-semibold"}>{ibRealPaymentEnabled ? "ON" : "OFF"}</span></div>
            <div>? User Ticket Isolation: <span className="text-emerald-400 font-semibold">Active (Admin bookings hidden from users)</span></div>
          </div>
        </div>
      )}

      {ibPaymentNotice && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 ib-modal-enter">
          <div className="w-full max-w-md rounded-2xl bg-neutral-950 border border-amber-400/30 p-5 text-neutral-100 shadow-2xl space-y-3">
            <div className="text-xs uppercase tracking-wider text-amber-300 font-semibold">Payment Disabled by Admin</div>
            <div className="text-base font-bold text-white">Admin Payment Approval Required</div>
            <p className="text-xs text-neutral-300 leading-relaxed">{ibPaymentNotice}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIbPaymentNotice("")}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {ibTicketModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 ib-modal-enter">
          <div className="w-full max-w-md rounded-2xl bg-neutral-950 border border-white/15 p-5 text-neutral-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div>
                <div className="text-xs uppercase tracking-wider text-emerald-400 font-semibold">E-Ticket Confirmed</div>
                <div className="text-lg font-bold text-white mt-0.5">{ibTicketModal.title || "instantbook-show Pass"}</div>
              </div>
              <button type="button" onClick={() => setIbTicketModal(null)} className="text-neutral-400 hover:text-white text-sm">✕</button>
            </div>
            <div className="rounded-xl bg-white/5 p-3.5 text-xs space-y-1.5 mb-4">
              <div><span className="text-neutral-400">Venue / City:</span> {ibTicketModal.city || "Live Cinema / Event"}</div>
              <div><span className="text-neutral-400">Seats:</span> {Array.isArray(ibTicketModal.seats) ? ibTicketModal.seats.join(", ") : (ibTicketModal.seats || "Confirmed Seats")}</div>
              <div><span className="text-neutral-400">Amount:</span> {ibTicketModal.amount || "Completed"}</div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button type="button" onClick={() => downloadIbTicket(ibTicketModal)} className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition">
                Download Ticket
              </button>
              <button type="button" onClick={() => setIbTicketModal(null)} className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition">
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col">
      {renderIbUnifiedOverlays()}
      {/* Main BookMyShow-style Header */}
      <header className="border-b border-zinc-800 bg-zinc-900/95 sticky top-0 z-30 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Left: Hamburger Menu + Brand */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen(true)}
              className="p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-rose-500/50 text-zinc-200 transition"
              title="Open Menu"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div
              onClick={() => {
                setSelectedMovieId(null);
                setSearchQuery("");
                setSelectedCity("All Cities");
                setSelectedLang("All");
              }}
              className="flex items-center gap-2.5 cursor-pointer transition-all duration-200 hover:-translate-y-1"
            >
              <div className="bg-gradient-to-br from-rose-600 to-pink-600 p-2 rounded-xl shadow-lg shadow-rose-600/20">
                <Ticket className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black tracking-tight flex items-center gap-2">
                  <span>
                    instant<span className="text-rose-500">book</span>-show
                  </span>
                  <span
                    className={`hidden sm:inline-block text-[10px] font-mono px-2 py-0.5 rounded border ${
                      circuitState === "OPEN"
                        ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                        : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                    }`}
                  >
                    {circuitState}
                  </span>
                </h1>
              </div>
            </div>
          </div>

          {/* Center: Global Search Bar */}
          <div className="flex-1 max-w-xl w-full order-3 lg:order-2">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search for Movies, Events, Cinemas, Genres (e.g. Coolie, IMAX, Chennai)..."
                className="w-full pl-10 pr-9 py-2 rounded-xl bg-zinc-950 border border-zinc-800 focus:border-rose-500 focus:outline-none text-xs text-zinc-100 placeholder:text-zinc-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Right: City Dropdown + Profile Icon + Menu */}
          <div className="flex items-center gap-2.5 order-2 lg:order-3">
            <div className="flex items-center bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-1.5">
              <MapPin className="w-3.5 h-3.5 text-rose-500 mr-1.5 shrink-0" />
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="bg-transparent text-xs font-medium text-zinc-200 focus:outline-none cursor-pointer transition-all duration-200 hover:-translate-y-1"
              >
                <option value="All Cities" className="bg-zinc-900">All Cities</option>
                <option value="Chennai" className="bg-zinc-900">Chennai</option>
                <option value="Coimbatore" className="bg-zinc-900">Coimbatore</option>
                <option value="Bengaluru" className="bg-zinc-900">Bengaluru</option>
                <option value="Madurai" className="bg-zinc-900">Madurai</option>
              </select>
            </div>

            {/* Profile / Log in Button (Live React State - No Refresh or DOM Mutation Crash) */}
            {(() => {
              const isLoggedInUser = !isAdmin && (() => {
  if (sessionStorage.getItem("ib_user_signed_out_v1") === "1") return false;
  if ((savedProfile?.email && savedProfile.email.includes("@")) || (userEmail && userEmail.includes("@"))) return true;
  if (sessionStorage.getItem("ib_active_user_email") || localStorage.getItem("ib_active_user_email")) return true;
  for (const k of ["ib_google_user", "ib_user_profile", "ibs_user_profile", "ib_active_user_v1", "ib_pure_user_session_v1", "google_user", "ib_auth_user"]) {
    try {
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      if (raw.includes("@")) return true;
      const obj = JSON.parse(raw);
      const em = String(obj?.email || obj?.user?.email || "").trim();
      if (em.includes("@")) return true;
    } catch (_) {}
  }
  return false;
})();
              if (!isAdmin && !isLoggedInUser) {
                return (
                  <button
                    type="button"
                    onClick={() => { try { sessionStorage.removeItem("ib_user_signed_out_v1"); } catch (_) {} try { delete window.__IB_SIGNED_OUT__; } catch (_) {} if (typeof setShowLoginModal === "function") { setShowLoginModal(true); return; } if (typeof window.__IB_OPEN_LOGIN__ === "function") { window.__IB_OPEN_LOGIN__(); return; } try { window.dispatchEvent(new CustomEvent("ib_open_login_modal")); } catch (_) {} }}
                    className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-rose-500/60 transition text-xs font-semibold text-zinc-200"
                    title="Log in to your account"
                  >
                    <span>Log in</span>
                  </button>
                );
              }
              return (
                <button
                  type="button"
                  data-ib-icon-profile="1"
                  aria-label="Profile"
                  onPointerDown={() => setProfileOpen(true)}
                  onClick={() => setProfileOpen(true)}
                  className="flex items-center justify-center gap-1.5 p-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-rose-500/60 active:scale-95 transition"
                >
                  <div className="w-6 h-6 rounded-full bg-gradient-to-br from-rose-500 to-indigo-600 flex items-center justify-center text-xs font-bold text-white pointer-events-none">
                    <User className="w-3.5 h-3.5 pointer-events-none" />
                  </div>
                  {myBookings.length > 0 && (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-rose-600 text-white pointer-events-none">
                      {myBookings.length}
                    </span>
                  )}
                </button>
              );
            })()}
          </div>
        </div>

        {/* Sub-Navigation Menu Bar + Language Filter Pills */}
        <div className="bg-zinc-950 border-t border-zinc-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs">
            <nav className="flex items-center gap-5 overflow-x-auto">
              {[
                { label: "Movies", icon: Film },
                { label: "Re-Releases", icon: RotateCcw },
                { label: "Premieres", icon: Star },
                { label: "Stream", icon: Tv },
                { label: "Events", icon: Music },
                { label: "Sports", icon: Trophy },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeCategory === item.label;
                return (
                  <button
                    key={item.label}
                    onClick={() => setActiveCategory(item.label)}
                    className={`flex items-center gap-1.5 font-semibold whitespace-nowrap transition ${
                      active ? "text-rose-400" : "text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" /> {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              {["All", "Tamil", "English", "Hindi", "Malayalam", "Telugu"].map((lang) => (
                <button
                  key={lang}
                  onClick={() => setSelectedLang(lang)}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition whitespace-nowrap ${
                    selectedLang === lang
                      ? "bg-rose-600 text-white"
                      : "bg-zinc-900 text-zinc-400 hover:text-zinc-200 border border-zinc-800"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Left Hamburger Navigation Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex ib-modal-enter">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs ib-modal-enter"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-zinc-900 border-r border-zinc-800 h-full p-5 flex flex-col justify-between z-10">
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                <div className="flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-rose-500" />
                  <span className="font-black text-base">
                    instant<span className="text-rose-500">book</span>-show
                  </span>
                </div>
                <button
                  onClick={() => setMenuOpen(false)}
                  className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold px-2">
                  Browse Categories
                </p>
                {["Movies", "Re-Releases", "Sports", "Events", "Stream", "Premieres"].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => {
                      setActiveCategory(cat);
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-semibold transition ${
                      activeCategory === cat
                        ? "bg-rose-600/20 text-rose-400 border border-rose-500/30"
                        : "text-zinc-300 hover:bg-zinc-800"
                    }`}
                  >
                    <span>{cat}</span>
                    <ChevronRight className="w-4 h-4 opacity-60" />
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold px-2">
                  Quick City Switch
                </p>
                {["All Cities", "Chennai", "Coimbatore", "Bengaluru", "Madurai"].map((city) => (
                  <button
                    key={city}
                    onClick={() => {
                      setSelectedCity(city);
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl font-medium transition ${
                      selectedCity === city
                        ? "bg-zinc-800 text-white"
                        : "text-zinc-400 hover:bg-zinc-800/60"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-rose-500" /> {city}
                    </span>
                    {selectedCity === city && <span className="text-rose-400">●</span>}
                  </button>
                ))}
              </div>

              {isAdmin && (
                <div className="space-y-2 pt-3 border-t border-zinc-800 text-xs">
                  <p className="text-[10px] uppercase tracking-wider text-amber-400 font-bold px-2">
                    Admin SRE Controls
                  </p>
                  <button
                    onClick={() => {
                      handleResetAllSeats();
                      setMenuOpen(false);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/30 font-semibold flex items-center gap-2"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Open All Theatre Seats
                  </button>
                  <button
                    onClick={() => {
                      handleLoad30Movies();
                      setMenuOpen(false);
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 font-semibold flex items-center gap-2"
                  >
                    <Database className="w-3.5 h-3.5" /> Load 2026 Real Catalog Catalog
                  </button>
                  <button
                    onClick={() => { if (!ibRealPaymentEnabled) { setIbPaymentNotice("Real payment is currently off by the admin."); return; } 
                      togglePaymentChaos();
                      setMenuOpen(false);
                     }}
                    className="w-full py-2 px-3 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 font-semibold flex items-center gap-2"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    {paymentChaos || circuitState === "OPEN" ? "Heal Payment (:5002)" : "Crash Payment (:5002)"}
                  </button>
                </div>
              )}
            </div>

            <button
              onClick={() => {
                setMenuOpen(false);
                setProfileOpen(true);
              }}
              className="w-full py-2.5 px-3 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-rose-500/50 text-xs font-semibold flex items-center justify-between"
            >
              <span className="flex items-center gap-2">
                <User className="w-4 h-4 text-rose-500" /> My Profile & Tickets
              </span>
              <span className="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px]">
                {myBookings.length}
              </span>
            </button>
          </aside>
        </div>
      )}

      {/* Right Profile Icon Drawer (Stores User Info + Booked Ticket Wallet) */}
      {profileOpen && (
        <div className="fixed inset-0 z-[9990] flex justify-end ib-modal-enter">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs ib-modal-enter"
            onClick={() => setProfileOpen(false)}
          />
          <aside className="relative w-96 max-w-[92vw] bg-zinc-900 border-l border-zinc-800 h-full p-6 overflow-y-auto z-10 space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-500 to-indigo-600 flex items-center justify-center text-base font-black text-white">
                  {isAdmin ? "M" : (savedProfile?.name ? savedProfile.name.charAt(0).toUpperCase() : <User className="w-5 h-5" />)}
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-white">
                    {isAdmin ? "Mohammed Shakil" : (savedProfile?.name || "Guest Movie Buff")}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    {isAdmin ? "mohammedshakil8584@gmail.com" : (savedProfile?.email || "Save your details for 1-click checkout")}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setProfileOpen(false)}
                className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!isAdmin && !savedProfile?.email && !(typeof currentUser !== "undefined" && currentUser?.email) && (
              <div className="bg-zinc-950 p-3.5 rounded-2xl border border-zinc-800 space-y-2">
                <p className="text-[11px] text-zinc-400">Fast sign-in with auto-save</p>
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    if (typeof setShowLoginModal === "function") {
                      if (typeof setShowLoginModal === "function") setShowLoginModal(true);
                    } else {
                      try { window.dispatchEvent(new CustomEvent("ib_open_login_modal")); } catch (_) {}
                    }
                  }}
                  className="w-full py-2.5 px-3 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 text-xs font-bold flex items-center justify-center gap-2 transition"
                >
                  <span>Continue with Google / Sign In</span>
                </button>
              </div>
            )}

            {/* Editable Profile Form Stored in Profile Icon */}
            <form onSubmit={handleSaveProfile} className="space-y-3 bg-zinc-950 p-4 rounded-2xl border border-zinc-800">
              <p className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-rose-500" /> Personal Details (Auto-Stored)
              </p>
              <div>
                <label className="text-[11px] text-zinc-400">Full Name</label>
                <input
                  value={userName}
                  onChange={(e) => setUserName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
                  required
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-400">Email Address</label>
                <input
                  type="email"
                  value={userEmail}
                  onChange={(e) => setUserEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] text-zinc-400">Mobile Number</label>
                <input
                  value={userPhone}
                  onChange={(e) => setUserPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition"
                >
                  Save Profile
                </button>
                {!isAdmin && Boolean(savedProfile?.email || (typeof currentUser !== "undefined" ? currentUser?.email : "")) && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        window.__IB_SIGNED_OUT__ = "1";
                        sessionStorage.setItem("ib_user_signed_out_v1", "1");
                      } catch (_) {}
                      handleClearProfile();
                      if (typeof setCurrentUser === "function") setCurrentUser(null);
                      saveActiveUser(null);
                      try {
                        ["ibs_user_profile", "ib_pure_user_session_v1", "ib_active_user_v1", "ib_google_user", "ib_user_profile", "google_user", "ib_auth_user"].forEach((k) => {
                          localStorage.removeItem(k);
                          sessionStorage.removeItem(k);
                        });
                        window.google?.accounts?.id?.disableAutoSelect?.(); if (typeof window.__ibSyncHeaderAuthUI === "function") window.__ibSyncHeaderAuthUI();
                      } catch (_) {}
                      try { window.dispatchEvent(new CustomEvent("ib_user_session_changed", { detail: { email: "" } })); } catch (_) {}
                      try {
                        setProfileOpen(false);
                        if (typeof setShowLoginModal === "function") if (typeof setShowLoginModal === "function") setShowLoginModal(false);
                        window.dispatchEvent(new CustomEvent("ib_user_session_changed", { detail: { email: "" } }));
                      } catch (_) {}
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-950/80 hover:bg-rose-900 border border-rose-500/40 text-rose-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                    title="Sign Out"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            </form>

            {/* Stored Ticket Wallet Inside Profile Drawer */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                  <Ticket className="w-3.5 h-3.5 text-emerald-400" /> My Stored Tickets ({myBookings.length})
                </h4>
              </div>

              {myBookings.length === 0 ? (
                <div className="p-5 rounded-2xl bg-zinc-950 border border-zinc-800 text-center text-xs text-zinc-500">
                  No tickets booked yet. Your confirmed e-tickets will automatically appear here!
                </div>
              ) : (
                <div className="space-y-3">
                  {(Array.isArray(myBookings) ? myBookings.filter(Boolean) : []).map((b) => (
                    <div
                      key={b._id}
                      className="p-3.5 rounded-2xl bg-zinc-950 border border-emerald-500/30 space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold text-emerald-400">
                          {b?.bookingCode || "CONFIRMED"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold text-[11px]">
                          ₹{b?.amount ?? ""}
                        </span>
                      </div>
                      <p className="font-extrabold text-white text-sm">{b?.movieTitle || ""}</p>
                      <p className="text-zinc-400 text-[11px]">{b?.theater || ""}</p>
                      <div className="flex items-center justify-between pt-1 border-t border-zinc-800/80 text-[11px]">
                        <span className="text-rose-400 font-bold">Seats: {Array.isArray(b?.seats) ? b.seats.join(", ") : (b?.seats || "")}</span>
                        <span className="text-zinc-500">{b?.paymentMethod || ""}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Pre-Payment Conflict Modal Dialog */}
      {conflictModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 ib-modal-enter">
          <div className="bg-zinc-900 border border-rose-500/50 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <ShieldAlert className="w-7 h-7 shrink-0" />
              <h3 className="text-lg font-extrabold text-white">{conflictModal.title}</h3>
            </div>
            <p className="text-sm text-zinc-300 leading-relaxed">{conflictModal.msg}</p>
            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-400">Blocked Seat(s):</span>
                <span className="text-rose-400 font-bold">{conflictModal.seats.join(", ")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Checkout Amount Pending:</span>
                <span className="text-amber-400 font-bold">
                  ₹{conflictModal.amount} (Not Deducted)
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedSeats((prev) =>
                  prev.filter((s) => !conflictModal.seats.includes(s))
                );
                setConflictModal(null);
              }}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm transition"
            >
              Choose Another Seat
            </button>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-7 flex-1 w-full">
        {/* Hero Spotlight Banner */}
        <div className="relative rounded-3xl overflow-hidden border border-zinc-800 bg-gradient-to-r from-rose-950/70 via-zinc-900 to-indigo-950/70 p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/30 text-rose-300 text-[11px] font-bold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> {activeCategory} • Real-Time Seat Locking
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Book Blockbusters Instantly on <span className="text-rose-500">instantbook-show</span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-300">
              Explore {movies.length} live shows across Chennai, Coimbatore, Bengaluru & Madurai with atomic pre-payment seat locks.
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs bg-zinc-950/85 border border-zinc-800 px-4 py-3 rounded-2xl shrink-0">
            <div className="text-center pr-3 border-r border-zinc-800">
              <p className="text-lg font-black text-emerald-400">
                {movies.reduce((acc, m) => acc + Math.max(0, getShowSeatLayout(m).totalSeats - m.bookedSeats.length), 0)}
              </p>
              <p className="text-[11px] text-zinc-400">Open Seats</p>
            </div>
            <div className="text-center pr-3 border-r border-zinc-800">
              <p className="text-lg font-black text-rose-400">{movies.length}</p>
              <p className="text-[11px] text-zinc-400">Live Shows</p>
            </div>
            <button
              onClick={() => {
                fetchMovies();
                fetchBookings();
                syncGatewayHealth();
              }}
              className="p-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-300"
              title="Refresh Live Seats"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Admin Quick Action Bar (Only visible when ?admin=true) */}
        {isAdmin && (
          <div className="p-3.5 rounded-2xl bg-zinc-900 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span className="font-bold text-amber-400">Admin SRE Control Panel Active</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleResetAllSeats}
                className="px-3 py-1.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/40 font-semibold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Open All Seats
              </button>
              <button
                onClick={handleLoad30Movies}
                className="px-3 py-1.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold flex items-center gap-1.5"
              >
                <Database className="w-3.5 h-3.5" /> Load 30 Movies
              </button>
              <button
                onClick={togglePaymentChaos}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 font-semibold flex items-center gap-1.5"
              >
                <Flame className="w-3.5 h-3.5" />
                {paymentChaos || circuitState === "OPEN" ? "Heal Payment (:5002)" : "Crash Payment (:5002)"}
              </button>
            </div>
          </div>
        )}

        {/* Gateway / System Alerts */}
        {gatewayAlert && Boolean(gatewayAlert.title || gatewayAlert.msg) && (
          <div
            className={`p-4 rounded-2xl border flex items-start gap-3 ${
              gatewayAlert.type === "circuit"
                ? "bg-purple-950/50 border-purple-500/50 text-purple-200"
                : gatewayAlert.type === "ok"
                ? "bg-emerald-950/50 border-emerald-500/50 text-emerald-200"
                : "bg-rose-950/50 border-rose-500/50 text-rose-200"
            }`}
          >
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm">{gatewayAlert.title}</p>
              <p className="text-xs opacity-90 mt-0.5">{gatewayAlert.msg}</p>
            </div>
          </div>
        )}

        {/* Confirmed Ticket Pass */}
        {latestTicket && (
          <div className="bg-gradient-to-r from-emerald-950/80 to-zinc-900 border border-emerald-500/40 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 shadow-xl">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  INSTANTBOOK-SHOW E-TICKET • {latestTicket.bookingCode}
                </span>
                <h3 className="text-lg font-extrabold text-white">{latestTicket.movieTitle}</h3>
                <p className="text-xs text-zinc-300">
                  {latestTicket.theater} • {latestTicket.showtime}
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Seats: <strong className="text-white">{latestTicket.seats.join(", ")}</strong> • Paid ₹
                  {latestTicket.amount} via {latestTicket.paymentMethod} (Txn: {latestTicket.paymentId})
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setProfileOpen(true)}
                className="px-4 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold hover:bg-emerald-600/30"
              >
                View in Profile
              </button>
              <button
                onClick={() => setLatestTicket(null)}
                className="px-4 py-2 rounded-xl bg-zinc-800 text-xs font-semibold hover:bg-zinc-700"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Recommended Movies Grid (30 Movies with Search, City & Language Filters) */}
        <section>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="text-lg font-extrabold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-rose-500" /> Recommended {activeCategory} ({filteredMovies.length})
            </h2>
            <span className="text-xs text-zinc-400">
              {selectedCity} • {selectedLang} Language • Live Seat Sync
            </span>
          </div>

          {Array.isArray(movies) && movies.length > 0 && filteredMovies.length === 0 ? (
            <div className="p-10 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-center space-y-3">
              <p className="text-sm font-semibold text-zinc-300">
                No shows found for your current filter!
              </p>
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedCity("All Cities");
                  setSelectedLang("All");
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
              >
                Reset Search & Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {filteredMovies.map((movie) => {
                const active = selectedMovie?._id === movie._id;
                const showLayout = getShowSeatLayout(movie);
                const availableCount = Math.max(0, showLayout.totalSeats - movie.bookedSeats.length);
                return (
                  <div
                    key={movie._id}
                    onClick={() => {
                      setSelectedMovieId(movie._id);
                      setSelectedSeats([]);
                      setTimeout(() => {
                        seatSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }, 100);
                    }}
                    className={`group cursor-pointer rounded-2xl overflow-hidden border transition bg-zinc-900 flex flex-col ${
                      active
                        ? "border-rose-500 ring-2 ring-rose-500/30"
                        : "border-zinc-800 hover:border-zinc-700"
                    }`}
                  >
                    <div className="relative aspect-[2/3] w-full h-80 rounded-xl overflow-hidden bg-neutral-950 flex items-start justify-center">
                      <img
                        src={CUSTOM_POSTER_MAP[movie.title] || movie.poster}
                        alt={movie.title}
                        className="group-hover:scale-105 transition duration-300 w-full h-full object-contain object-top"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent" />
                      <span className="absolute top-3 left-3 text-[10px] font-bold bg-zinc-950/85 backdrop-blur px-2.5 py-1 rounded-lg text-zinc-200 border border-zinc-800">
                        {movie.language}
                      </span>
                      <span className="absolute top-3 right-3 text-[11px] font-bold bg-zinc-950/85 backdrop-blur px-2 py-1 rounded-lg text-amber-400 border border-zinc-800">
                        ★ {movie.rating}
                      </span>
                      <span
                        className={`absolute bottom-3 right-3 text-[10px] font-bold px-2.5 py-1 rounded-full ${
                          availableCount > 0
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                            : "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                        }`}
                      >
                        {availableCount}/{showLayout.totalSeats} Open
                      </span>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between text-[11px] text-rose-400 font-semibold">
                          <span className="truncate">{movie.genre}</span>
                          <span className="text-zinc-400 flex items-center gap-1 shrink-0">
                            <Clock className="w-3 h-3" /> {movie.duration}
                          </span>
                        </div>
                        <h3 className="font-extrabold text-sm mt-1 text-white line-clamp-1">
                          {movie.title}
                        </h3>
                        <p className="text-[11px] text-zinc-400 mt-1 flex items-center gap-1 line-clamp-1">
                          <MapPin className="w-3 h-3 text-zinc-500 shrink-0" /> {movie.theater}
                        </p>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-zinc-800 flex items-center justify-between text-xs">
                        <span className="px-2 py-0.5 rounded-md bg-zinc-950 border border-zinc-800 text-zinc-300 text-[11px]">
                          {movie.showtime}
                        </span>
                        <span className="font-extrabold text-emerald-400 text-sm">
                          ₹{movie.price}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Interactive Seat Selection + Clean Checkout */}
        {selectedMovie && (
          <section
            ref={seatSectionRef}
            className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-zinc-900/90 border border-zinc-800 rounded-2xl p-6"
          >
            <div className="lg:col-span-2">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h3 className="font-extrabold text-base text-white">
                  Select Seats — {selectedMovie.title}
                </h3>
                <span className="text-xs text-emerald-400 font-semibold">
                  {getShowSeatLayout(selectedMovie).totalSeats - selectedMovie.bookedSeats.length} Available
                </span>
              </div>
              <p className="text-xs text-zinc-400 mb-6">
                {selectedMovie.theater} • {selectedMovie.showtime}
              </p>

              <div className="w-3/4 mx-auto h-2 rounded-full bg-gradient-to-r from-transparent via-sky-400 to-transparent mb-2" />
              <p className="text-center text-[10px] uppercase tracking-widest text-zinc-500 mb-6">
                {activeCategory === "Sports" ? "Stadium Pitch / Arena View" : activeCategory === "Events" ? "Main Concert Stage" : "All Eyes This Way (Cinema Screen)"}
              </p>

              <div className="space-y-2.5 max-w-md mx-auto">
                {getShowSeatLayout(selectedMovie).rows.map((row) => (
                  <div key={row} className="flex items-center justify-center gap-2">
                    <span className="w-5 text-xs text-zinc-500 font-mono">{row}</span>
                    {getShowSeatLayout(selectedMovie).cols.map((col) => {
                      const seatId = `${row}${col}`;
                      const isBooked = selectedMovie.bookedSeats.includes(seatId);
                      const isSelected = selectedSeats.includes(seatId);
                      return (
                        <button
                          key={seatId}
                          type="button"
                          disabled={isBooked}
                          onClick={() => toggleSeat(seatId)}
                          className={`w-8 h-8 rounded-lg text-xs font-semibold transition ${
                            isBooked
                              ? "bg-zinc-800 text-zinc-600 cursor-not-allowed"
                              : isSelected
                              ? "bg-rose-600 text-white shadow-lg shadow-rose-600/30"
                              : "bg-zinc-950 border border-emerald-500/40 hover:border-rose-400 text-zinc-200"
                          }`}
                        >
                          {col}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>

              <div className="flex justify-center gap-6 mt-6 text-xs text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-zinc-950 border border-emerald-500/40" /> Available
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-rose-600" /> Selected
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-zinc-800" /> Sold
                </span>
              </div>
            </div>

            <form
              onSubmit={handleCheckout}
              className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <h4 className="font-bold text-sm flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-rose-500" /> Instant Payment Checkout
                </h4>

                <div>
                  <label className="text-xs text-zinc-400">Full Name</label>
                  <input
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm"
                    required
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-400">Payment Mode</label>
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    {["UPI", "CARD"].map((m) => (
                      <button
                        type="button"
                        key={m}
                        onClick={() => { if (!ibRealPaymentEnabled) { setIbPaymentNotice("Real payment is currently off by the admin."); return; } setPaymentMethod(m) }}
                        className={`py-2 rounded-xl text-xs font-semibold border ${
                          paymentMethod === m
                            ? "bg-rose-600/20 border-rose-500 text-rose-300"
                            : "bg-zinc-900 border-zinc-800 text-zinc-400"
                        }`}
                      >
                        {m === "UPI" ? "UPI / GPay / PhonePe" : "Credit / Debit Card"}
                      </button>
                    ))}
                  </div>
                </div>

                {paymentMethod === "UPI" ? (
                  <div>
                    <label className="text-xs text-zinc-400">UPI ID</label>
                    <input
                      value={upiId}
                      onChange={(e) => {
                        const v = e.target.value;
                        setUpiId(v);
                        if (v.trim() && !isValidUpiHandle(v)) {
                          e.target.setCustomValidity("Enter a valid UPI ID (e.g. name@okaxis, name@ybl), not an email address.");
                        } else {
                          e.target.setCustomValidity("");
                        }
                      }}
                      placeholder="yourname@okaxis"
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm"
                      required
                    />
                  </div>
                ) : (
                  <div>
                    <label className="text-xs text-zinc-400">Card Number</label>
                    <input
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      placeholder="4532 XXXX XXXX 9981"
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm"
                      required
                    />
                  </div>
                )}

                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs space-y-1">
                  <div className="flex justify-between text-zinc-400">
                    <span>Selected Seats ({selectedSeats.length})</span>
                    <span className="text-white font-semibold">
                      {selectedSeats.join(", ") || "None"}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1 border-t border-zinc-800">
                    <span>Total Payable</span>
                    <span className="text-emerald-400">
                      ₹{selectedSeats.length * selectedMovie.price}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || selectedSeats.length === 0}
                className="w-full py-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:bg-zinc-800 disabled:text-zinc-500 font-bold text-sm transition"
              >
                {loading
                  ? "Processing via Gateway..."
                  : selectedSeats.length === 0
                  ? "Select Seats to Pay"
                  : `Pay ₹${selectedSeats.length * selectedMovie.price} & Book`}
              </button>
            </form>
          </section>
        )}

        {/* My Tickets / Admin Live Bookings */}
        <section className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-sm uppercase tracking-wider text-zinc-300">
              {isAdmin
                ? `Admin Live Feed: All Bookings (${bookings.length})`
                : `My Confirmed Tickets (${visibleBookings.length})`}
            </h3>
            <button
              onClick={() => setProfileOpen(true)}
              className="text-xs text-rose-400 hover:underline font-semibold"
            >
              Open Profile Wallet →
            </button>
          </div>
          {visibleBookings.length === 0 ? (
            <p className="text-xs text-zinc-500">
              {isAdmin
                ? "No tickets booked across network yet."
                : "You have not booked any tickets on this device yet."}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {visibleBookings.map((b) => (
                <div
                  key={b._id}
                  className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 flex justify-between items-center text-xs"
                >
                  <div>
                    <p className="font-bold text-white">
                      {b?.movieTitle || ""}{" "}
                      <span className="text-rose-400">({Array.isArray(b?.seats) ? b.seats.join(", ") : (b?.seats || "")})</span>
                    </p>
                    <p className="text-zinc-400 mt-0.5">
                      {b.userName} • {b?.paymentMethod || ""} ({b.paymentId})
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">
                    ₹{b?.amount ?? ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-zinc-900 bg-zinc-950 py-5 text-center text-xs text-zinc-500">
        instantbook-show • Protected by Autonomous Self-Healing API Gateway & Atomic Seat Engine
      </footer>
    </div>
  );
}


function resetAllUserAndTicketStorageOnce() {
  try {
    if (localStorage.getItem("ib_clean_user_v4_done") === "1") return;
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k !== "ib_real_payment_enabled" && k !== "ib_merchant_upi_id") {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    sessionStorage.clear();
    localStorage.setItem("ib_clean_user_v4_done", "1");
  } catch (_) {}
}
resetAllUserAndTicketStorageOnce();

const GATEWAY_ORIGIN = "https://bookmyshow-self-healing.onrender.com";
const IB_ALL_BOOKINGS_KEY = "ib_all_bookings_v3";
const IB_LOCKED_SEATS_KEY = "ib_locked_seats_v3";
const IB_ACTIVE_USER_KEY = "ib_active_user_v1";


function wipeStaleBookingDataOnce() {
  try {
    if (localStorage.getItem("ib_fresh_reset_v3_done") === "1") return;
    ["ib_all_bookings_v1", "ib_all_bookings_v2", "ib_locked_seats_v1", "ib_locked_seats_v2"].forEach((k) => {
      localStorage.removeItem(k);
    });
    localStorage.setItem("ib_all_bookings_v3", "[]");
    localStorage.setItem("ib_locked_seats_v3", "{}");
    localStorage.setItem("ib_fresh_reset_v3_done", "1");
    const banner = document.getElementById("ib-top-eticket-banner");
    if (banner) banner.remove();
  } catch (_) {}
}

function loadAllBookings() {
  wipeStaleBookingDataOnce();
  try {
    const rawList = localStorage.getItem(IB_ALL_BOOKINGS_KEY);
    const parsed = rawList ? JSON.parse(rawList) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function saveBookingRecord(pass) {
  if (!pass) return [];
  const isAdminSession = Boolean(
    pass.isAdminPass ||
    (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("admin") === "true")
  );
  let ownerEmail = String(pass.userEmail || pass.email || "").trim().toLowerCase();
  if (!ownerEmail && !isAdminSession) {
    try {
      const p = JSON.parse(localStorage.getItem("ibs_user_profile") || "null");
      const s = JSON.parse(localStorage.getItem("ib_pure_user_session_v1") || "null");
      ownerEmail = String(p?.email || s?.email || "").trim().toLowerCase();
    } catch (_) {}
  }
  const taggedPass = Object.assign({}, pass, {
    userEmail: ownerEmail || "",
    isAdminPass: Boolean(pass.isAdminPass || isAdminSession),
  });
  const current = loadAllBookings();
  const next = [taggedPass, ...current.filter((item) => item && item.bookingId !== pass.bookingId)].slice(0, 60);
  try {
    localStorage.setItem(IB_ALL_BOOKINGS_KEY, JSON.stringify(next));
  } catch (_) {}
  return next;
}

function loadLockedSeats() {
  try {
    const rawMap = localStorage.getItem(IB_LOCKED_SEATS_KEY);
    const parsed = rawMap ? JSON.parse(rawMap) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (_) {
    return {};
  }
}

function lockBookedSeatsInStore(title, seatsCsv, opts = {}) {
  if (typeof window !== "undefined" && window.__IB_REAL_PAYMENT_ENABLED__ && !opts.verified && !opts.isAdminPass) {
    return loadLockedSeats();
  }
  const map = loadLockedSeats();
  const movieKey = String(title || "show").trim().toLowerCase();
  const existing = new Set(Array.isArray(map[movieKey]) ? map[movieKey] : []);
  String(seatsCsv || "")
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean)
    .forEach((code) => existing.add(code));
  map[movieKey] = Array.from(existing);
  try {
    localStorage.setItem(IB_LOCKED_SEATS_KEY, JSON.stringify(map));
  } catch (_) {}
  return map;
}

function loadActiveUser() {
  try {
    if (new URLSearchParams(window.location.search).get("admin") !== "true" && (window.__IB_SIGNED_OUT__ === "1" || sessionStorage.getItem("ib_user_signed_out_v1") === "1")) {
      return null;
    }
    if (new URLSearchParams(window.location.search).get("admin") === "true") {
      const rawAdminU = localStorage.getItem(IB_ACTIVE_USER_KEY);
      return rawAdminU ? JSON.parse(rawAdminU) : null;
    }
    const resetFlag = "ib_fresh_reset_v20261205";
    if (!localStorage.getItem(resetFlag)) {
      ["ib_pure_user_session_v1", "ib_active_user_v1", "ib_google_user", "ib_user_profile", "google_user", "ib_auth_user", "user_profile", "logged_in_user", "gis_credential"].forEach((k) => {
        try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (_) {}
      });
      try { window.google?.accounts?.id?.disableAutoSelect?.(); if (typeof window.__ibSyncHeaderAuthUI === "function") window.__ibSyncHeaderAuthUI(); } catch (_) {}
      localStorage.setItem(resetFlag, "1");
      return null;
    }
    const rawUser = localStorage.getItem("ib_pure_user_session_v1");
    if (!rawUser) return null;
    const parsed = JSON.parse(rawUser);
    return parsed && typeof parsed.email === "string" && parsed.email.includes("@") ? { email: parsed.email.trim().toLowerCase() } : null;
  } catch (_) {
    return null;
  }
}

function saveActiveUser(u) {
  try {
    if (new URLSearchParams(window.location.search).get("admin") === "true") {
      if (u) localStorage.setItem(IB_ACTIVE_USER_KEY, JSON.stringify(u));
      else localStorage.removeItem(IB_ACTIVE_USER_KEY);
      return;
    }
    const em = String(u?.email || u || "").trim().toLowerCase();
    if (em && em.includes("@")) {
      localStorage.setItem("ib_pure_user_session_v1", JSON.stringify({ email: em }));
    } else {
      localStorage.removeItem("ib_pure_user_session_v1");
      sessionStorage.removeItem("ib_pure_user_session_v1");
    }
  } catch (_) {}
}

async function checkRemotePaymentBreakerOpen() {
  try {
    if (window.__BMS_CB_OPEN__ === true) return true;
    const badgeEl = Array.from(document.querySelectorAll("span, div, button")).find(
      (el) => el && el.children.length === 0 && /^(OPEN|TRIPPED)$/i.test((el.innerText || "").trim())
    );
    if (badgeEl) return true;

    const endpoints = ["/api/health", "/api/status", "/health", "/status", "/api/circuit-breaker"];
    for (const ep of endpoints) {
      try {
        const ctrl = new AbortController();
        const tid = setTimeout(() => ctrl.abort(), 1500);
        const res = await fetch(GATEWAY_ORIGIN + ep, { signal: ctrl.signal });
        clearTimeout(tid);
        if (!res.ok) continue;
        const txt = await res.text();
        if (
          /(?:bms_payment|bms_booking)[\s\S]{0,260}(?:"state"\s*:\s*"OPEN"|OPEN|TRIPPED)/i.test(txt) ||
          /"state"\s*:\s*"OPEN"/i.test(txt) ||
          /"circuit_state"\s*:\s*"OPEN"/i.test(txt)
        ) {
          window.__BMS_CB_OPEN__ = true;
          return true;
        }
      } catch (_) {}
    }
  } catch (_) {}
  return false;
}

async function triggerRemoteGatewayHeal() {
  window.__BMS_CB_OPEN__ = false;
  const healPaths = ["/api/heal", "/heal", "/api/reset", "/api/circuit-breaker/reset"];
  const services = ["bms_booking", "bms_payment"];
  for (const svc of services) {
    for (const hp of healPaths) {
      try {
        await fetch(GATEWAY_ORIGIN + hp, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ service: svc })
        });
      } catch (_) {}
    }
  }
  window.dispatchEvent(new CustomEvent("ib_gateway_healed"));
}

function extractSelectedShowContext(triggerBtn) {
  let titleText = "";
  let seatsText = "";
  let theatreText = "";
  let showtimeText = "";
  let posterUrl = "";
  let amountText = "";

  const isBrandOrChromeNoise = (s) =>
    !s ||
    s.length < 2 ||
    s.length > 85 ||
        /instantbook-show|instantshow|\bclosed\b|\bopen\b|all eyes this way|select seats|payment mode|total payable|my confirmed tickets|confirmed tickets|admin live feed/i.test(s) ||
        document.querySelector("[role='dialog'], .modal, [class*='booking'], [class*='checkout'], section, article") ||
      document.body;

    const headingNodes = Array.from(document.querySelectorAll("h1, h2, h3, h4, [data-testid='movie-title']"));
    for (const h of headingNodes) {
      if (!h || h.offsetParent === null) continue;
      const rect = h.getBoundingClientRect();
      if (rect.top < 72 && rect.left < 360) continue;
      const rawT = (h.innerText || h.textContent || "").trim().replace(/\s*[-–|•]\s*(?:book tickets|seat selection|closed|open).*$/i, "").trim();
      if (!isBrandOrChromeNoise(rawT)) {
        titleText = rawT;
        break;
      }
    }

    const bodyText = document.body.innerText || "";
    const summarySeatMatch = bodyText.match(/selected\s+seats(?:\s*\(\d+\))?\s*[:\-]?\s*([A-Z]\d{1,2}(?:\s*,\s*[A-Z]\d{1,2})*)/i);
    if (summarySeatMatch && summarySeatMatch[1]) {
      seatsText = summarySeatMatch[1].replace(/\s+/g, " ").trim();
    }

    if (!seatsText) {
      const seatNodes = Array.from(
        document.querySelectorAll("button[aria-pressed='true'], [data-selected='true'], .seat-selected, .selected-seat")
      );
      const seatCodes = [];
      for (const sn of seatNodes) {
        if (sn === triggerBtn || sn.contains(triggerBtn)) continue;
        const rawCode = (sn.getAttribute("data-seat") || sn.innerText || sn.textContent || "").trim();
        if (/^[A-Z]{1,2}\d{1,2}$/i.test(rawCode) && !seatCodes.includes(rawCode.toUpperCase())) {
          seatCodes.push(rawCode.toUpperCase());
        }
      }
      if (seatCodes.length > 0) {
        seatsText = seatCodes.join(", ");
      }
    }

    const imgs = Array.from(document.querySelectorAll("img"));
    for (const img of imgs) {
      if (!img.src || img.src.startsWith("data:")) continue;
      const rect = img.getBoundingClientRect();
      if (rect.width < 32 || rect.height < 32) continue;
      if (rect.top < 72 && rect.width > 500) continue;
      const altLower = (img.alt || "").toLowerCase();
      if (altLower.includes("logo") || altLower.includes("instantbook")) continue;
      posterUrl = img.src;
      break;
    }

    const allText = ((typeof scope !== "undefined" && scope && scope.innerText) || (typeof bodyText !== "undefined" ? bodyText : "") || (document.body ? document.body.innerText : ""));
    const timeMatch = allText.match(/\b\d{1,2}:\d{2}\s?(?:AM|PM)\b/i);
    if (timeMatch) showtimeText = "Today - " + timeMatch[0].toUpperCase();
    const theatreMatch = allText.match(/(?:PVR|INOX|Cinepolis|AGS|Rohini|KG|Brookefields|Prozone|Orion)[^\n]{0,45}/i);
    if (theatreMatch) theatreText = theatreMatch[0].trim();
    try {
    const payBtnMatch = allText.match(/pay\s+(₹\s?\d+)/i);
    const totalMatch = allText.match(/total\s+payable\s*(₹\s?\d+)/i);
    amountText = (payBtnMatch && payBtnMatch[1]) || (totalMatch && totalMatch[1]) || "₹240";
  } catch (_) {}

  return {
    title: titleText || "Selected Show",
    seats: seatsText || "E3",
    theatre: theatreText || "PVR Cinemas: Brookefields, Coimbatore",
    showtime: showtimeText || "Today - 07:15 PM",
    city: "Coimbatore / Tamil Nadu",
    poster: posterUrl,
    amount: amountText
  };
}

function resolveSeatCodeFromButton(btn) {
  if (!btn) return "";
  const explicit = (btn.getAttribute("data-seat") || btn.getAttribute("aria-label") || "").trim().toUpperCase();
  const explicitMatch = explicit.match(/\b([A-Z]\d{1,2})\b/);
  if (explicitMatch) return explicitMatch[1];

  const numTxt = (btn.innerText || btn.textContent || "").trim();
  if (/^[A-Z]\d{1,2}$/i.test(numTxt)) return numTxt.toUpperCase();
  if (!/^\d{1,2}$/.test(numTxt)) return "";

  const rowParent = btn.parentElement;
  if (!rowParent) return "";
  const rowText = (rowParent.innerText || "").trim();
  const rowLetterMatch = rowText.match(/^([A-Z])\b/);
  if (rowLetterMatch) {
    return rowLetterMatch[1] + numTxt;
  }

  const prevSib = rowParent.previousElementSibling;
  if (prevSib && /^[A-Z]$/i.test((prevSib.innerText || "").trim())) {
    return (prevSib.innerText || "").trim().toUpperCase() + numTxt;
  }
  return "";
}

function getCurrentMovieLockedSet(lockedMap) {
  const ctx = extractSelectedShowContext(null);
  const movieKey = String(ctx.title || "").trim().toLowerCase();
  const set = new Set();
  if (movieKey && Array.isArray(lockedMap[movieKey])) {
    lockedMap[movieKey].forEach((s) => set.add(String(s).toUpperCase()));
  }
  Object.values(lockedMap || {}).forEach((arr) => {
    if (Array.isArray(arr)) arr.forEach((s) => set.add(String(s).toUpperCase()));
  });
  return set;
}

function applyLockedSeatVisuals(lockedMap) {
  try {
    const soldSet = getCurrentMovieLockedSet(lockedMap || {});
    if (soldSet.size === 0) return;

    const seatButtons = Array.from(document.querySelectorAll("button, [role='button']"));
    for (const b of seatButtons) {
      const code = resolveSeatCodeFromButton(b);
      if (code && soldSet.has(code)) {
        b.setAttribute("data-locked", "true");
        b.setAttribute("data-sold-seat", code);
        b.setAttribute("aria-disabled", "true");
        b.setAttribute("aria-pressed", "false");
        b.setAttribute("data-selected", "false");
        if ("disabled" in b) b.disabled = true;
        // Exact Sold legend color (dark grey tile, muted text, unclickable)
        b.style.backgroundColor = "#262626";
        b.style.borderColor = "#262626";
        b.style.color = "#737373";
        b.style.opacity = "0.85";
        b.style.cursor = "not-allowed";
        b.style.pointerEvents = "none";
      }
    }
  } catch (_) {}
}

function syncZeroPayLabelOnDom() {}

function injectRecentFeedIntoExistingGrid() {
  try {
    document.querySelectorAll("[data-ib-recent-feed='true']").forEach((n) => n.remove());
  } catch (_) {}
}

function escapeHtmlSimple(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}


function renderTopTicketBannerAboveMovies() {
  try {
    const existing = document.getElementById("ib-top-eticket-banner");
    if (existing) existing.remove();
  } catch (_) {}
}




function recordAdminBookingId(rec) {
  try {
    if (!rec) return;
    const ids = [rec._id, rec.bookingId, rec.paymentId, rec.id].filter(Boolean).map(String);
    if (ids.length === 0) return;
    const prev = JSON.parse(localStorage.getItem("ib_admin_booking_ids_v1") || "[]");
    const next = Array.from(new Set([...ids, ...(Array.isArray(prev) ? prev : [])])).slice(0, 200);
    localStorage.setItem("ib_admin_booking_ids_v1", JSON.stringify(next));
  } catch (_) {}
}
function isAdminTrackedBooking(b) {
  try {
    if (!b) return false;
    if (b.isAdminPass === true || b.isAdmin === true || b.bookedByRole === "admin") return true;
    const role = String(b?.bookedByRole || b?.role || "").trim().toLowerCase();
    if (role === "admin") return true;
    const adminIds = JSON.parse(localStorage.getItem("ib_admin_booking_ids_v1") || "[]");
    if (!Array.isArray(adminIds) || adminIds.length === 0) return false;
    const cand = [b._id, b.bookingId, b.paymentId, b.id].filter(Boolean).map(String);
    return cand.some((id) => adminIds.includes(id));
  } catch (_) {
    return false;
  }
}

function ibIsAdminModeActive() {
  try {
    return new URLSearchParams(window.location.search).get("admin") === "true";
  } catch (_) {
    return false;
  }
}

function syncNativeProfileAndDrawerState(isAdmin, currentUser) {
  if (ibIsAdminModeActive()) return;
  try {
    // Strictly target ONLY the top navbar profile button (y < 68, right side) — never touch Language filter pills below it
    const allButtons = Array.from(document.querySelectorAll("button"));
    for (const btn of allButtons) {
      if (!btn || btn.offsetParent === null) continue;
      const rect = btn.getBoundingClientRect();
      if (rect.top < 0 || rect.top > 68 || rect.height > 54) continue;
      if (rect.left < window.innerWidth * 0.65) continue;

      const txt = (btn.innerText || "").trim();
      if (!txt || /all cities|turn payment|admin:/i.test(txt)) continue;

      const hasAnyEmail = Boolean(
        (currentUser && currentUser.email && currentUser.email.includes("@")) ||
        sessionStorage.getItem("ib_active_user_email") ||
        localStorage.getItem("ib_active_user_email")
      );
      if (!isAdmin && !hasAnyEmail) {
        btn.style.display = "";
        btn.removeAttribute("data-ib-user-pill");
      } else if (!isAdmin && hasAnyEmail) {
        if (/^log\s*in$/i.test(txt)) {
          btn.style.setProperty("display", "none", "important");
        }
      }
    }

    // Inside side drawer: if NOT logged in (and not admin), hide Personal Details & Stored Tickets until user logs in
    const personalHeader = Array.from(document.querySelectorAll("h1,h2,h3,h4,div,span")).find(
      (el) => el && /personal\s+details/i.test((el.innerText || "").trim()) && (el.innerText || "").trim().length < 45
    );
    if (personalHeader) {
      const drawerPanel = personalHeader.closest("aside, [role='dialog'], div[class*='fixed']");
      if (drawerPanel) {
        const existingGate = drawerPanel.querySelector("#ib-drawer-login-prompt");
        if (!isAdmin && (!currentUser || !currentUser.email || !currentUser.email.includes("@"))) {
          Array.from(drawerPanel.children).forEach((child, idx) => {
            if (idx > 0 && child.id !== "ib-drawer-login-prompt") {
              child.style.display = "none";
            }
          });
          if (!existingGate) {
            const promptBox = document.createElement("div");
            promptBox.id = "ib-drawer-login-prompt";
            promptBox.className = "mt-6 rounded-2xl bg-neutral-900 border border-white/10 p-5 text-center space-y-3";
            promptBox.innerHTML = `
              <div class="text-sm font-bold text-white">Welcome to InstantShow</div>
              <p class="text-xs text-neutral-400">Sign in with Google, Apple, or Mobile Number to view your personal details and tickets.</p>
              <button type="button" id="ib-drawer-signin-btn" class="w-full py-2.5 rounded-full bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white cursor-pointer">
                Log in / Sign up
              </button>
            `;
            drawerPanel.appendChild(promptBox);
            const sBtn = promptBox.querySelector("#ib-drawer-signin-btn");
            if (sBtn) sBtn.onclick = () => window.__IB_OPEN_LOGIN__ && window.__IB_OPEN_LOGIN__();
          }
        } else {
          if (existingGate) existingGate.remove();
          Array.from(drawerPanel.children).forEach((child) => {
            child.style.display = "";
          });
          if (!isAdmin && currentUser) {
            const inputs = Array.from(drawerPanel.querySelectorAll("input"));
            if (inputs[0] && inputs[0].value !== (currentUser.name || "")) inputs[0].value = currentUser.name || "";
            if (inputs[1] && inputs[1].value !== (currentUser.email || "")) inputs[1].value = currentUser.email || "";
            if (inputs[2] && inputs[2].value !== (currentUser.phone || "")) inputs[2].value = currentUser.phone || "";
          }
        }
      }
    }
  } catch (_) {}
}



function setReactInputValue(el, nextVal) {
  try {
    const proto =
      el.tagName && el.tagName.toLowerCase() === "textarea"
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value") && Object.getOwnPropertyDescriptor(proto, "value").set;
    if (setter) {
      setter.call(el, nextVal);
    } else {
      el.value = nextVal;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  } catch (_) {}
}







function sanitizeUserPaymentDisabledNotice(isAdmin) {
  if (isAdmin) return;
  try {
    const nodes = Array.from(document.querySelectorAll("p, div, span"));
    for (const el of nodes) {
      if (!el || el.children.length > 0) continue;
      const raw = (el.textContent || "").trim();
      if (/real payment is currently/i.test(raw) || /payment:\s*on/i.test(raw) || /\?admin=true/i.test(raw)) {
        el.textContent = "Real payment is currently off by the admin.";
      }
    }
  } catch (_) {}
}


function suppressDisabledPopupWhenRealPayOn(isRealPayOn) {
  if (!isRealPayOn) return;
  try {
    const allEls = Array.from(document.querySelectorAll("div, section, article, aside"));
    for (const el of allEls) {
      if (!el || el.children.length > 8) continue;
      const txt = (el.innerText || "").trim();
      if (/payment\s+disabled\s+by\s+admin|admin\s+payment\s+approval\s+required/i.test(txt) && txt.length < 400) {
        const modalBox = el.closest("div[class*='fixed']") || el;
        if (modalBox && modalBox !== document.body && modalBox.id !== "root") {
          modalBox.style.setProperty("display", "none", "important");
        }
      }
    }
  } catch (_) {}
}








function mountPaymentToggleInsideAdminSreBar(isAdmin) {
  try {
    const isAdminNow = Boolean(isAdmin) || new URLSearchParams(window.location.search).get("admin") === "true";
    if (!isAdminNow) return;

    // 1. Remove any sticky bottom-right Real Pay card if still present
    for (const box of Array.from(document.querySelectorAll("div"))) {
      if (!box) continue;
      const cls = String(box.className || "");
      const txt = (box.innerText || "").trim();
      if (cls.includes("fixed") && cls.includes("bottom-") && /receiver\s+upi\s+handle/i.test(txt) && txt.length < 220) {
        box.style.setProperty("display", "none", "important");
      }
    }

    // 2. Find "Crash Payment (:5002)" button inside "Admin SRE Control Panel Active" bar and replace it
    const crashBtn = Array.from(document.querySelectorAll("button")).find(
      (b) => b && /crash\s+payment/i.test((b.innerText || b.textContent || "").trim())
    );
    if (!crashBtn || !crashBtn.parentElement) return;

    crashBtn.style.setProperty("display", "none", "important");
    const btnRow = crashBtn.parentElement;

    const isPayOn = Boolean(window.__IB_REAL_PAYMENT_ENABLED__);
    const upiVal = localStorage.getItem("ib_merchant_upi_id") || "mohammedshakil8584@okhdfcbank";

    let host = btnRow.querySelector("#ib-sre-inline-pay-controls");
    if (!host) {
      host = document.createElement("div");
      host.id = "ib-sre-inline-pay-controls";
      host.style.display = "inline-flex";
      host.style.flexWrap = "wrap";
      host.style.alignItems = "center";
      host.style.gap = "8px";
      btnRow.appendChild(host);
    }

    const statusKey = `${isPayOn}|${upiVal}`;
    if (host.getAttribute("data-ib-state") !== statusKey) {
      host.setAttribute("data-ib-state", statusKey);
      host.innerHTML = `
        <span style="padding:6px 12px;border-radius:9999px;font-size:12px;font-weight:700;border:1px solid ${
          isPayOn ? "rgba(16,185,129,0.45)" : "rgba(245,158,11,0.45)"
        };background:${isPayOn ? "rgba(6,78,59,0.55)" : "rgba(120,53,15,0.45)"};color:${
          isPayOn ? "#6ee7b7" : "#fcd34d"
        };">
          ${isPayOn ? "REAL PAY: ON" : "REAL PAY: OFF (₹0)"}
        </span>
        <button type="button" id="ib-sre-toggle-pay-btn" style="padding:7px 14px;border-radius:9999px;font-size:12px;font-weight:700;color:#fff;border:none;cursor:pointer;background:${
          isPayOn ? "#e11d48" : "#059669"
        };">
          ${isPayOn ? "Turn Payment OFF" : "Turn Payment ON"}
        </button>
        <input type="text" id="ib-sre-upi-input" value="${upiVal.replace(/"/g, "&quot;")}" title="Receiver UPI Handle" placeholder="Receiver UPI Handle" style="padding:6px 12px;border-radius:9999px;font-size:12px;background:#18181b;color:#f4f4f5;border:1px solid rgba(255,255,255,0.16);outline:none;width:210px;" />
      `;

      const toggleBtn = host.querySelector("#ib-sre-toggle-pay-btn");
      if (toggleBtn) {
        toggleBtn.onclick = () => {
          if (typeof window.__IB_TOGGLE_REAL_PAY__ === "function") {
            window.__IB_TOGGLE_REAL_PAY__();
          } else {
            const next = !Boolean(window.__IB_REAL_PAYMENT_ENABLED__);
            window.__IB_REAL_PAYMENT_ENABLED__ = next;
            try {
              localStorage.setItem("ib_real_payment_enabled", next ? "true" : "false");
            } catch (_) {}
          }
          setTimeout(() => mountPaymentToggleInsideAdminSreBar(true), 60);
        };
      }

      const upiInput = host.querySelector("#ib-sre-upi-input");
      if (upiInput) {
        upiInput.onchange = (e) => {
          const val = String(e.target.value || "").trim() || "mohammedshakil8584@okhdfcbank";
          try {
            localStorage.setItem("ib_merchant_upi_id", val);
          } catch (_) {}
          const st = typeof window.__IB_GET_REAL_PAY_STATE__ === "function" ? window.__IB_GET_REAL_PAY_STATE__() : null;
          if (st && typeof st.setMerchantUpi === "function") st.setMerchantUpi(val);
        };
      }
    }
  } catch (_) {}
}


function removeSreHealthBadgeEverywhere() {
  try {
    if (!document.getElementById("ib-hide-sre-health-css")) {
      const st = document.createElement("style");
      st.id = "ib-hide-sre-health-css";
      st.textContent = `
        [data-ib-sre-hidden="1"] {
          display: none !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }
      `;
      document.head.appendChild(st);
    }

    for (const el of Array.from(document.querySelectorAll("div, button, span, aside, section"))) {
      if (!el || el === document.body || el.id === "root") continue;
      const txt = (el.innerText || el.textContent || "").trim();
      if ((/sre\s+health/i.test(txt) || /"ON"\s*:\s*"OFF"/.test(txt)) && txt.length < 90) {
        const pill = el.closest("div[class*='fixed'], button[class*='fixed']") || el;
        if (pill && pill !== document.body && pill.id !== "root") {
          pill.setAttribute("data-ib-sre-hidden", "1");
        }
      }
    }
  } catch (_) {}
}


function deriveNameFromEmailPrefix(_emailStr) {
  return "";
}

function installUserGoogleSignInInterceptor() {
  if (new URLSearchParams(window.location.search).get("admin") === "true") return;
  if (window.__IB_USER_GIS_HOOKED__) return;
  window.__IB_USER_GIS_HOOKED__ = true;

  const persistUserFromEmail = (email) => {
    if (new URLSearchParams(window.location.search).get("admin") === "true") return;
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) return;
    const derivedName = (typeof deriveNameFromEmailPrefix === "function" ? "" : "") || cleanEmail.split("@")[0];
    const profileObj = { name: derivedName, email: cleanEmail };
    try {
      localStorage.setItem("ib_pure_user_session_v1", JSON.stringify(profileObj));
      window.dispatchEvent(new Event("ib-user-session-updated"));
    } catch (_) {}
  };

  const patchGisInitialize = () => {
    try {
      const idApi = window.google && window.google.accounts && window.google.accounts.id;
      if (idApi && typeof idApi.initialize === "function" && !idApi.__ibWrappedInit) {
        const origInit = idApi.initialize.bind(idApi);
        idApi.initialize = function (cfg) {
          const wrappedCfg = Object.assign({}, cfg);
          const origCb = cfg && cfg.callback;
          wrappedCfg.callback = function (resp) {
            try {
              if (resp && resp.credential) {
                const payloadPart = resp.credential.split(".")[1];
                const b64 = payloadPart.replace(/-/g, "+").replace(/_/g, "/");
                const json = JSON.parse(decodeURIComponent(escape(window.atob(b64))));
                if (json && json.email) {
                  persistUserFromEmail(json.email);
                }
              }
            } catch (_) {}
            if (typeof origCb === "function") return origCb.apply(this, arguments);
          };
          return origInit(wrappedCfg);
        };
        idApi.__ibWrappedInit = true;
      }
    } catch (_) {}
  };

  patchGisInitialize();
  setInterval(patchGisInitialize, 400);
}

function syncGoogleUserProfileFromAuth(isAdmin) {
  try {
    const isAdminNow = Boolean(isAdmin) || new URLSearchParams(window.location.search).get("admin") === "true";
    if (isAdminNow) return;

    installUserGoogleSignInInterceptor();

    const setNativeVal = (el, val) => {
      try {
        const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
        if (setter) setter.call(el, val);
        else el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } catch (_) {}
    };

    let foundEmail = "";
    for (const key of ["ib_google_user", "ib_user_profile", "google_user", "ib_auth_user"]) {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const em = String(parsed?.email || parsed?.user?.email || "").trim().toLowerCase();
        if (em && em.includes("@")) {
          foundEmail = em;
          break;
        }
      } catch (_) {}
    }

    if (!foundEmail) return;
    const generatedName = "";

    for (const inp of Array.from(document.querySelectorAll("input, textarea"))) {
      if (!inp) continue;
      const t = (inp.getAttribute("type") || "").toLowerCase();
      const p = (inp.getAttribute("placeholder") || "").toLowerCase();
      const l = (inp.labels?.[0]?.innerText || "").toLowerCase();
      const wrap = (inp.parentElement?.innerText || "").toLowerCase();
      const blob = `${t} ${p} ${l} ${wrap}`;

      if (/upi|search|city|movie|cinema|mobile|phone/i.test(blob) && !/email|gmail/i.test(blob)) continue;

      if (t === "email" || /email|mail|@gmail/i.test(blob)) {
        if (inp.value !== foundEmail) setNativeVal(inp, foundEmail);
      } else if (/full name|your name|enter your name|name/i.test(blob) && generatedName) {
        if (!inp.value || /enter your name/i.test(p) || inp.value.toLowerCase() !== generatedName.toLowerCase()) {
          setNativeVal(inp, generatedName);
        }
      }
    }
  } catch (_) {}
}


function performUserGmailSignOut() {
  try {
    if (new URLSearchParams(window.location.search).get("admin") === "true") return;
    if (new URLSearchParams(window.location.search).get("admin") === "true") return;

    try {
      if (window.google && window.google.accounts && window.google.accounts.id) {
        if (typeof window.google.accounts.id.disableAutoSelect === "function") {
          window.google.accounts.id.disableAutoSelect();
        }
        if (typeof window.google.accounts.id.revoke === "function") {
          const rawUser = localStorage.getItem("ib_google_user") || localStorage.getItem("ib_user_profile");
          try {
            const parsed = rawUser ? JSON.parse(rawUser) : null;
            if (parsed && parsed.email) {
              window.google.accounts.id.revoke(parsed.email, () => {});
            }
          } catch (_) {}
        }
      }
    } catch (_) {}

    const userKeys = [
      "ib_google_user",
      "google_user",
      "ib_user_profile",
      "ib_auth_user",
      "user_profile",
      "logged_in_user",
      "gis_credential"
    ];
    for (const k of userKeys) {
      try {
        localStorage.removeItem(k);
        sessionStorage.removeItem(k);
      } catch (_) {}
    }

    const host = document.getElementById("ib-user-gmail-signout-host");
    if (host) host.remove();

    try { setProfileOpen(false); if (typeof setShowLoginModal === "function") if (typeof setShowLoginModal === "function") setShowLoginModal(false); } catch (_) {}
  } catch (_) {
    try { setProfileOpen(false); if (typeof setShowLoginModal === "function") if (typeof setShowLoginModal === "function") setShowLoginModal(false); } catch (_) {}
  }
}

function mountUserGmailSignOutButton(isAdmin) {
  try {
    const isAdminNow = Boolean(isAdmin) || new URLSearchParams(window.location.search).get("admin") === "true";
    const existing = document.getElementById("ib-user-gmail-signout-host");

    if (isAdminNow) {
      if (existing) existing.remove();
      return;
    }

    let hasUserSession = false;
    for (const k of ["ib_google_user", "google_user", "ib_user_profile", "ib_auth_user"]) {
      try {
        const val = localStorage.getItem(k);
        if (val && val.includes("@")) {
          hasUserSession = true;
          break;
        }
      } catch (_) {}
    }

    if (!hasUserSession) {
      if (existing) existing.remove();
      return;
    }

    const profilePillBtn = Array.from(document.querySelectorAll("header button, nav button, button")).find((b) => {
      if (!b || b.id === "ib-user-gmail-signout-btn") return false;
      const rect = b.getBoundingClientRect();
      const txt = (b.innerText || b.textContent || "").trim();
      return rect.top >= 0 && rect.top < 110 && rect.height >= 28 && rect.height <= 64 && txt.length >= 2 && txt.length <= 36 && !/search|cities|movies|events|sports|stream|premieres|signs*out/i.test(txt);
    });

    if (!profilePillBtn || !profilePillBtn.parentElement) return;

    let wrap = existing;
    if (!wrap) {
      wrap = document.createElement("span");
      wrap.id = "ib-user-gmail-signout-host";
      wrap.style.display = "inline-flex";
      wrap.style.alignItems = "center";
      wrap.style.marginLeft = "8px";
      wrap.innerHTML = `
        <button
          type="button"
          id="ib-user-gmail-signout-btn"
          title="Sign out from Gmail"
          style="padding:7px 12px;border-radius:10px;font-size:12px;font-weight:700;color:#fca5a5;background:rgba(127,29,29,0.35);border:1px solid rgba(248,113,113,0.45);cursor:pointer;white-space:nowrap;"
        >
          Sign Out
        </button>
      `;
      profilePillBtn.insertAdjacentElement("afterend", wrap);
      const btn = wrap.querySelector("#ib-user-gmail-signout-btn");
      if (btn) {
        btn.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          performUserGmailSignOut();
        };
      }
    }
  } catch (_) {}
}










if (typeof window !== "undefined" && !window.__IB_ADMIN_CLICK_TRIGGER__) {
  window.__IB_ADMIN_CLICK_TRIGGER__ = true;
  document.addEventListener("click", () => {
    if (new URLSearchParams(window.location.search).get("admin") === "true") {
      requestAnimationFrame(() => enforceAdminLockedFieldsAndRedCircle(true));
    }
  });
}

function enforceAdminLockedFieldsAndRedCircle(isAdmin) {
  try {
    const activeAdmin = Boolean(isAdmin) || new URLSearchParams(window.location.search).get("admin") === "true";
    if (!activeAdmin) return;
    const isAdminNow = Boolean(isAdmin) || new URLSearchParams(window.location.search).get("admin") === "true";
    const styleId = "ib-admin-smooth-lock-style";

    if (!isAdminNow) {
      const st = document.getElementById(styleId);
      if (st) st.remove();
      return;
    }

    const ADMIN_INFO = {
      name: "Mohammed Shakil",
      email: "mohammedshakil8584@gmail.com",
      phone: ""
    };

    try {
      localStorage.setItem("ib_profile_admin_mohammed_shakil", JSON.stringify(ADMIN_INFO));
    } catch (_) {}

    if (!document.getElementById(styleId)) {
      const style = document.createElement("style");
      style.id = styleId;
      style.textContent = `
        [data-ib-locked-admin-box="1"] {
          background-color: #3f3f46 !important;
          color: #e4e4e7 !important;
          border: 1px solid rgba(255, 255, 255, 0.2) !important;
          border-radius: 12px !important;
          cursor: not-allowed !important;
          caret-color: transparent !important;
          user-select: none !important;
          opacity: 0.95 !important;
          transition: none !important;
        }
        [data-ib-admin-kill-btn="1"] {
          display: none !important;
          visibility: hidden !important;
          pointer-events: none !important;
          transition: none !important;
        }
      `;
      document.head.appendChild(style);
    }

    const setFieldValue = (el, val) => {
      try {
        const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const desc = Object.getOwnPropertyDescriptor(proto, "value");
        if (desc && typeof desc.set === "function") {
          desc.set.call(el, val);
        } else {
          el.value = val;
        }
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } catch (_) {}
    };

    for (const h of Array.from(document.querySelectorAll("h1, h2, h3, h4, p, span, div"))) {
      if (!h || h.children.length > 0) continue;
      const t = (h.textContent || "").trim();
      if (t === "Guest Movie Buff" && isAdmin) { h.textContent = "Mohammed Shakil"; } else if (/save your details for 1-click checkout/i.test(t)) {
        h.setAttribute("data-ib-admin-kill-btn", "1");
      }
    }

    for (const inp of Array.from(document.querySelectorAll("input, textarea"))) {
      if (!inp) continue;
      const t = (inp.getAttribute("type") || "").toLowerCase();
      const p = (inp.getAttribute("placeholder") || "").toLowerCase();
      const l = (inp.labels?.[0]?.innerText || "").toLowerCase();
      const wrap = (inp.parentElement?.innerText || "").toLowerCase();
      const all = `${t} ${p} ${l} ${wrap}`;

      if (/upi|search|city|movie|cinema/i.test(all) && !/email|gmail|mohammedshakil8584@gmail.com/i.test(all)) {
        continue;
      }

      let key = null;
      if (t === "email" || /email|mail|@gmail|example.com|mohammedshakil8584@gmail.com/i.test(all)) {
        key = "email";
      } else if (t === "tel" || /mobile|phone|ph.?no|number|98765/i.test(all)) {
        key = "phone";
      } else if (/full name|your name|enter your name|name|mohammed shakil/i.test(all)) {
        key = "name";
      }

      if (key) {
        const val = ADMIN_INFO[key];
        inp.setAttribute("data-ib-locked-admin-box", "1");
        inp.setAttribute("data-ib-locked-val", val);
        inp.setAttribute("readOnly", "true");
        inp.setAttribute("aria-readonly", "true");
        inp.tabIndex = -1;
        if (inp.value !== val) {
          setFieldValue(inp, val);
        }
      }
    }

    for (const btn of Array.from(document.querySelectorAll("button"))) {
      if (!btn) continue;
      const bTxt = (btn.innerText || btn.textContent || "").trim().toLowerCase();
      const bMeta = ((btn.getAttribute("title") || "") + " " + (btn.getAttribute("aria-label") || "")).toLowerCase();
      if (
        bTxt.includes("save profile") ||
        bTxt.includes("save changes") ||
        bTxt.includes("sign out") ||
        bMeta.includes("sign out") ||
        bMeta.includes("logout")
      ) {
        btn.setAttribute("data-ib-admin-kill-btn", "1");
      }
    }

    if (!window.__IB_ADMIN_SMOOTH_GUARD__) {
      window.__IB_ADMIN_SMOOTH_GUARD__ = true;
      const guardInput = (e) => {
        if (new URLSearchParams(window.location.search).get("admin") !== "true") return;
        const target = e.target?.closest ? e.target.closest("[data-ib-locked-admin-box='1']") : null;
        if (target) {
          const expected = target.getAttribute("data-ib-locked-val");
          if (expected && target.value !== expected) setFieldValue(target, expected);
          if (e.type === "keydown" || e.type === "beforeinput") {
            e.preventDefault();
          }
        }
      };
      ["click", "focusin", "beforeinput", "keydown"].forEach((ev) => {
        document.addEventListener(ev, guardInput, true);
      });

      document.addEventListener("pointerdown", () => {
        if (new URLSearchParams(window.location.search).get("admin") === "true") {
          requestAnimationFrame(() => enforceAdminLockedFieldsAndRedCircle(true));
        }
      }, true);
    }
  } catch (_) {}
}








function syncUserPageInlineAuth() {
  try {
    if (new URLSearchParams(window.location.search).get("admin") === "true") return;

    const cleanNameFromEmail = (em) => {
      const prefix = String(em || "").split("@")[0] || "";
      const words = prefix
        .replace(/\d+/g, " ")
        .replace(/[._-]+/g, " ")
        .replace(/[^a-zA-Z\s]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .split(" ")
        .filter(Boolean);
      return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
    };

    const setFieldVal = (el, val) => {
      try {
        const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
        const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
        if (setter) setter.call(el, val);
        else el.value = val;
        el.dispatchEvent(new Event("input", { bubbles: true }));
        el.dispatchEvent(new Event("change", { bubbles: true }));
      } catch (_) {}
    };

    const clearAllUserSessionAndRestart = (emailHint) => {
      try {
        if (window.google && window.google.accounts && window.google.accounts.id) {
          if (typeof window.google.accounts.id.disableAutoSelect === "function") {
            window.google.accounts.id.disableAutoSelect();
          }
          if (emailHint && typeof window.google.accounts.id.revoke === "function") {
            window.google.accounts.id.revoke(emailHint, () => {});
          }
        }
      } catch (_) {}

      const keysToClear = [
        "ib_google_user",
        "google_user",
        "ib_user_profile",
        "ib_auth_user",
        "user_profile",
        "logged_in_user",
        "gis_credential",
        "ib_active_user"
      ];
      for (const k of keysToClear) {
        try {
          localStorage.removeItem(k);
          sessionStorage.removeItem(k);
        } catch (_) {}
      }

      // Also clear any non-admin user profile keys in localStorage
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const key = localStorage.key(i);
          if (!key) continue;
          if (/admin|locked_seats|all_bookings|real_payment|merchant_upi/i.test(key)) continue;
          if (/user|profile|auth|google|session|login/i.test(key)) {
            localStorage.removeItem(key);
          }
        }
      } catch (_) {}

      const hBtn = document.getElementById("ib-user-header-signout");
      if (hBtn) hBtn.remove();
      const dBtn = document.getElementById("ib-user-drawer-signout");
      if (dBtn) dBtn.remove();

      const baseUrl = window.location.origin + window.location.pathname;
      window.location.replace(baseUrl);
    };

    let signedUser = null;
    for (const k of ["ib_google_user", "ib_user_profile", "google_user", "ib_auth_user", "ib_active_user"]) {
      try {
        const raw = localStorage.getItem(k);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const em = String(parsed?.email || parsed?.user?.email || "").trim().toLowerCase();
        if (em && em.includes("@")) {
          const nm = cleanNameFromEmail(em) || String(parsed?.name || "").replace(/\d+/g, "").trim() || em;
          signedUser = { email: em, name: nm };
          break;
        }
      } catch (_) {}
    }

    if (signedUser) {
      try {
        localStorage.setItem("ib_user_profile", JSON.stringify(signedUser));
        localStorage.setItem("ib_google_user", JSON.stringify(signedUser));
        try { window.dispatchEvent(new CustomEvent("ib_user_session_changed", { detail: { email: signedUser.email, name: signedUser.name } })); } catch (_) {}
      } catch (_) {}

      for (const inp of Array.from(document.querySelectorAll("input, textarea"))) {
        if (!inp || inp.closest("[data-admin-panel='true']")) continue;
        const t = (inp.getAttribute("type") || "").toLowerCase();
        const p = (inp.getAttribute("placeholder") || "").toLowerCase();
        const l = (inp.labels?.[0]?.innerText || "").toLowerCase();
        const wrap = (inp.parentElement?.innerText || "").toLowerCase();
        const info = `${t} ${p} ${l} ${wrap}`;

        if (t === "email" || /email|mail|@gmail/i.test(info)) {
          if (inp.value !== signedUser.email) setFieldVal(inp, signedUser.email);
        } else if (/full name|your name|enter your name|\bname\b/i.test(info) && !/upi|city|search/i.test(info)) {
          if (inp.value !== signedUser.name) setFieldVal(inp, signedUser.name);
        }
      }
    }

    // Show "Profile" with gradient user icon when signed in and "Log in" when signed out
    // Show "Profile" with gradient user icon when signed in and "Log in" when signed out
    const hasPersistedSession = Boolean(
      signedUser ||
      (() => {
        try {
          for (const k of ["ib_google_user", "ib_user_profile", "ibs_user_profile", "ib_active_user_v1", "ib_pure_user_session_v1", "google_user", "ib_auth_user"]) {
            const raw = localStorage.getItem(k);
            if (!raw) continue;
            if (raw.includes("@")) return true;
            try {
              const obj = JSON.parse(raw);
              const em = String(obj?.email || obj?.user?.email || "").trim();
              if (em.includes("@")) return true;
            } catch (_) {}
          }
        } catch (_) {}
        return false;
      })()
    );

    Array.from(document.querySelectorAll("header button, nav button, button")).forEach((b) => {
      if (!b || b.id === "ib-user-header-signout" || b.id === "ib-user-drawer-signout" || b.id === "ib-user-gmail-signout-btn" || b.getAttribute("data-ib-icon-profile") === "1") return;
      const r = b.getBoundingClientRect();
      const txt = (b.innerText || b.textContent || "").trim();
      if (r.top >= 0 && r.top < 150 && txt.length > 0 && txt.length <= 24 && !/search|cities|all|turn payment|admin:/i.test(txt)) {
        if (hasPersistedSession && (/^log\s*in$/i.test(txt) || /^user$/i.test(txt) || /^profile$/i.test(txt) || b.dataset.ibAuthBtn === "1")) {
          b.dataset.ibAuthBtn = "1";
          const targetHtml = `<span style="display:inline-flex;align-items:center;gap:8px;"><span style="width:24px;height:24px;border-radius:9999px;background:linear-gradient(135deg,#f43f5e,#8b5cf6);color:#ffffff;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 2px 8px rgba(139,92,246,0.35);"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21a8 8 0 0 0-16 0"/><circle cx="12" cy="7" r="4"/></svg></span><span>Profile</span></span>`;
          if (b.innerHTML !== targetHtml) {
            b.setAttribute("data-ib-styled-profile", "1");
            b.innerHTML = targetHtml;
          }
        } else if (!hasPersistedSession && (/^profile$/i.test(txt) || b.dataset.ibAuthBtn === "1")) {
          b.dataset.ibAuthBtn = "1";
          b.removeAttribute("data-ib-styled-profile");
        }
      }
    });

    const hasUserNow = Boolean((typeof signedUser !== "undefined" && signedUser?.email) || hasPersistedSession);
    let keptFirstLogin = false;
    document.querySelectorAll("header button, nav button, button").forEach((b) => {
      if (!b || b.id === "ib-user-header-signout" || b.id === "ib-user-drawer-signout" || b.getAttribute("data-ib-icon-profile") === "1") return;
      const r = b.getBoundingClientRect();
      const txt = (b.innerText || b.textContent || "").replace(/\s+/g, " ").trim();
      if (r.top >= 0 && r.top < 160 && /^log\s*in(\s*\/\s*sign\s*up)?$/i.test(txt)) {
        if (hasUserNow) {
          b.style.setProperty("display", "none", "important");
        } else if (!keptFirstLogin) {
          keptFirstLogin = true;
          b.style.removeProperty("display");
        } else {
          b.style.setProperty("display", "none", "important");
        }
      }
    });

    // Place Sign Out button in top header bar ONLY after user logs in
    let headerSignOut = document.getElementById("ib-user-header-signout");
    if (!signedUser) {
      if (headerSignOut) headerSignOut.remove();
    } else if (!headerSignOut) {
      const topRightAnchor = Array.from(document.querySelectorAll("header button, nav button, button")).find((b) => {
        if (!b || b.id === "ib-user-header-signout" || b.id === "ib-user-drawer-signout") return false;
        const r = b.getBoundingClientRect();
        const txt = (b.innerText || b.textContent || "").trim().toLowerCase();
        return (
          r.top >= 0 &&
          r.top < 120 &&
          r.right > 450 &&
          txt.length >= 2 &&
          txt.length <= 45 &&
          !/^log\s*in$|^sign\s*in$|^sign\s*out$|search|cities|all/i.test(txt)
        );
      });

      if (topRightAnchor) {
        headerSignOut = document.createElement("button");
        headerSignOut.type = "button";
        headerSignOut.id = "ib-user-header-signout";
        headerSignOut.textContent = "Sign Out";
        headerSignOut.style.cssText =
          "margin-left:8px;padding:6px 12px;border-radius:9px;font-size:12px;font-weight:700;color:#fca5a5;background:rgba(127,29,29,0.85);border:1px solid rgba(248,113,113,0.55);cursor:pointer;white-space:nowrap;";
        headerSignOut.onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          clearAllUserSessionAndRestart(signedUser?.email);
        };
        topRightAnchor.insertAdjacentElement("afterend", headerSignOut);
      }
    }

    // Place Sign Out button inside user drawer if open
  } catch (_) {}
}













// [IB_ISOLATED_USER_ONLY_START]
function runIsolatedUserPageSync(isAdmin, currentUser, setCurrentUser) {
  try {
    if (isAdmin || new URLSearchParams(window.location.search).get("admin") === "true") return;
    if (window.__IB_SIGNED_OUT__ === "1" || sessionStorage.getItem("ib_user_signed_out_v1") === "1") return;

    let activeEmail = "";
    try {
      const sp = JSON.parse(localStorage.getItem("ibs_user_profile") || "null");
      if (sp && sp.email) activeEmail = String(sp.email).trim().toLowerCase();
    } catch (_) {}
    if (!activeEmail && currentUser?.email) {
      activeEmail = String(currentUser.email).trim().toLowerCase();
    }

    const drawerSignOutId = "ib-isolated-user-signout-btn";
    const existingSignOut = document.getElementById(drawerSignOutId);

    // Show Sign Out ONLY after login (when activeEmail exists)
    if (!activeEmail || !activeEmail.includes("@")) {
      if (existingSignOut) existingSignOut.remove();
      return;
    }

    try {
      localStorage.setItem("ibs_user_profile", JSON.stringify({ email: activeEmail }));
      localStorage.setItem("ib_pure_user_session_v1", JSON.stringify({ email: activeEmail }));
    } catch (_) {}

    const saveBtn = Array.from(document.querySelectorAll("button")).find((b) =>
      /^save profile$/i.test((b.innerText || b.textContent || "").trim())
    );
    if (saveBtn && !existingSignOut) {
      const outBtn = document.createElement("button");
      outBtn.type = "button";
      outBtn.id = drawerSignOutId;
      outBtn.textContent = "Sign Out";
      outBtn.style.cssText =
        "margin-top:10px;width:100%;padding:10px 14px;border-radius:12px;font-size:13px;font-weight:700;color:#fca5a5;background:rgba(127,29,29,0.65);border:1px solid rgba(248,113,113,0.55);cursor:pointer;";
      outBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        try {
          if (window.google?.accounts?.id) {
            window.google.accounts.id.disableAutoSelect?.();
            window.google.accounts.id.revoke?.(activeEmail, () => {});
          }
        } catch (_) {}
        ["ibs_user_profile", "ib_pure_user_session_v1", "ib_active_user_v1", "ib_google_user", "ib_user_profile", "google_user", "ib_auth_user"].forEach((k) => {
          try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (_) {}
        });
        saveActiveUser(null);
        if (typeof setCurrentUser === "function") setCurrentUser(null);
        try {
                        setProfileOpen(false);
                        if (typeof setShowLoginModal === "function") if (typeof setShowLoginModal === "function") setShowLoginModal(false);
                        window.dispatchEvent(new CustomEvent("ib_user_session_changed", { detail: { email: "" } }));
                      } catch (_) {}
      };
      saveBtn.insertAdjacentElement("afterend", outBtn);
    }
  } catch (_) {}
}
// [IB_ISOLATED_USER_ONLY_END]

export default function App() {
  
  const isAdmin = React.useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get("admin") === "true";
    } catch (_) {
      return false;
    }
  }, []);

  const [ibRealPaymentEnabled, setIbRealPaymentEnabled] = React.useState(() => {
    try { return localStorage.getItem("ib_real_payment_enabled") === "true"; } catch (_) { return false; }
  });
  const [ibPaymentNotice, setIbPaymentNotice] = React.useState("");
  const [ibCheckoutSession, setIbCheckoutSession] = React.useState(null);
  const [pendingCheckoutCtx, setPendingCheckoutCtx] = React.useState(null);
  const [ibTicketPass, setIbTicketPass] = React.useState(null);
  const getActiveUserEmailForTickets = () => {
    try {
      if (sessionStorage.getItem("ib_user_signed_out_v1") === "1") return "";
      const sEm = String(sessionStorage.getItem("ib_active_user_email") || "").trim().toLowerCase();
      if (sEm.includes("@")) return sEm;
      const lEm = String(localStorage.getItem("ib_active_user_email") || "").trim().toLowerCase();
      if (lEm.includes("@")) return lEm;
      const p = JSON.parse(localStorage.getItem("ibs_user_profile") || "null");
      if (p && p.email && String(p.email).includes("@")) return String(p.email).trim().toLowerCase();
    } catch (_) {}
    return "";
  };
  const [breakerWaitSeconds, setBreakerWaitSeconds] = React.useState(0);
  const [allBookings, setAllBookings] = React.useState(() => loadAllBookings());
  const [lockedSeatsMap, setLockedSeatsMap] = React.useState(() => loadLockedSeats());
  const [currentUser, setCurrentUser] = React.useState(() => loadActiveUser());
  React.useEffect(() => {
    if (isAdmin || window.__IB_SYNC_CURRENT_USER_STATE__) return;
    window.__IB_SYNC_CURRENT_USER_STATE__ = true;
    const refreshUser = () => {
      try {
        if (new URLSearchParams(window.location.search).get("admin") === "true") return;
        const nextUser = loadActiveUser();
        setCurrentUser((prev) => {
          const pKey = JSON.stringify(prev || null);
          const nKey = JSON.stringify(nextUser || null);
          return pKey === nKey ? prev : nextUser;
        });
      } catch (_) {}
    };
    window.addEventListener("storage", refreshUser);
    const id = setInterval(refreshUser, 400);
    return () => {
      window.removeEventListener("storage", refreshUser);
      clearInterval(id);
      window.__IB_SYNC_CURRENT_USER_STATE__ = false;
    };
  }, [isAdmin]);
  const [showLoginModal, setShowLoginModal] = React.useState(false);

  const toggleIbRealPayment = () => {
    setIbRealPaymentEnabled((prev) => {
      const next = !prev;
      try { localStorage.setItem("ib_real_payment_enabled", String(next)); } catch (_) {}
      return next;
    });
  };

  React.useEffect(() => {
    applyLockedSeatVisuals(lockedSeatsMap);
    syncZeroPayLabelOnDom(ibRealPaymentEnabled);
    injectRecentFeedIntoExistingGrid(
      isAdmin
        ? allBookings
        : allBookings.filter((b) => {
            const em = String(getActiveUserEmailForTickets() || "").trim().toLowerCase();
            const bEmail = String(b?.userEmail || b?.email || "").trim().toLowerCase();
            if (!em || !bEmail || b?.isAdminPass) return false;
            return bEmail === em;
          })
    );
      syncNativeProfileAndDrawerState(isAdmin, currentUser);
            runIsolatedUserPageSync(isAdmin, currentUser, setCurrentUser);
    removeSreHealthBadgeEverywhere();
    mountPaymentToggleInsideAdminSreBar(isAdmin);
      sanitizeUserPaymentDisabledNotice(isAdmin);
      suppressDisabledPopupWhenRealPayOn(Boolean(window.__IB_REAL_PAYMENT_ENABLED__));
      sanitizeUserPaymentDisabledNotice(isAdmin);
      const ownBookings = isAdmin
        ? allBookings
        : allBookings.filter((b) => {
            const em = String(getActiveUserEmailForTickets() || "").trim().toLowerCase();
            const bEmail = String(b?.userEmail || b?.email || "").trim().toLowerCase();
            if (!em || !bEmail || b?.isAdminPass) return false;
            return bEmail === em;
          });
      if (ownBookings.length > 0) renderTopTicketBannerAboveMovies(ownBookings[0], setIbTicketPass);
    const id = setInterval(() => {
      applyLockedSeatVisuals(lockedSeatsMap);
      syncZeroPayLabelOnDom(ibRealPaymentEnabled);
      injectRecentFeedIntoExistingGrid(
      isAdmin
        ? allBookings
        : allBookings.filter((b) => {
            const em = String(getActiveUserEmailForTickets() || "").trim().toLowerCase();
            const bEmail = String(b?.userEmail || b?.email || "").trim().toLowerCase();
            if (!em || !bEmail || b?.isAdminPass) return false;
            return bEmail === em;
          })
    );
    }, 800);
    return () => clearInterval(id);
  }, [lockedSeatsMap, ibRealPaymentEnabled, allBookings]);

  React.useEffect(() => {
    if (breakerWaitSeconds <= 0) return;
    const timer = setInterval(() => {
      setBreakerWaitSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          triggerRemoteGatewayHeal();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [breakerWaitSeconds]);

  const proceedCheckoutAfterAuth = (ctx) => {
    const merged = {
      ...ctx,
      amount: !ibRealPaymentEnabled ? "₹0" : (ctx.amount || "₹240")
    };
    if (!ibRealPaymentEnabled && (isAdmin || hasActiveNormalUserLogin()) && window.__IB_RUN_ZERO_PAY__) {
      window.__IB_RUN_ZERO_PAY__(merged);
      return;
    }
    setIbCheckoutSession(merged);
  };

  React.useEffect(() => {
    window.__IB_REAL_PAYMENT_ENABLED__ = ibRealPaymentEnabled;
    window.__IB_OPEN_LOGIN__ = () => { if (typeof setShowLoginModal === "function") setShowLoginModal(true); }
    const onOpenLoginEvt = () => { if (typeof setShowLoginModal === "function") setShowLoginModal(true); }
    window.addEventListener("ib_open_login_modal", onOpenLoginEvt);
    window.__IB_EXTRACT_SHOW__ = extractSelectedShowContext;
    window.__IB_OPEN_CHECKOUT__ = async (meta) => {
      const isOpen = Boolean(window.__BMS_CB_OPEN__ === true || (await checkRemotePaymentBreakerOpen()));
      if (isOpen) {
        setBreakerWaitSeconds(5);
        return;
      }
      const liveCtx = extractSelectedShowContext(null);
      const merged = {
        ...liveCtx,
        ...(meta || {}),
        title: (meta && meta.title && !/instantbook-show|closed|open/i.test(meta.title)) ? meta.title : liveCtx.title,
        seats: (meta && meta.seats) || liveCtx.seats,
        poster: (meta && meta.poster) || liveCtx.poster,
        amount: !ibRealPaymentEnabled ? "₹0" : ((meta && meta.amount) || liveCtx.amount || "₹240")
      };

      if (!isAdmin && (!currentUser || !currentUser.email || !currentUser.email.includes("@"))) {
        setPendingCheckoutCtx(merged);
        if (typeof setShowLoginModal === "function") setShowLoginModal(true);
        return;
      }

      if (!ibRealPaymentEnabled && (isAdmin || hasActiveNormalUserLogin()) && window.__IB_RUN_ZERO_PAY__) {
        window.__IB_RUN_ZERO_PAY__(merged);
        return;
      }
      setIbCheckoutSession(merged);
    };
    window.__IB_SHOW_PAYMENT_LOCKED__ = () => {
      setBreakerWaitSeconds(5);
    };
  }, [ibRealPaymentEnabled, isAdmin, currentUser]);

  React.useEffect(() => {
    
  const hasActiveNormalUserLogin = () => {
    try {
      if (new URLSearchParams(window.location.search).get("admin") === "true") return true;
      if (sessionStorage.getItem("ib_user_signed_out_v1") === "1") return false;
      const p = JSON.parse(localStorage.getItem("ibs_user_profile") || "null");
      const s = JSON.parse(localStorage.getItem("ib_pure_user_session_v1") || "null");
      const em = String((currentUser && currentUser.email) || (p && p.email) || (s && s.email) || "").trim().toLowerCase();
      return Boolean(em && em.includes("@"));
    } catch (_) {
      return false;
    }
  };

    const onDocClickCapture = async (e) => {

      const guestPill = e.target && e.target.closest ? e.target.closest("[data-ib-guest-pill='true']") : null;
      if (guestPill && !isAdmin && !currentUser) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
        if (typeof setShowLoginModal === "function") setShowLoginModal(true);
        return;
      }

      const btn = e.target && e.target.closest ? e.target.closest("button,[role='button'],a") : null;
      if (!btn) return;

      const label = (btn.innerText || btn.textContent || "").trim().toLowerCase();
      if (
        label.includes("turn payment") ||
        label.includes("sign in") ||
        label.includes("sign out") ||
        label.includes("continue with") ||
        label === "ok" ||
        label === "cancel" ||
        label === "done" ||
        label.includes("back to pay") ||
        label.includes("download e-ticket")
      ) {
        return;
      }

      const isPayAction =
        label.includes("pay now") ||
        label.includes("pay & book") ||
        label.includes("pay and book") ||
        label.includes("& book") ||
        label.includes("and book") ||
        label.includes("proceed to pay") ||
        label.includes("confirm payment") ||
        label.includes("complete payment") ||
        /^pay\s*(?:\u20b9|\$)?/.test(label);

      if (!isPayAction) return;

      const isOpen = Boolean(window.__BMS_CB_OPEN__ === true || (await checkRemotePaymentBreakerOpen()));
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        if (typeof e.stopImmediatePropagation === "function") {
          e.stopImmediatePropagation();
        }
        setBreakerWaitSeconds(5);
        return;
      }

      // When Real Pay is OFF (Demo Mode), let the native seat booking & Sold lock flow run untouched
      if (!window.__IB_REAL_PAYMENT_ENABLED__) {
        return;
      }

      // When Real Pay is ON, intercept only the final Pay action to open real payment checkout
      const ctx = extractSelectedShowContext(btn);
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === "function") {
        e.stopImmediatePropagation();
      }

      if (!isAdmin && !hasActiveNormalUserLogin()) {
        setPendingCheckoutCtx(ctx);
        if (typeof setShowLoginModal === "function") setShowLoginModal(true);
        return;
      }

      const checkStrictUpi = (val) => {
  const s = String(val || "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,64}@[a-z0-9]{2,24}$/.test(s)) return false;
  const handle = s.split("@")[1] || "";
  if (["gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "gmail", "yahoo", "outlook", "hotmail", "icloud"].includes(handle)) return false;
  return /^(okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi|apl|rapl|axisbank|hdfcbank|icici|sbi|kotak|indus|federal|idbi|pnb|bob|boi|canara|unionbank|maharashtra|barodampay|jupiteraxis|sliceaxis|naviaxis|fifederal|freecharge|mobikwik|airtel|jio|amazonpay|postbank|timecosmos|yesbank|citi|hsbc|scb|dbs|rbl|aubank|equitas|ujjivan|bandhan|csb|dcb|kvb|tmb|cub|karur|southindian|nsdl|fis|fino|payu|razorpay|cashfree|phonepe|gpay|bharatpe)$/.test(handle);
};
      const upiInput = document.querySelector('input[placeholder*="okaxis"]');
      const cardInput = document.querySelector('input[placeholder*="4532"]');
      const isCardSelected = Boolean(cardInput && cardInput.offsetParent !== null);
      if (!isCardSelected && upiInput) {
        const currentUpi = String(upiInput.value || "").trim();
        if (!checkStrictUpi(currentUpi)) {
          upiInput.setCustomValidity("Enter a valid UPI ID (e.g. name@okaxis, name@ybl), not an email address.");
          upiInput.reportValidity();
          return;
        }
        upiInput.setCustomValidity("");
      }

      window.__IB_OPEN_CHECKOUT__ && window.__IB_OPEN_CHECKOUT__(ctx);
    };

    document.addEventListener("click", onDocClickCapture, true);
    return () => document.removeEventListener("click", onDocClickCapture, true);
  }, [allBookings, lockedSeatsMap, isAdmin, currentUser]);

  return (
    <>
      <BaseApp />

      {breakerWaitSeconds > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Please wait to book seats"
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm px-4"
        >
          <div className="w-full max-w-sm rounded-2xl bg-zinc-950 border border-rose-500/40 p-6 text-center shadow-2xl space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/15 border border-rose-500/40 text-rose-400 text-lg font-black">
              {breakerWaitSeconds}s
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white">
                Please wait for 5 sec to book your seats
              </h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                High traffic / gateway recovery is in progress. Please wait {breakerWaitSeconds}s before booking so requests don&apos;t overload the network.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBreakerWaitSeconds(0)}
              className="w-full py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-semibold text-zinc-300 transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
      <AdminPaymentGate
        enabled={ibRealPaymentEnabled}
        onToggle={toggleIbRealPayment}
        notice={ibPaymentNotice}
        onCloseNotice={() => setIbPaymentNotice("")}
        checkoutSession={ibCheckoutSession}
        onCloseCheckout={() => setIbCheckoutSession(null)}
        onPaymentSuccess={(pass) => {
          const realPayActive = Boolean(typeof window !== "undefined" && window.__IB_REAL_PAYMENT_ENABLED__);
          if (realPayActive && !pass?.isAdminPass && !pass?.paymentVerified) {
            return;
          }
          const updatedBookings = saveBookingRecord(pass);
          const updatedLocks = lockBookedSeatsInStore(pass.title, pass.seats, {
            verified: Boolean(pass?.paymentVerified),
            isAdminPass: Boolean(pass?.isAdminPass),
          });
          setAllBookings(updatedBookings);
          setLockedSeatsMap(updatedLocks);
          injectRecentFeedIntoExistingGrid(updatedBookings);
          renderTopTicketBannerAboveMovies(pass, setIbTicketPass);
          setIbCheckoutSession(null);
          setIbTicketPass(pass);
        }}
        ticketPass={ibTicketPass}
        onCloseTicket={() => setIbTicketPass(null)}
        breakerWaitSeconds={breakerWaitSeconds}
        onBreakerRecovered={() => setBreakerWaitSeconds(0)}
        currentUser={currentUser}
        onLoginUser={(u) => {
          const em = String(u?.email || "").trim().toLowerCase();
          try {
            window.__IB_SIGNED_OUT__ = "";
            sessionStorage.removeItem("ib_user_signed_out_v1");
          } catch (_) {}
          if (!isAdmin && em) {
            try {
              localStorage.setItem("ibs_user_profile", JSON.stringify({ email: em }));
              localStorage.setItem("ib_pure_user_session_v1", JSON.stringify({ email: em }));
            } catch (_) {}
          }
          const nextU = !isAdmin && em ? { email: em } : u;
          setCurrentUser(nextU);
          saveActiveUser(nextU);
          try {
            if (!isAdmin && em) {
              const tKey = "ibs_my_tickets_" + em;
              const rawT = localStorage.getItem(tKey) || localStorage.getItem("ibs_my_tickets_" + em.replace(/[^a-z0-9]/g, ""));
              if (rawT) {
                const parsedT = JSON.parse(rawT);
                if (Array.isArray(parsedT)) setMyTicketIds(parsedT);
              }
              setSessionSyncTick((n) => n + 1);
            }
          } catch (_) {}
          if (typeof setShowLoginModal === "function") if (typeof setShowLoginModal === "function") setShowLoginModal(false);
          try {
            if (!isAdmin && em && typeof window.__ibSyncUserSession === "function") {
              window.__ibSyncUserSession(em);
            }
          } catch (_) {}
          if (pendingCheckoutCtx) {
            const nextCtx = pendingCheckoutCtx;
            setPendingCheckoutCtx(null);
            proceedCheckoutAfterAuth(nextCtx);
          }
        }}
        onLogoutUser={() => {
          try {
            sessionStorage.setItem("ib_user_signed_out_v1", "1");
            localStorage.removeItem("ibs_user_profile");
            localStorage.removeItem("ib_pure_user_session_v1");
          } catch (_) {}
          setCurrentUser(null);
          saveActiveUser(null);
          setMyTicketIds([]);
          setProfileOpen(false);
          setSessionSyncTick((n) => n + 1);
        }}
        showLoginModal={showLoginModal}
        onOpenLoginModal={() => setShowLoginModal(true)}
        onCloseLoginModal={() => {
          if (typeof setShowLoginModal === "function") if (typeof setShowLoginModal === "function") setShowLoginModal(false);
          setPendingCheckoutCtx(null);
        }}
      />
    </>
  );
}














































