import dns from "node:dns";
dns.setServers(["8.8.8.8", "1.1.1.1"]);
import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.set("etag", false);

const PORT = 5001;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/bookmyshow_live";

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log("[Booking Service] MongoDB Connected");
    await seedMovies();
  })
  .catch((err) => console.log("[Booking Service] MongoDB Error:", err.message));

const movieSchema = new mongoose.Schema({
  title: String,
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
  lockedSeats: { type: [{ seat: String, lockedBy: String, expiresAt: Date }], default: [] },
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

const Movie = mongoose.model("Movie", movieSchema);
const Booking = mongoose.model("Booking", bookingSchema);

const INITIAL_MOVIES = [
  { title: "Avengers: Doomsday", genre: "Sci-Fi / Action", language: "English / Tamil", rating: "9.4/10", duration: "2h 48m", price: 380, theater: "PVR Luxe: Phoenix Marketcity, Chennai", showtime: "07:30 PM • IMAX 3D", poster: "https://images.unsplash.com/photo-1635805737707-575885ab0820?w=800&q=80", bookedSeats: [] },
  { title: "Coolie", genre: "Action / Thriller", language: "Tamil", rating: "9.5/10", duration: "2h 38m", price: 250, theater: "Sathyam Cinemas: Royapettah, Chennai", showtime: "06:45 PM • Dolby Atmos", poster: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&q=80", bookedSeats: [] },
  { title: "Jana Nayagan", genre: "Political / Action Drama", language: "Tamil", rating: "9.3/10", duration: "2h 52m", price: 220, theater: "KG Cinemas: Race Course, Coimbatore", showtime: "09:30 PM • 4K Laser", poster: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&q=80", bookedSeats: [] },
  { title: "Good Bad Ugly", genre: "Action / Mass Entertainer", language: "Tamil", rating: "9.1/10", duration: "2h 35m", price: 210, theater: "Brookefields Mall: Coimbatore", showtime: "04:15 PM • Dolby 7.1", poster: "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&q=80", bookedSeats: [] },
  { title: "Spider-Man: Beyond the Spider-Verse", genre: "Animation / Adventure", language: "English", rating: "9.6/10", duration: "2h 25m", price: 400, theater: "IMAX: Nexus Vijaya Mall, Chennai", showtime: "05:00 PM • IMAX 3D", poster: "https://images.unsplash.com/photo-1604200213928-ba3cf4fc8436?w=800&q=80", bookedSeats: [] },
  { title: "Vidaamuyarchi", genre: "Action / Mystery Thriller", language: "Tamil", rating: "8.8/10", duration: "2h 38m", price: 200, theater: "AGS Cinemas: T. Nagar, Chennai", showtime: "07:00 PM • 4K", poster: "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800&q=80", bookedSeats: [] },
  { title: "Interstellar (IMAX Re-Release)", genre: "Sci-Fi / Drama", language: "English", rating: "9.7/10", duration: "2h 49m", price: 420, theater: "PVR IMAX: Forum Mall, Bengaluru", showtime: "08:15 PM • IMAX 70mm", poster: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=800&q=80", bookedSeats: [] },
  { title: "Leo 2: Bloody Sweet", genre: "Action / Crime Universe", language: "Tamil", rating: "9.2/10", duration: "2h 46m", price: 230, theater: "Vettri Theatres: Chromepet, Chennai", showtime: "10:15 PM • RGB Laser", poster: "https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?w=800&q=80", bookedSeats: [] },
  { title: "Pushpa 2: The Rule", genre: "Action / Mass Drama", language: "Telugu", rating: "9.0/10", duration: "3h 10m", price: 320, theater: "Cinepolis: Nexus Shantiniketan, Bengaluru", showtime: "06:30 PM • Atmos", poster: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&q=80", bookedSeats: [] },
  { title: "Dune: Messiah", genre: "Sci-Fi / Epic Adventure", language: "English", rating: "9.3/10", duration: "2h 55m", price: 450, theater: "PVR Director's Cut: Bengaluru", showtime: "07:45 PM • IMAX", poster: "https://images.unsplash.com/photo-1506703719100-a0f3a48c0f86?w=800&q=80", bookedSeats: [] },
  { title: "Amaran", genre: "Biographical / War Action", language: "Tamil", rating: "9.4/10", duration: "2h 49m", price: 190, theater: "Gopuram Cinemas: Madurai", showtime: "06:15 PM • Dolby Atmos", poster: "https://images.unsplash.com/photo-1533613220915-609f661a6fe1?w=800&q=80", bookedSeats: [] },
  { title: "Kanguva: Chapter 2", genre: "Fantasy / Period Action", language: "Tamil", rating: "8.7/10", duration: "2h 40m", price: 210, theater: "Rohini Silver Screens: Koyambedu, Chennai", showtime: "09:45 PM • Atmos", poster: "https://images.unsplash.com/photo-1514539079130-25950c84af65?w=800&q=80", bookedSeats: [] },
  { title: "The Batman: Part II", genre: "Crime / Neo-Noir Action", language: "English", rating: "9.2/10", duration: "2h 50m", price: 340, theater: "INOX: Prozone Mall, Coimbatore", showtime: "08:30 PM • INSIGNIA", poster: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&q=80", bookedSeats: [] },
  { title: "Vikram: Ghost Protocol", genre: "Action / Spy Thriller", language: "Tamil", rating: "9.5/10", duration: "2h 54m", price: 220, theater: "Kamala Cinemas: Vadapalani, Chennai", showtime: "06:30 PM • 4K Atmos", poster: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800&q=80", bookedSeats: [] },
  { title: "War 2", genre: "Spy / High-Octane Action", language: "Hindi", rating: "8.9/10", duration: "2h 38m", price: 390, theater: "PVR ICON: Orion Mall, Bengaluru", showtime: "07:15 PM • 4DX", poster: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&q=80", bookedSeats: [] },
  { title: "Manjummel Boys 2", genre: "Survival / Adventure Thriller", language: "Malayalam", rating: "9.1/10", duration: "2h 20m", price: 240, theater: "Escape Cinemas: Express Avenue, Chennai", showtime: "04:45 PM • Atmos", poster: "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=800&q=80", bookedSeats: [] },
  { title: "Kalki 2898 AD: Part 2", genre: "Mythology / Sci-Fi Epic", language: "Telugu", rating: "9.3/10", duration: "3h 05m", price: 360, theater: "SPI Palazzo: Forum Vijaya, Chennai", showtime: "07:00 PM • IMAX 3D", poster: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&q=80", bookedSeats: [] },
  { title: "Thug Life", genre: "Gangster / Crime Drama", language: "Tamil", rating: "9.2/10", duration: "2h 47m", price: 200, theater: "Kasi Talkies: Ashok Nagar, Chennai", showtime: "09:15 PM • 4K Laser", poster: "https://images.unsplash.com/photo-1542204165-65bf26472b9b?w=800&q=80", bookedSeats: [] },
  { title: "Mission: Impossible - Final Reckoning", genre: "Action / Espionage", language: "English", rating: "9.1/10", duration: "2h 44m", price: 310, theater: "Cinepolis: Fun Republic, Coimbatore", showtime: "07:30 PM • RealD 3D", poster: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&q=80", bookedSeats: [] },
  { title: "Jailer 2", genre: "Dark Comedy / Action", language: "Tamil", rating: "9.4/10", duration: "2h 45m", price: 230, theater: "Inox National: Virugambakkam, Chennai", showtime: "06:00 PM • Atmos", poster: "https://images.unsplash.com/photo-1513106580091-1d82408b8cd6?w=800&q=80", bookedSeats: [] },
  { title: "Aavesham 2", genre: "Action / Campus Comedy", language: "Malayalam", rating: "9.2/10", duration: "2h 32m", price: 280, theater: "PVR: Vega City, Bengaluru", showtime: "08:45 PM • Atmos", poster: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&q=80", bookedSeats: [] },
  { title: "Avatar: Fire and Ash", genre: "Sci-Fi / Fantasy 3D", language: "English", rating: "9.4/10", duration: "3h 12m", price: 430, theater: "PVR IMAX: Phoenix Marketcity, Chennai", showtime: "06:00 PM • IMAX 3D", poster: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&q=80", bookedSeats: [] },
  { title: "Kantara: Chapter 1", genre: "Folklore / Mystical Thriller", language: "Telugu", rating: "9.3/10", duration: "2h 36m", price: 260, theater: "Urvashi Digital 4K: Bengaluru", showtime: "07:15 PM • Dolby Atmos", poster: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800&q=80", bookedSeats: [] },
  { title: "Sardar 2", genre: "Spy / Action Thriller", language: "Tamil", rating: "8.8/10", duration: "2h 39m", price: 210, theater: "Jazz Cinemas: Velachery, Chennai", showtime: "05:30 PM • 4K", poster: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&q=80", bookedSeats: [] },
  { title: "Brahmastra: Part Two - Dev", genre: "Fantasy / Action Adventure", language: "Hindi", rating: "8.7/10", duration: "2h 50m", price: 330, theater: "PVR: VR Chennai, Anna Nagar", showtime: "08:00 PM • P[XL]", poster: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&q=80", bookedSeats: [] },
  { title: "Vada Chennai 2", genre: "Raw Gangster / Crime", language: "Tamil", rating: "9.6/10", duration: "2h 55m", price: 180, theater: "Albert Theatres: Egmore, Chennai", showtime: "09:30 PM • Dolby", poster: "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800&q=80", bookedSeats: [] },
  { title: "Oppenheimer (70mm Special)", genre: "Biography / Historical Drama", language: "English", rating: "9.5/10", duration: "3h 00m", price: 410, theater: "PVR IMAX: Nexus Koramangala, Bengaluru", showtime: "06:45 PM • IMAX", poster: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&q=80", bookedSeats: [] },
  { title: "Devara: Part 2", genre: "Coastal Action / Drama", language: "Telugu", rating: "8.9/10", duration: "2h 52m", price: 200, theater: "Vettrivel Cinemas: Madurai", showtime: "07:00 PM • 4K Laser", poster: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80", bookedSeats: [] },
  { title: "Premalu 2", genre: "Rom-Com / Feel Good", language: "Malayalam", rating: "9.0/10", duration: "2h 24m", price: 220, theater: "Broadway Cinemas: Coimbatore", showtime: "05:15 PM • Atmos", poster: "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&q=80", bookedSeats: [] },
  { title: "Singam Again", genre: "Cop Universe / Action", language: "Hindi", rating: "8.6/10", duration: "2h 34m", price: 250, theater: "INOX: Marina Mall, OMR, Chennai", showtime: "07:45 PM • Laser", poster: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&q=80", bookedSeats: [] }
];

async function seedMovies() {
  const count = await Movie.countDocuments();
  if (count >= 30) return;
  await Movie.deleteMany({});
  await Movie.insertMany(INITIAL_MOVIES);
  console.log("[Booking Service] Seeded 30 live shows across India");
}

app.get("/api/health", (req, res) => {
  res.json({ service: "bms_booking", status: "UP" });
});

app.get("/api/movies", async (req, res) => {
  try {
    const movies = await Movie.find();
    res.json(movies);
  } catch {
    res.status(500).json({ message: "Failed to fetch movies" });
  }
});



app.post("/api/movies/reseed", async (req, res) => {
  try {
    await Movie.deleteMany({});
    await Movie.insertMany(INITIAL_MOVIES);
    const all = await Movie.find();
    res.json({ reseeded: true, count: all.length });
  } catch {
    res.status(500).json({ message: "Failed to reseed 30 movies" });
  }
});

app.post("/api/seats/reset", async (req, res) => {
  try {
    await Movie.updateMany({}, { $set: { bookedSeats: [], lockedSeatIds: [], lockedSeats: [] } });
    res.json({ reset: true, message: "All theatre seats opened across all 30 shows!" });
  } catch {
    res.status(500).json({ message: "Failed to reset seats" });
  }
});

app.post("/api/seats/hold", async (req, res) => {
  try {
    const { movieId, seats, userName } = req.body;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 60000);
    const expiredDocs = await Movie.findOne({ _id: movieId, "lockedSeats.expiresAt": { $lte: now } });
    if (expiredDocs) {
      const expiredNames = expiredDocs.lockedSeats.filter((l) => l.expiresAt <= now).map((l) => l.seat);
      if (expiredNames.length) {
        await Movie.updateOne(
          { _id: movieId },
          { $pull: { lockedSeats: { expiresAt: { $lte: now } }, lockedSeatIds: { $in: expiredNames } } }
        );
      }
    }
    const lockEntries = seats.map((s) => ({ seat: s, lockedBy: userName || "Guest", expiresAt }));
    const movie = await Movie.findOneAndUpdate(
      {
        _id: movieId,
        bookedSeats: { $nin: seats },
        lockedSeatIds: { $nin: seats },
      },
      {
        $addToSet: { lockedSeatIds: { $each: seats } },
        $push: { lockedSeats: { $each: lockEntries } },
      },
      { new: true }
    );
    if (!movie) {
      return res.status(409).json({
        message: `Seat ${seats.join(", ")} is already locked or booked by another user! Payment was NOT initiated.`,
      });
    }
    res.json({ held: true, expiresAt });
  } catch {
    res.status(500).json({ message: "Seat lock check failed" });
  }
});

app.post("/api/seats/release", async (req, res) => {
  try {
    const { movieId, seats } = req.body;
    await Movie.updateOne(
      { _id: movieId },
      { $pull: { lockedSeatIds: { $in: seats }, lockedSeats: { seat: { $in: seats } } } }
    );
    res.json({ released: true });
  } catch {
    res.status(500).json({ message: "Failed to release lock" });
  }
});

app.post("/api/bookings/confirm", async (req, res) => {
  try {
    const { movieId, userName, userEmail, seats, amount, paymentId, paymentMethod } = req.body;

    if (!movieId || !seats?.length || !paymentId) {
      return res.status(400).json({ message: "Missing booking or payment details" });
    }

    const movie = await Movie.findOneAndUpdate(
      { _id: movieId, bookedSeats: { $nin: seats } },
      { $addToSet: { bookedSeats: { $each: seats } }, $pull: { lockedSeatIds: { $in: seats }, lockedSeats: { seat: { $in: seats } } } },
      { new: true }
    );
    if (!movie) {
      return res.status(409).json({ message: "Seat already booked by another user! Please choose another seat." });
    }

    const booking = await Booking.create({
      bookingCode: "BMS" + Date.now().toString().slice(-6),
      userName: userName || "Guest User",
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

    res.status(201).json(booking);
  } catch {
    res.status(500).json({ message: "Booking confirmation failed" });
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
