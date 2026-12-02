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
  // --- REAL 2026 TAMIL, HINDI & HOLLYWOOD MOVIES ---
  { category: "Movies", title: "Parasakthi", genre: "Period • Political Drama", language: "Tamil", rating: "9.3/10", duration: "2h 46m", price: 240, theater: "Sathyam Cinemas: Royapettah, Chennai", showtime: "06:45 PM • Dolby Atmos", poster: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Karuppu", genre: "Action • Mass Entertainer", language: "Tamil", rating: "9.2/10", duration: "2h 32m", price: 230, theater: "Vettri Theatres: Chromepet, Chennai", showtime: "07:15 PM • RGB Laser", poster: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Vaa Vaathiyaar", genre: "Action • Comedy Drama", language: "Tamil", rating: "8.9/10", duration: "2h 28m", price: 210, theater: "KG Cinemas: Race Course, Coimbatore", showtime: "06:30 PM • 4K Laser", poster: "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Thalaivar Thambi Thalaimaiyil", genre: "Family • Rural Entertainer", language: "Tamil", rating: "9.0/10", duration: "2h 24m", price: 190, theater: "Gopuram Cinemas: Madurai", showtime: "06:15 PM • Dolby Atmos", poster: "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "With Love", genre: "Romantic • Youth Drama", language: "Tamil", rating: "9.1/10", duration: "2h 18m", price: 200, theater: "AGS Cinemas: T. Nagar, Chennai", showtime: "04:30 PM • 4K", poster: "https://images.unsplash.com/photo-1513106580091-1d82408b8cd6?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "My Lord", genre: "Social • Emotional Drama", language: "Tamil", rating: "9.2/10", duration: "2h 30m", price: 190, theater: "Vettrivel Cinemas: Madurai", showtime: "07:00 PM • Dolby 7.1", poster: "https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Lucky the Superstar", genre: "Musical • Comedy Drama", language: "Tamil", rating: "8.8/10", duration: "2h 22m", price: 210, theater: "Brookefields Mall: Coimbatore", showtime: "05:15 PM • Atmos", poster: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Avengers: Doomsday", genre: "Sci-Fi • Superhero Action", language: "English / Tamil", rating: "9.5/10", duration: "2h 56m", price: 390, theater: "PVR Luxe: Phoenix Marketcity, Chennai", showtime: "07:30 PM • IMAX 3D", poster: "https://images.unsplash.com/photo-1635805737707-575885ab0820?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Spider-Man: Brand New Day", genre: "Action • Adventure", language: "English / Tamil", rating: "9.4/10", duration: "2h 34m", price: 380, theater: "IMAX: Nexus Vijaya Mall, Chennai", showtime: "05:00 PM • IMAX 3D", poster: "https://images.unsplash.com/photo-1604200213928-ba3cf4fc8436?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Ramayana", genre: "Mythology • Epic Adventure", language: "Hindi / Tamil", rating: "9.6/10", duration: "3h 02m", price: 360, theater: "PVR IMAX: Forum Mall, Bengaluru", showtime: "07:00 PM • IMAX", poster: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Dhurandhar: The Revenge", genre: "Spy • Action Thriller", language: "Hindi", rating: "9.2/10", duration: "2h 48m", price: 340, theater: "PVR ICON: Orion Mall, Bengaluru", showtime: "08:00 PM • 4DX", poster: "https://images.unsplash.com/photo-1534447677768-be436bb09401?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Border 2", genre: "War • Patriotic Action", language: "Hindi", rating: "9.1/10", duration: "2h 52m", price: 310, theater: "PVR: VR Chennai, Anna Nagar", showtime: "07:45 PM • P[XL]", poster: "https://images.unsplash.com/photo-1533613220915-609f661a6fe1?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Drishyam: The Conclusion", genre: "Crime • Mystery Thriller", language: "Hindi / Malayalam", rating: "9.3/10", duration: "2h 36m", price: 290, theater: "Cinepolis: Nexus Shantiniketan, Bengaluru", showtime: "08:30 PM • Atmos", poster: "https://images.unsplash.com/photo-1542204165-65bf26472b9b?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Mardaani 3", genre: "Crime • Investigative Thriller", language: "Hindi", rating: "8.9/10", duration: "2h 22m", price: 270, theater: "INOX: Marina Mall, OMR, Chennai", showtime: "06:30 PM • Laser", poster: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "O'Romeo", genre: "Gangster • Romantic Thriller", language: "Hindi", rating: "8.8/10", duration: "2h 35m", price: 280, theater: "Escape Cinemas: Express Avenue, Chennai", showtime: "09:15 PM • Atmos", poster: "https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=800&q=80", bookedSeats: [] },
  { category: "Movies", title: "Gandhi Talks", genre: "Silent • Dark Satire", language: "Tamil / Hindi", rating: "9.0/10", duration: "2h 15m", price: 220, theater: "Kamala Cinemas: Vadapalani, Chennai", showtime: "06:00 PM • 4K", poster: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&q=80", bookedSeats: [] },

  // --- ICONIC RE-RELEASED MOVIES IN THEATRES ---
  { category: "Re-Releases", title: "Ghilli (4K Dolby Re-Release)", genre: "Action • Sports Kabaddi", language: "Tamil", rating: "9.8/10", duration: "2h 40m", price: 200, theater: "Rohini Silver Screens: Koyambedu, Chennai", showtime: "06:30 PM • FDFS Celebration", poster: "https://images.unsplash.com/photo-1514539079130-25950c84af65?w=800&q=80", bookedSeats: [] },
  { category: "Re-Releases", title: "Interstellar (IMAX 70mm Re-Release)", genre: "Sci-Fi • Space Odyssey", language: "English", rating: "9.7/10", duration: "2h 49m", price: 420, theater: "PVR IMAX: Phoenix Marketcity, Chennai", showtime: "08:15 PM • IMAX", poster: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=800&q=80", bookedSeats: [] },
  { category: "Re-Releases", title: "Mankatha (4K Re-Release)", genre: "Action • Heist Thriller", language: "Tamil", rating: "9.6/10", duration: "2h 35m", price: 210, theater: "Kasi Talkies: Ashok Nagar, Chennai", showtime: "09:30 PM • 4K Atmos", poster: "https://images.unsplash.com/photo-1509347528160-9a9e33742cdb?w=800&q=80", bookedSeats: [] },
  { category: "Re-Releases", title: "Vinnaithaandi Varuvaayaa (Re-Release)", genre: "Classic Romance • Musical", language: "Tamil", rating: "9.5/10", duration: "2h 37m", price: 190, theater: "Sathyam Cinemas: Royapettah, Chennai", showtime: "07:00 PM • Dolby", poster: "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?w=800&q=80", bookedSeats: [] },
  { category: "Re-Releases", title: "Vaaranam Aayiram (4K Re-Release)", genre: "Musical • Coming-of-Age", language: "Tamil", rating: "9.6/10", duration: "2h 49m", price: 200, theater: "Broadway Cinemas: Coimbatore", showtime: "06:45 PM • Atmos", poster: "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=800&q=80", bookedSeats: [] },
  { category: "Re-Releases", title: "3 (Moonu) (Re-Release)", genre: "Romantic • Psychological Drama", language: "Tamil", rating: "9.4/10", duration: "2h 25m", price: 180, theater: "Gopuram Cinemas: Madurai", showtime: "07:15 PM • 4K", poster: "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=800&q=80", bookedSeats: [] },
  { category: "Re-Releases", title: "Baashha (Digitally Remastered)", genre: "Cult Gangster • Action", language: "Tamil", rating: "9.7/10", duration: "2h 25m", price: 190, theater: "Albert Theatres: Egmore, Chennai", showtime: "06:00 PM • Dolby", poster: "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800&q=80", bookedSeats: [] },
  { category: "Re-Releases", title: "Sachien (Re-Release)", genre: "College • Feel-Good Romance", language: "Tamil", rating: "9.3/10", duration: "2h 32m", price: 180, theater: "INOX: Prozone Mall, Coimbatore", showtime: "05:30 PM • Laser", poster: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80", bookedSeats: [] },

  // --- LIVE SPORTS ---
  { category: "Sports", title: "IPL T20: CSK vs MI — Chepauk Clash", genre: "T20 Cricket • Live Stadium", language: "Tamil / English", rating: "9.9/10", duration: "4h 00m", price: 1500, theater: "M. A. Chidambaram Stadium, Chennai", showtime: "07:30 PM • Floodlights", poster: "https://images.unsplash.com/photo-1531415074968-036ba1b575da?w=800&q=80", bookedSeats: [] },
  { category: "Sports", title: "IPL T20: RCB vs CSK — Southern Derby", genre: "T20 Cricket • Live Stadium", language: "English / Tamil", rating: "9.8/10", duration: "4h 00m", price: 1800, theater: "M. Chinnaswamy Stadium, Bengaluru", showtime: "07:30 PM • Night Match", poster: "https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?w=800&q=80", bookedSeats: [] },
  { category: "Sports", title: "ISL Football: Chennaiyin FC vs Bengaluru FC", genre: "Indian Super League • Football", language: "English / Tamil", rating: "9.1/10", duration: "2h 15m", price: 499, theater: "Jawaharlal Nehru Stadium, Chennai", showtime: "07:30 PM • Kickoff", poster: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&q=80", bookedSeats: [] },
  { category: "Sports", title: "Pro Kabaddi League: Tamil Thalaivas Live", genre: "Pro Kabaddi • Indoor Arena", language: "Tamil", rating: "9.2/10", duration: "2h 30m", price: 600, theater: "SDAT Indoor Stadium, Chennai", showtime: "08:00 PM • Mat 1", poster: "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=800&q=80", bookedSeats: [] },

  // --- LIVE EVENTS & CONCERTS ---
  { category: "Events", title: "Anirudh Ravichander: Hukum World Tour", genre: "Live Music Concert • Arena", language: "Tamil", rating: "9.8/10", duration: "3h 30m", price: 1499, theater: "YMCA Grounds: Nandanam, Chennai", showtime: "06:30 PM • Live Arena", poster: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=800&q=80", bookedSeats: [] },
  { category: "Events", title: "A.R. Rahman: Wonderment Live in Concert", genre: "Symphony • Live Musical", language: "Tamil / Hindi", rating: "9.9/10", duration: "3h 15m", price: 1999, theater: "CODISSIA Trade Fair Complex, Coimbatore", showtime: "07:00 PM • Dolby Live", poster: "https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=800&q=80", bookedSeats: [] },
  { category: "Events", title: "Alexander Babu: Alex in Wonderland Standup", genre: "Standup Comedy • Musical", language: "Tamil / English", rating: "9.4/10", duration: "2h 00m", price: 799, theater: "Music Academy: Alwarpet, Chennai", showtime: "07:30 PM • Auditorium", poster: "https://images.unsplash.com/photo-1585699324551-f6c309eedeca?w=800&q=80", bookedSeats: [] },

  // --- STREAM & PREMIERES (EXCLUSIVE SCREENINGS) ---
  { category: "Stream", title: "Kennedy (Festival Director's Cut Premiere)", genre: "Neo-Noir • Crime Premiere", language: "Hindi", rating: "9.0/10", duration: "2h 28m", price: 299, theater: "PVR Director's Cut: Bengaluru", showtime: "08:00 PM • Exclusive Screening", poster: "https://images.unsplash.com/photo-1485846234645-a62644f84728?w=800&q=80", bookedSeats: [] },
  { category: "Premieres", title: "Pizza Boys (Special Preview Premiere)", genre: "Comedy • Thriller Premiere", language: "Tamil", rating: "8.9/10", duration: "2h 16m", price: 250, theater: "Sathyam Cinemas: Royapettah, Chennai", showtime: "09:00 PM • Red Carpet Show", poster: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=800&q=80", bookedSeats: [] },
  { category: "Premieres", title: "Slumdog: 33 Temple Road (Gala Premiere)", genre: "Drama • Festival Premiere", language: "Tamil / English", rating: "9.1/10", duration: "2h 24m", price: 320, theater: "SPI Palazzo: Forum Vijaya, Chennai", showtime: "07:45 PM • Gala Premiere", poster: "https://images.unsplash.com/photo-1478720568477-152d9b164e26?w=800&q=80", bookedSeats: [] }
];

async function seedMovies() {
  const count = await Movie.countDocuments();
  if (count >= 34) return;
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
