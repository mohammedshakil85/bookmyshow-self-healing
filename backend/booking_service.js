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

async function seedMovies() {
  const count = await Movie.countDocuments();
  if (count > 0) return;

  await Movie.insertMany([
    {
      title: "Avengers: Doomsday",
      genre: "Sci-Fi / Action",
      language: "English / Tamil",
      rating: "9.4/10",
      duration: "2h 48m",
      price: 250,
      theater: "PVR Luxe: Phoenix Marketcity, Chennai",
      showtime: "07:30 PM • IMAX 3D",
      poster: "https://images.unsplash.com/photo-1635805737707-575885ab0820?w=600&q=80",
      bookedSeats: ["A3", "A4", "C5", "C6", "D4"],
    },
    {
      title: "Coolie",
      genre: "Action / Thriller",
      language: "Tamil",
      rating: "9.1/10",
      duration: "2h 35m",
      price: 210,
      theater: "Sathyam Cinemas: Royapettah, Chennai",
      showtime: "06:45 PM • Dolby Atmos",
      poster: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=600&q=80",
      bookedSeats: ["B2", "B3", "E5", "E6"],
    },
    {
      title: "Interstellar (Re-Release)",
      genre: "Sci-Fi / Drama",
      language: "English",
      rating: "9.7/10",
      duration: "2h 49m",
      price: 280,
      theater: "INOX: Prozone Mall, Coimbatore",
      showtime: "09:15 PM • Laser 4K",
      poster: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&q=80",
      bookedSeats: ["A1", "A2", "D7", "D8"],
    },
  ]);
  console.log("[Booking Service] Seeded initial live shows");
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

app.post("/api/bookings/confirm", async (req, res) => {
  try {
    const { movieId, userName, userEmail, seats, amount, paymentId, paymentMethod } = req.body;

    if (!movieId || !seats?.length || !paymentId) {
      return res.status(400).json({ message: "Missing booking or payment details" });
    }

    const movie = await Movie.findById(movieId);
    if (!movie) {
      return res.status(404).json({ message: "Show not found" });
    }

    const conflict = seats.some((s) => movie.bookedSeats.includes(s));
    if (conflict) {
      return res.status(409).json({ message: "One or more selected seats were just booked by another user!" });
    }

    movie.bookedSeats.push(...seats);
    await movie.save();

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
