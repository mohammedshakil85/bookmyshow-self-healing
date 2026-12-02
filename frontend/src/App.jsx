import React, { useEffect, useState, useRef } from "react";
import { Ticket, CreditCard, ShieldAlert, CheckCircle2, Sparkles, RefreshCw, Flame, Users } from "lucide-react";

const GATEWAY_URL = "https://bookmyshow-self-healing.onrender.com";
const ROWS = ["A", "B", "C", "D", "E"];
const COLS = [1, 2, 3, 4, 5, 6, 7, 8];

export default function App() {
  const [movies, setMovies] = useState([]);
  const [selectedMovieId, setSelectedMovieId] = useState(null);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [userName, setUserName] = useState("Mohammed Shakil");
  const [userEmail, setUserEmail] = useState("shakil@bookmyshow.in");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [upiId, setUpiId] = useState("shakil@okaxis");
  const [cardNumber, setCardNumber] = useState("4532 8910 2234 9981");
  const [loading, setLoading] = useState(false);
  const [gatewayAlert, setGatewayAlert] = useState(null);
  const [conflictModal, setConflictModal] = useState(null);
  const [latestTicket, setLatestTicket] = useState(null);
  const [paymentChaos, setPaymentChaos] = useState(false);
  const [circuitState, setCircuitState] = useState("CLOSED");
  const isAdmin = new URLSearchParams(window.location.search).get("admin") === "true";
  const [myTicketIds, setMyTicketIds] = useState(() => JSON.parse(localStorage.getItem("bms_my_tickets") || "[]"));
  const selectedSeatsRef = useRef(selectedSeats);

  useEffect(() => {
    selectedSeatsRef.current = selectedSeats;
  }, [selectedSeats]);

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
      if (res.ok) setBookings(await res.json());
    } catch {}
  }

  async function syncGatewayHealth() {
    try {
      const res = await fetch(`${GATEWAY_URL}/admin/status?service=bms_payment`);
      if (res.ok) {
        const st = await res.json();
        setCircuitState(st.circuit_state);
        if (st.circuit_state === "CLOSED") {
          setPaymentChaos(false);
        }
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
    if (!selectedMovie) return;
    if (conflictModal) return;
    const conflict = selectedSeatsRef.current.filter((s) => selectedMovie.bookedSeats.includes(s));
    if (conflict.length > 0) {
      setSelectedSeats((prev) => prev.filter((s) => !selectedMovie.bookedSeats.includes(s)));
      setGatewayAlert({
        type: "warn",
        title: "Live Seat Sync",
        msg: `Seat ${conflict.join(", ")} was just booked by another user on the network!`,
      });
    }
  }, [movies]);

  function toggleSeat(seat) {
    if (selectedMovie.bookedSeats.includes(seat)) return;
    setSelectedSeats((prev) =>
      prev.includes(seat) ? prev.filter((s) => s !== seat) : [...prev, seat]
    );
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
            msg: "Auto-heals in 20s cooldown or click Heal anytime. Movies & Seat Selection stay 100% online!",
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

    setLoading(true);
    setGatewayAlert(null);
    const totalAmount = selectedSeats.length * selectedMovie.price;

    try {
      const holdRes = await fetch(`${GATEWAY_URL}/bms_booking/api/seats/hold`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ movieId: selectedMovie._id, seats: selectedSeats, userName }),
      });
      const holdData = await holdRes.json();
      if (!holdRes.ok) {
        setConflictModal({
          title: "Seat Unavailable — Payment Blocked",
          seats: [...selectedSeats],
          amount: totalAmount,
          msg: holdData.message || "Another user locked or booked this seat a microsecond earlier. Your payment was NOT processed!",
        });
        await fetchMovies();
        setLoading(false);
        return;
      }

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

      if (!payRes.ok) { await fetch(`${GATEWAY_URL}/bms_booking/api/seats/release`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieId: selectedMovie._id, seats: selectedSeats }) }).catch(() => {}); }
      if (payRes.status === 503) {
        setGatewayAlert({
          type: "circuit",
          title: "Circuit Breaker OPEN (HTTP 503 Fail-Fast)",
          msg: "Payment service crashed! Self-Healing Gateway blocked payment retries and will auto-recover after 20s cooldown.",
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

      const bookRes = await fetch(`${GATEWAY_URL}/bms_booking/api/bookings/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: selectedMovie._id,
          userName,
          userEmail,
          seats: selectedSeats,
          amount: totalAmount,
          paymentId: payData.paymentId,
          paymentMethod,
        }),
      });

      const bookData = await bookRes.json();
      if (!bookRes.ok) {
        setGatewayAlert({ type: "error", title: "Seat Conflict", msg: bookData.message });
        await fetchMovies();
        setLoading(false);
        return;
      }

      setLatestTicket(bookData); selectedSeatsRef.current = [];
      const updatedIds = [bookData._id, ...myTicketIds];
      setMyTicketIds(updatedIds);
      localStorage.setItem("bms_my_tickets", JSON.stringify(updatedIds));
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

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="border-b border-zinc-800 bg-zinc-900/90 sticky top-0 z-20 backdrop-blur">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-rose-600 p-2 rounded-xl">
              <Ticket className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight flex items-center gap-2">
                <span>
                  book<span className="text-rose-500">my</span>show
                </span>
                <span
                  className={`text-xs font-mono px-2 py-0.5 rounded border ${
                    circuitState === "OPEN"
                      ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                      : circuitState === "HALF_OPEN"
                      ? "bg-amber-500/15 text-amber-400 border-amber-500/30"
                      : "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                  }`}
                >
                  GATEWAY: {circuitState}
                </span>
              </h1>
              <p className="text-xs text-zinc-400 flex items-center gap-1.5 mt-0.5">
                <Users className="w-3.5 h-3.5 text-sky-400" /> Multi-User Real-Time Sync • Self-Healing Protected
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin && (<button onClick={togglePaymentChaos}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition ${
                paymentChaos || circuitState === "OPEN"
                  ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                  : "bg-rose-500/20 text-rose-300 border-rose-500/40"
              }`}
            >
              <Flame className="w-4 h-4" />
              {paymentChaos || circuitState === "OPEN" ? "Heal Payment Server (:5002)" : "Simulate Payment Crash (:5002)"}</button>)}
            <button
              onClick={() => {
                fetchMovies();
                fetchBookings();
                syncGatewayHealth();
              }}
              className="p-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
              title="Sync Live Seats"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      
      {conflictModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-zinc-900 border border-rose-500/50 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-400">
              <ShieldAlert className="w-7 h-7 shrink-0" />
              <h3 className="text-lg font-extrabold text-white">{conflictModal.title}</h3>
            </div>
            <p className="text-sm text-zinc-300 leading-relaxed">{conflictModal.msg}</p>
            <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-zinc-400">Blocked Seat(s):</span>
                <span className="text-rose-400 font-bold">{conflictModal.seats.join(", ")}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-400">Checkout Amount Pending:</span>
                <span className="text-amber-400 font-bold">₹{conflictModal.amount} (Not Deducted)</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedSeats((prev) => prev.filter((s) => !conflictModal.seats.includes(s)));
                setConflictModal(null);
              }}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm transition"
            >
              Choose Another Seat
            </button>
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {gatewayAlert && (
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

        {latestTicket && (
          <div className="bg-gradient-to-r from-emerald-950/70 to-zinc-900 border border-emerald-500/40 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
              <div>
                <span className="text-xs font-mono text-emerald-400">BOOKING CONFIRMED • {latestTicket.bookingCode}</span>
                <h3 className="text-lg font-bold text-white">{latestTicket.movieTitle}</h3>
                <p className="text-xs text-zinc-300">
                  {latestTicket.theater} • {latestTicket.showtime}
                </p>
                <p className="text-xs text-zinc-400 mt-1">
                  Seats: <strong className="text-white">{latestTicket.seats.join(", ")}</strong> • Paid ₹{latestTicket.amount} via {latestTicket.paymentMethod} (Txn: {latestTicket.paymentId})
                </p>
              </div>
            </div>
            <button
              onClick={() => setLatestTicket(null)}
              className="px-4 py-2 rounded-xl bg-zinc-800 text-xs font-medium hover:bg-zinc-700"
            >
              Close Pass
            </button>
          </div>
        )}

        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-rose-500" /> Now Showing (Live from Booking Service :5001)
            </h2>
            <span className="text-xs text-zinc-400">Auto-syncing seats every 3s across all users</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {movies.map((movie) => {
              const active = selectedMovie?._id === movie._id;
              return (
                <div
                  key={movie._id}
                  onClick={() => {
                    setSelectedMovieId(movie._id);
                    setSelectedSeats([]);
                  }}
                  className={`cursor-pointer rounded-2xl overflow-hidden border transition bg-zinc-900 ${
                    active ? "border-rose-500 ring-2 ring-rose-500/30" : "border-zinc-800 hover:border-zinc-700"
                  }`}
                >
                  <img src={movie.poster} alt={movie.title} className="h-44 w-full object-cover" />
                  <div className="p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-rose-400 font-semibold">{movie.genre}</span>
                      <span className="text-xs bg-zinc-800 px-2 py-0.5 rounded text-amber-400">★ {movie.rating}</span>
                    </div>
                    <h3 className="font-bold text-base mt-1">{movie.title}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{movie.theater}</p>
                    <div className="mt-3 pt-3 border-t border-zinc-800 flex items-center justify-between text-xs">
                      <span className="text-zinc-300">{movie.showtime}</span>
                      <span className="font-bold text-emerald-400">₹{movie.price}/seat</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {selectedMovie && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 bg-zinc-900/70 border border-zinc-800 rounded-2xl p-6">
            <div className="lg:col-span-2">
              <h3 className="font-bold text-base mb-1">Select Seats — {selectedMovie.title}</h3>
              <p className="text-xs text-zinc-400 mb-6">{selectedMovie.theater} • {selectedMovie.showtime}</p>

              <div className="w-3/4 mx-auto h-2 rounded-full bg-gradient-to-r from-transparent via-sky-400 to-transparent mb-2" />
              <p className="text-center text-[10px] uppercase tracking-widest text-zinc-500 mb-6">All Eyes This Way (IMAX Screen)</p>

              <div className="space-y-2.5 max-w-md mx-auto">
                {ROWS.map((row) => (
                  <div key={row} className="flex items-center justify-center gap-2">
                    <span className="w-5 text-xs text-zinc-500 font-mono">{row}</span>
                    {COLS.map((col) => {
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
                              : "bg-zinc-950 border border-zinc-700 hover:border-rose-400 text-zinc-300"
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
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-zinc-950 border border-zinc-700" /> Available</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-rose-600" /> Selected</span>
                <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-zinc-800" /> Sold</span>
              </div>
            </div>

            <form onSubmit={handleCheckout} className="bg-zinc-950 border border-zinc-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <h4 className="font-bold text-sm flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-rose-500" /> Instant Payment Checkout
                </h4>

                <div>
                  <label className="text-xs text-zinc-400">Full Name</label>
                  <input
                    value={userName}
                    onChange={(e) => setUserName(e.target.value)}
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
                        onClick={() => setPaymentMethod(m)}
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
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="name@okaxis"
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
                      className="w-full mt-1 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-sm"
                      required
                    />
                  </div>
                )}

                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 text-xs space-y-1">
                  <div className="flex justify-between text-zinc-400">
                    <span>Selected Seats ({selectedSeats.length})</span>
                    <span className="text-white font-semibold">{selectedSeats.join(", ") || "None"}</span>
                  </div>
                  <div className="flex justify-between text-sm font-bold pt-1 border-t border-zinc-800">
                    <span>Total Payable</span>
                    <span className="text-emerald-400">₹{selectedSeats.length * selectedMovie.price}</span>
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

        <section className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6">
          <h3 className="font-bold text-sm uppercase tracking-wider text-zinc-300 mb-4">
            {isAdmin ? `Admin Live Feed: All Bookings (${bookings.length})` : `My Confirmed Tickets (${bookings.filter(b => myTicketIds.includes(b._id)).length})`}
          </h3>
          {(() => {
            const visible = isAdmin ? bookings : bookings.filter((b) => myTicketIds.includes(b._id));
            return visible.length === 0 ? (
              <p className="text-xs text-zinc-500">
                {isAdmin ? "No tickets booked across network yet." : "You have not booked any tickets on this device yet."}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {visible.map((b) => (
                  <div key={b._id} className="p-4 rounded-xl bg-zinc-950 border border-zinc-800 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-white">{b.movieTitle} <span className="text-rose-400">({b.seats.join(", ")})</span></p>
                      <p className="text-zinc-400 mt-0.5">{b.userName} • {b.paymentMethod} ({b.paymentId})</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold">₹{b.amount}</span>
                  </div>
                ))}
              </div>
            );
          })()}
        </section>
      </main>
    </div>
  );
}
