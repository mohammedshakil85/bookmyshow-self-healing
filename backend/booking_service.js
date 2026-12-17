import dns from "node:dns";
if (process.platform === "win32") dns.setServers(["8.8.8.8", "1.1.1.1"]);
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();
process.on("uncaughtException", (err) => console.error("[Booking Service] Uncaught Exception:", err));
process.on("unhandledRejection", (err) => console.error("[Booking Service] Unhandled Rejection:", err));

const app = express();
app.use(cors());
app.use(express.json());
app.set("etag", false);

const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/bookmyshow_live";
const LOCK_TTL_MS = Number(process.env.LOCK_TTL_MS || 60000);

mongoose
  .connect(MONGO_URI, { maxPoolSize: 25, serverSelectionTimeoutMS: 5000 })
  .then(async () => {
    console.log("[Booking Service] MongoDB Connected");
    await seedMovies();
  })
  .catch((err) => console.log("[Booking Service] MongoDB Error:", err.message));

const movieSchema = new mongoose.Schema({
  title: String,
  category: { type: String, default: "Movies" },
  genre: String,
  language: String,
  rating: String,
  duration: String,
  price: Number,
  theater: String,
  showtime: String,
  poster: String,
  bookedSeats: { type: [String], default: [] },
  lockedSeatIds: { type: [String], default: [] },
  lockedSeats: {
    type: [{ seat: String, lockedBy: String, expiresAt: Date }],
    default: [],
  },
});

const bookingSchema = new mongoose.Schema(
  {
    bookingCode: String,
    userName: String,
    userEmail: String,
    movieId: mongoose.Schema.Types.ObjectId,
    movieTitle: String,
    theater: String,
    showtime: String,
    seats: [String],
    amount: Number,
    paymentId: String,
    paymentMethod: String,
    status: { type: String, default: "CONFIRMED" },
  },
  { timestamps: true }
);

const idempotencySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    route: { type: String, required: true },
    statusCode: { type: Number, required: true },
    responseBody: { type: mongoose.Schema.Types.Mixed, required: true },
    createdAt: { type: Date, default: Date.now, expires: 86400 },
  }
);

movieSchema.index({ bookedSeats: 1 });
movieSchema.index({ "lockedSeats.seat": 1, "lockedSeats.expiresAt": 1 });
bookingSchema.index({ movieId: 1, createdAt: -1 });

const Movie = mongoose.model("Movie", movieSchema);
const Booking = mongoose.model("Booking", bookingSchema);
const IdempotencyRecord = mongoose.model("IdempotencyRecord", idempotencySchema);

// Paste your INITIAL_MOVIES array here
const INITIAL_MOVIES = [
  // --- REAL 2026 TAMIL, HINDI & HOLLYWOOD MOVIES ---
  { category: "Movies", title: "Parasakthi", genre: "Period • Political Drama", language: "Tamil", rating: "9.3/10", duration: "2h 46m", price: 240, theater: "Sathyam Cinemas: Royapettah, Chennai", showtime: "06:45 PM • Dolby Atmos", poster: "https://mir-s3-cdn-cf.behance.net/project_modules/max_1200_webp/2b0f1d218024629.679a5c1c4868c.jpg", bookedSeats: [] },
  { category: "Movies", title: "Karuppu", genre: "Action • Mass Entertainer", language: "Tamil", rating: "9.2/10", duration: "2h 32m", price: 230, theater: "Vettri Theatres: Chromepet, Chennai", showtime: "07:15 PM • RGB Laser", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRGGNh948b6iGf6_e3t0h8pge2lPW4PU6YaEvaNzWmU9g&s=10", bookedSeats: [] },
  { category: "Movies", title: "Vaa Vaathiyaar", genre: "Action • Comedy Drama", language: "Tamil", rating: "8.9/10", duration: "2h 28m", price: 210, theater: "KG Cinemas: Race Course, Coimbatore", showtime: "06:30 PM • 4K Laser", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQrDd43GNPYRLQQo2utu2WbYXluTmcoWr-7bLWO4NvlXg&s=10", bookedSeats: [] },
  { category: "Movies", title: "Thalaivar Thambi Thalaimaiyil", genre: "Family • Rural Entertainer", language: "Tamil", rating: "9.0/10", duration: "2h 24m", price: 190, theater: "Gopuram Cinemas: Madurai", showtime: "06:15 PM • Dolby Atmos", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQIrpuojx7iiv1RCOV7UnWaTAv3-pQZmWnHD-Wvyvolng&s=10", bookedSeats: [] },
  { category: "Movies", title: "With Love", genre: "Romantic • Youth Drama", language: "Tamil", rating: "9.1/10", duration: "2h 18m", price: 200, theater: "AGS Cinemas: T. Nagar, Chennai", showtime: "04:30 PM • 4K", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSNd7gF0XwdwC27eZfMxb4fBB6vgqvKPcILVvSmjMBS7A&s=10", bookedSeats: [] },
  { category: "Movies", title: "My Lord", genre: "Social • Emotional Drama", language: "Tamil", rating: "9.2/10", duration: "2h 30m", price: 190, theater: "Vettrivel Cinemas: Madurai", showtime: "07:00 PM • Dolby 7.1", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRn5ehnCIIq0xGrOuNwDex97oli3Uu4hSYYVqGYiKiO3g&s=10", bookedSeats: [] },
  { category: "Movies", title: "Lucky the Superstar", genre: "Musical • Comedy Drama", language: "Tamil", rating: "8.8/10", duration: "2h 22m", price: 210, theater: "Brookefields Mall: Coimbatore", showtime: "05:15 PM • Atmos", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSJOrfP-9WA5zh5jlfksX9jD8mwW2U7SlOigs9qLvBoaQ&s=10", bookedSeats: [] },
  { category: "Movies", title: "Avengers: Doomsday", genre: "Sci-Fi • Superhero Action", language: "English / Tamil", rating: "9.5/10", duration: "2h 56m", price: 390, theater: "PVR Luxe: Phoenix Marketcity, Chennai", showtime: "07:30 PM • IMAX 3D", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRa8kk--_y-UNyzEUvm7x98NT3kw_LxY-aYm8q5ctSWCQ&s=10", bookedSeats: [] },
  { category: "Movies", title: "Spider-Man: Brand New Day", genre: "Action • Adventure", language: "English / Tamil", rating: "9.4/10", duration: "2h 34m", price: 380, theater: "IMAX: Nexus Vijaya Mall, Chennai", showtime: "05:00 PM • IMAX 3D", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTGfr8YxGsVEeqvEIFb2a7MY8v5g2V6wwcwmWTPegFjaQ&s=10", bookedSeats: [] },
  { category: "Movies", title: "Ramayana", genre: "Mythology • Epic Adventure", language: "Hindi / Tamil", rating: "9.6/10", duration: "3h 02m", price: 360, theater: "PVR IMAX: Forum Mall, Bengaluru", showtime: "07:00 PM • IMAX", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_fWgjpbqgJxJBsU_kXvXr1E75oC_J7-A14pO2A1gkHw&s=10", bookedSeats: [] },
  { category: "Movies", title: "Dhurandhar: The Revenge", genre: "Spy • Action Thriller", language: "Hindi", rating: "9.2/10", duration: "2h 48m", price: 340, theater: "PVR ICON: Orion Mall, Bengaluru", showtime: "08:00 PM • 4DX", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRfTkZtRq2vyl2N1OJpnVaVHBZHGEj7DlqexoE6BYy0Dg&s=10", bookedSeats: [] },
  { category: "Movies", title: "Border 2", genre: "War • Patriotic Action", language: "Hindi", rating: "9.1/10", duration: "2h 52m", price: 310, theater: "PVR: VR Chennai, Anna Nagar", showtime: "07:45 PM • P[XL]", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSJ-0phNFdMGWfwIurlxw-IwG5oYymA9iIi1KnSV37cYQ&s=10", bookedSeats: [] },
  { category: "Movies", title: "Drishyam: The Conclusion", genre: "Crime • Mystery Thriller", language: "Hindi / Malayalam", rating: "9.3/10", duration: "2h 36m", price: 290, theater: "Cinepolis: Nexus Shantiniketan, Bengaluru", showtime: "08:30 PM • Atmos", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQdwMs5XCPd3hTZKPNALm6q-8jUhpV3yk6eKXW-45w19Q&s=10", bookedSeats: [] },
  { category: "Movies", title: "Mardaani 3", genre: "Crime • Investigative Thriller", language: "Hindi", rating: "8.9/10", duration: "2h 22m", price: 270, theater: "INOX: Marina Mall, OMR, Chennai", showtime: "06:30 PM • Laser", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQgi67XrPFpeX0bN5xYcWfo2sdvgnGxU24LUEROTfcc_w&s=10", bookedSeats: [] },
  { category: "Movies", title: "O'Romeo", genre: "Gangster • Romantic Thriller", language: "Hindi", rating: "8.8/10", duration: "2h 35m", price: 280, theater: "Escape Cinemas: Express Avenue, Chennai", showtime: "09:15 PM • Atmos", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRELaWpXHXGuntQlVM0iiStctSAVmxP2fN2wQkz2urDug&s=10", bookedSeats: [] },
  { category: "Movies", title: "Gandhi Talks", genre: "Silent • Dark Satire", language: "Tamil / Hindi", rating: "9.0/10", duration: "2h 15m", price: 220, theater: "Kamala Cinemas: Vadapalani, Chennai", showtime: "06:00 PM • 4K", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRAhL_NUEs7Ubr7vmw6YooOZ1IM5bOzYNP4X82TGrMu-Q&s=10", bookedSeats: [] },

  // --- ICONIC RE-RELEASED MOVIES IN THEATRES ---
  { category: "Re-Releases", title: "Ghilli (4K Dolby Re-Release)", genre: "Action • Sports Kabaddi", language: "Tamil", rating: "9.8/10", duration: "2h 40m", price: 200, theater: "Rohini Silver Screens: Koyambedu, Chennai", showtime: "06:30 PM • FDFS Celebration", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT7QFnEpV7C8o7lWhE3QrgoBTqLU4Cyt7ksM5zMenl45g&s=10", bookedSeats: [] },
  { category: "Re-Releases", title: "Interstellar (IMAX 70mm Re-Release)", genre: "Sci-Fi • Space Odyssey", language: "English", rating: "9.7/10", duration: "2h 49m", price: 420, theater: "PVR IMAX: Phoenix Marketcity, Chennai", showtime: "08:15 PM • IMAX", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSWN8D6OqO4tHkGh6Ue2T-tHBSwJ-_b46pApOcNL7zI2A&s=10", bookedSeats: [] },
  { category: "Re-Releases", title: "Mankatha (4K Re-Release)", genre: "Action • Heist Thriller", language: "Tamil", rating: "9.6/10", duration: "2h 35m", price: 210, theater: "Kasi Talkies: Ashok Nagar, Chennai", showtime: "09:30 PM • 4K Atmos", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQFH4rn4FnO_0SkhNBqkXWCyXUCzomOGE_O2z8kqmqggA&s=10", bookedSeats: [] },
  { category: "Re-Releases", title: "Vinnaithaandi Varuvaayaa (Re-Release)", genre: "Classic Romance • Musical", language: "Tamil", rating: "9.5/10", duration: "2h 37m", price: 190, theater: "Sathyam Cinemas: Royapettah, Chennai", showtime: "07:00 PM • Dolby", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_PaZcLyr1W5-EVxjKwVo6oCxC6eTOG9wtPnY6rLL8dQ&s=10", bookedSeats: [] },
  { category: "Re-Releases", title: "Vaaranam Aayiram (4K Re-Release)", genre: "Musical • Coming-of-Age", language: "Tamil", rating: "9.6/10", duration: "2h 49m", price: 200, theater: "Broadway Cinemas: Coimbatore", showtime: "06:45 PM • Atmos", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTsbxYrsNrPn2rJgab5B3rYsKcoBu4gZwbq55-HMl4NlQ&s=10", bookedSeats: [] },
  { category: "Re-Releases", title: "3 (Moonu) (Re-Release)", genre: "Romantic • Psychological Drama", language: "Tamil", rating: "9.4/10", duration: "2h 25m", price: 180, theater: "Gopuram Cinemas: Madurai", showtime: "07:15 PM • 4K", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRsL44jXFj8fAG4uQZJR57Cmy5zShaH67qCahRm3UTD_Q&s=10", bookedSeats: [] },
  { category: "Re-Releases", title: "Baashha (Digitally Remastered)", genre: "Cult Gangster • Action", language: "Tamil", rating: "9.7/10", duration: "2h 25m", price: 190, theater: "Albert Theatres: Egmore, Chennai", showtime: "06:00 PM • Dolby", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQox-PrZRNiqo74BLCfU9CKZ0UBbIReTuB-OsyON6Nc8Q&s=10", bookedSeats: [] },
  { category: "Re-Releases", title: "Sachien (Re-Release)", genre: "College • Feel-Good Romance", language: "Tamil", rating: "9.3/10", duration: "2h 32m", price: 180, theater: "INOX: Prozone Mall, Coimbatore", showtime: "05:30 PM • Laser", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSOaQ15_SJZ59pVlZ9alyHEzVtguwYJxhgFzvSU3Eytrw&s=10", bookedSeats: [] },

  // --- LIVE SPORTS ---
  { category: "Sports", title: "IPL T20: CSK vs MI — Chepauk Clash", genre: "T20 Cricket • Live Stadium", language: "Tamil / English", rating: "9.9/10", duration: "4h 00m", price: 1500, theater: "M. A. Chidambaram Stadium, Chennai", showtime: "07:30 PM • Floodlights", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRxGKzL8ZfrzYBK6ksQW2B-VdpoQeCtchYr5VLd6jJHiQ&s=10", bookedSeats: [] },
  { category: "Sports", title: "IPL T20: RCB vs CSK — Southern Derby", genre: "T20 Cricket • Live Stadium", language: "English / Tamil", rating: "9.8/10", duration: "4h 00m", price: 1800, theater: "M. Chinnaswamy Stadium, Bengaluru", showtime: "07:30 PM • Night Match", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR_8DkDv5ginveYLcrwK2j4gVnSiHAIXGyvk8MC4hn_tQ&s=10", bookedSeats: [] },
  { category: "Sports", title: "ISL Football: Chennaiyin FC vs Bengaluru FC", genre: "Indian Super League • Football", language: "English / Tamil", rating: "9.1/10", duration: "2h 15m", price: 499, theater: "Jawaharlal Nehru Stadium, Chennai", showtime: "07:30 PM • Kickoff", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRFUQxhRct3Hua_XI-4I-FuJBVso_DdldNEFuV_mWMaAw&s=10", bookedSeats: [] },
  { category: "Sports", title: "Pro Kabaddi League: Tamil Thalaivas Live", genre: "Pro Kabaddi • Indoor Arena", language: "Tamil", rating: "9.2/10", duration: "2h 30m", price: 600, theater: "SDAT Indoor Stadium, Chennai", showtime: "08:00 PM • Mat 1", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcT1i36lMvOyvuvLEdbmbEOS547rjUxKUlyYhQxoXw7jWA&s=10", bookedSeats: [] },

  // --- LIVE EVENTS & CONCERTS ---
  { category: "Events", title: "Anirudh Ravichander: Hukum World Tour", genre: "Live Music Concert • Arena", language: "Tamil", rating: "9.8/10", duration: "3h 30m", price: 1499, theater: "YMCA Grounds: Nandanam, Chennai", showtime: "06:30 PM • Live Arena", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSBpFEOtkrGT85jl0M0FoKTJu6Dxe_HCqcwfbWKqtBmUw&s=10", bookedSeats: [] },
  { category: "Events", title: "A.R. Rahman: Wonderment Live in Concert", genre: "Symphony • Live Musical", language: "Tamil / Hindi", rating: "9.9/10", duration: "3h 15m", price: 1999, theater: "CODISSIA Trade Fair Complex, Coimbatore", showtime: "07:00 PM • Dolby Live", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSGC7Piy-i9lGhA5KN0m7LY3m5l6aGWcaI7ILUC-q0Mbw&s=10", bookedSeats: [] },
  { category: "Events", title: "Alexander Babu: Alex in Wonderland Standup", genre: "Standup Comedy • Musical", language: "Tamil / English", rating: "9.4/10", duration: "2h 00m", price: 799, theater: "Music Academy: Alwarpet, Chennai", showtime: "07:30 PM • Auditorium", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRmfJMHRpc-HoKl7vCA511oTFJ7ESKF8K3g_uOXy_YG5g&s=10", bookedSeats: [] },

  // --- STREAM & PREMIERES (EXCLUSIVE SCREENINGS) ---
  { category: "Stream", title: "Kennedy (Festival Director's Cut Premiere)", genre: "Neo-Noir • Crime Premiere", language: "Hindi", rating: "9.0/10", duration: "2h 28m", price: 299, theater: "PVR Director's Cut: Bengaluru", showtime: "08:00 PM • Exclusive Screening", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR8mrJh8x_v6zKXIJqnSzpsgdZUGl8dnK4BDds11XRYZg&s=10", bookedSeats: [] },
  { category: "Premieres", title: "Pizza Boys (Special Preview Premiere)", genre: "Comedy • Thriller Premiere", language: "Tamil", rating: "8.9/10", duration: "2h 16m", price: 250, theater: "Sathyam Cinemas: Royapettah, Chennai", showtime: "09:00 PM • Red Carpet Show", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTtr_LiAK_EgxA3x5wwWOWZDftiJNqgQEVrP_4kKO-ijw&s=10", bookedSeats: [] },
  { category: "Premieres", title: "Slumdog: 33 Temple Road (Gala Premiere)", genre: "Drama • Festival Premiere", language: "Tamil / English", rating: "9.1/10", duration: "2h 24m", price: 320, theater: "SPI Palazzo: Forum Vijaya, Chennai", showtime: "07:45 PM • Gala Premiere", poster: "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSRMweCfoZ_gZJRC8IFeCoaozx3OQMDi4kmYNcP4BXmXw&s=10", bookedSeats: [] }
];

function normalizeSeats(seats) {
  if (!Array.isArray(seats)) return [];
  return [...new Set(seats.map((s) => String(s).trim().toUpperCase()).filter(Boolean))];
}

function getIdempotencyKey(req) {
  const headerKey = req.get("Idempotency-Key") || req.get("x-idempotency-key");
  const bodyKey = req.body?.idempotencyKey;
  const raw = String(headerKey || bodyKey || "").trim();
  return raw ? raw.slice(0, 128) : "";
}

async function getSavedIdempotentResponse(key, route) {
  if (!key) return null;
  return IdempotencyRecord.findOne({ key: `${route}:${key}` }).lean();
}

async function saveIdempotentResponse(key, route, statusCode, responseBody) {
  if (!key) return;
  try {
    await IdempotencyRecord.updateOne(
      { key: `${route}:${key}` },
      {
        $setOnInsert: {
          key: `${route}:${key}`,
          route,
          statusCode,
          responseBody,
        },
      },
      { upsert: true }
    );
  } catch (_) {}
}

async function purgeExpiredLocks(movieId, now = new Date()) {
  await Movie.updateOne(
    { _id: movieId, "lockedSeats.expiresAt": { $lte: now } },
    { $pull: { lockedSeats: { expiresAt: { $lte: now } } } }
  );
}

async function seedMovies() {
  if (!INITIAL_MOVIES.length) return;
  const count = await Movie.countDocuments();
  if (count >= 34) return;
  await Movie.deleteMany({});
  await Movie.insertMany(INITIAL_MOVIES);
  console.log("[Booking Service] Seeded live shows");
}

app.get("/api/health", (req, res) => {
  res.json({ service: "bms_booking", status: "UP" });
});

app.get("/api/movies", async (req, res) => {
  try {
    const now = new Date();
    const movies = await Movie.find().lean();
    const sanitized = movies.map((m) => ({
      ...m,
      lockedSeats: (m.lockedSeats || []).filter((l) => new Date(l.expiresAt) > now),
      lockedSeatIds: (m.lockedSeats || [])
        .filter((l) => new Date(l.expiresAt) > now)
        .map((l) => l.seat),
    }));
    res.json(sanitized);
  } catch {
    res.status(500).json({ message: "Failed to fetch movies" });
  }
});

app.post("/api/movies/reseed", async (req, res) => {
  try {
    await Movie.deleteMany({});
    if (INITIAL_MOVIES.length) {
      await Movie.insertMany(INITIAL_MOVIES);
    }
    const all = await Movie.find();
    res.json({ reseeded: true, count: all.length });
  } catch {
    res.status(500).json({ message: "Failed to reseed movies" });
  }
});

app.post("/api/seats/reset", async (req, res) => {
  try {
    await Movie.updateMany({}, { $set: { bookedSeats: [], lockedSeatIds: [], lockedSeats: [] } });
    await Booking.deleteMany({});
    await IdempotencyRecord.deleteMany({});
    res.json({ reset: true, message: "All theatre seats, locks, and booking records cleared across all shows!" });
  } catch {
    res.status(500).json({ message: "Failed to reset seats and bookings" });
  }
});

app.post("/api/seats/hold", async (req, res) => {
  try {
    const seats = normalizeSeats(req.body?.seats);
    const { movieId, userName } = req.body || {};
    const locker = String(userName || "Guest").trim() || "Guest";
    const idemKey = getIdempotencyKey(req);

    if (!movieId || !seats.length) {
      return res.status(400).json({ message: "movieId and valid seats are required" });
    }

    const cached = await getSavedIdempotentResponse(idemKey, "seats_hold");
    if (cached) {
      return res.status(cached.statusCode).json(cached.responseBody);
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + LOCK_TTL_MS);
    const lockEntries = seats.map((seat) => ({ seat, lockedBy: locker, expiresAt }));

    await Movie.updateOne(
      { _id: movieId },
      { $pull: { lockedSeats: { seat: { $in: seats }, expiresAt: { $lte: now } } } }
    );

    const movie = await Movie.findOneAndUpdate(
      {
        _id: movieId,
        bookedSeats: { $nin: seats },
        lockedSeats: {
          $not: {
            $elemMatch: {
              seat: { $in: seats },
              expiresAt: { $gt: now },
            },
          },
        },
      },
      {
        $push: { lockedSeats: { $each: lockEntries } },
      },
      { new: true }
    );

    if (!movie) {
      const exists = await Movie.exists({ _id: movieId });
      if (!exists) {
        return res.status(404).json({ message: "Movie not found" });
      }
      const conflictBody = {
        held: false,
        code: "SEAT_CONFLICT",
        message: `Seat ${seats.join(", ")} is already locked or booked by another user! Payment was NOT initiated.`,
      };
      await saveIdempotentResponse(idemKey, "seats_hold", 409, conflictBody);
      return res.status(409).json(conflictBody);
    }

    const okBody = { held: true, lockedBy: locker, seats, expiresAt };
    await saveIdempotentResponse(idemKey, "seats_hold", 200, okBody);
    return res.json(okBody);
  } catch (err) {
    console.error("[Booking Service] Seat lock error:", err?.message || err);
    return res.status(500).json({ message: "Seat lock check failed" });
  }
});

app.post("/api/seats/release", async (req, res) => {
  try {
    const seats = normalizeSeats(req.body?.seats);
    const { movieId, userName } = req.body || {};
    if (!movieId || !seats.length) {
      return res.status(400).json({ message: "movieId and valid seats are required" });
    }

    const pullFilter = userName
      ? { seat: { $in: seats }, lockedBy: String(userName).trim() }
      : { seat: { $in: seats } };

    const updated = await Movie.findOneAndUpdate(
      { _id: movieId },
      { $pull: { lockedSeats: pullFilter } },
      { new: true }
    );

    const now = new Date();
    const activeLocks = (updated?.lockedSeats || [])
      .filter((l) => new Date(l.expiresAt) > now)
      .map((l) => l.seat);
    await Movie.updateOne({ _id: movieId }, { $set: { lockedSeatIds: activeLocks } });

    return res.json({ released: true, seats });
  } catch {
    return res.status(500).json({ message: "Failed to release lock" });
  }
});

app.post("/api/bookings/confirm", async (req, res) => {
  try {
    const seats = normalizeSeats(req.body?.seats);
    const { movieId, userName, userEmail, amount, paymentId, paymentMethod, requireVerifiedPayment } = req.body || {};
    const locker = String(userName || "Guest User").trim() || "Guest User";
    const idemKey = getIdempotencyKey(req);

    if (!movieId || !seats.length || !paymentId) {
      return res.status(400).json({ message: "Missing booking or payment details" });
    }

    const cached = await getSavedIdempotentResponse(idemKey, "bookings_confirm");
    if (cached) {
      return res.status(cached.statusCode).json(cached.responseBody);
    }

    const mustVerifyPayment = Boolean(requireVerifiedPayment) || String(paymentId).startsWith("pay_");
    if (mustVerifyPayment) {
      try {
        const payBase = process.env.PAYMENT_SERVICE_URL || "http://127.0.0.1:5002";
        const checkRes = await fetch(
          `${payBase}/api/payments/verified/${encodeURIComponent(String(paymentId).trim())}`
        );
        const checkData = await checkRes.json().catch(() => ({}));
        if (!checkRes.ok || !checkData?.verified) {
          return res.status(402).json({
            message: "Real payment not verified by gateway/webhook. Seats were NOT locked and ticket was NOT issued.",
          });
        }
      } catch (_) {
        return res.status(503).json({
          message: "Unable to verify real payment with payment service. Seats were NOT locked.",
        });
      }
    }

    const now = new Date();
    await purgeExpiredLocks(movieId, now);

    const movie = await Movie.findOneAndUpdate(
      {
        _id: movieId,
        bookedSeats: { $nin: seats },
        lockedSeats: {
          $not: {
            $elemMatch: {
              seat: { $in: seats },
              expiresAt: { $gt: now },
              lockedBy: { $ne: locker },
            },
          },
        },
      },
      {
        $addToSet: { bookedSeats: { $each: seats } },
        $pull: { lockedSeats: { seat: { $in: seats } } },
      },
      { new: true }
    );

    if (!movie) {
      const conflictBody = {
        code: "SEAT_ALREADY_BOOKED_OR_LOCKED",
        message: "Seat already booked or locked by another user! Please choose another seat.",
      };
      await saveIdempotentResponse(idemKey, "bookings_confirm", 409, conflictBody);
      return res.status(409).json(conflictBody);
    }

    const activeLocks = (movie.lockedSeats || [])
      .filter((l) => new Date(l.expiresAt) > now)
      .map((l) => l.seat);
    await Movie.updateOne({ _id: movieId }, { $set: { lockedSeatIds: activeLocks } });

    const booking = await Booking.create({
      bookingCode: "BMS" + Date.now().toString().slice(-6),
      userName: locker,
      userEmail: userEmail || "user@bookmyshow.in",
      movieId: movie._id,
      movieTitle: movie.title,
      theater: movie.theater,
      showtime: movie.showtime,
      seats,
      amount,
      paymentId,
      paymentMethod,
      status: "CONFIRMED",
    });

    await saveIdempotentResponse(idemKey, "bookings_confirm", 201, booking.toObject());
    return res.status(201).json(booking);
  } catch {
    return res.status(500).json({ message: "Booking confirmation failed" });
  }
});

app.get("/api/bookings", async (req, res) => {
  try {
    const bookings = await Booking.find().sort({ createdAt: -1 });
    res.json(bookings);
  } catch {
    res.status(500).json({ message: "Failed to load tickets" });
  }
});

app.listen(PORT, "127.0.0.1", () => {
  console.log(`[Booking Service] Running on http://127.0.0.1:${PORT}`);
});

