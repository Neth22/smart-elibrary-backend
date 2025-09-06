import express, { json } from "express";
import mongoose from "mongoose";
import cors from "cors";
import session from "express-session";
import userRouter from "./routes/userRoutes.js";
import categoryRouter from "./routes/categoryRoutes.js";
import booksRouter from "./routes/booksRoutes.js";
import readingGoalsRouter from "./routes/readingGoalsRoutes.js";
import experienceLevelsRouter from "./routes/experienceLevelsRoutes.js";
import counselorRouter from "./routes/counselorRoutes.js";
import pageRouter from "./routes/pageRoutes.js";
import blogRouter from "./routes/blogRoutes.js";
import reviewRouter from "./routes/reviewRoutes.js";
import dashboardRouter from "./routes/dashboardRoutes.js";
import subscriptionRouter from "./routes/subscriptionRoutes.js";
import { initCacheScheduler } from "./utils/cacheManager.js";

const app = express();

// Middleware
app.use(cors({
  origin: ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3001", "http://localhost:3002", "http://127.0.0.1:3001", "http://127.0.0.1:3002"], // Vite default and alternative ports
  credentials: true
}));

// Stripe webhook needs raw body - handle before json middleware
app.use('/api/subscription/webhook', express.raw({ type: 'application/json' }));

app.use(session({
  secret: process.env.SECRET_KEY || 'elibrary-session-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, maxAge: 24 * 60 * 60 * 1000 } // 24 hours
}));
app.use(json());

const mongoUrl = process.env.DATABASE_URL;
const PORT = process.env.PORT || 3000;

// Connect to MongoDB
mongoose.connect(mongoUrl, {});

const connect = mongoose.connection;
connect.once("open", () => {
  console.log("Connected to MongoDB!");
  // Initialize cache cleanup scheduler
  initCacheScheduler();
});

connect.on("error", (error) => {
  console.error("MongoDB connection error:", error);
});

// Routes
app.use("/api/user", userRouter);
app.use("/api/category", categoryRouter);
app.use("/api/books", booksRouter);
app.use("/api/readinggoals", readingGoalsRouter);
app.use("/api/experiencelevels", experienceLevelsRouter);
app.use("/api/counselor", counselorRouter);
app.use("/api/pages", pageRouter);
app.use("/api/blogs", blogRouter);
app.use("/api/reviews", reviewRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/subscription", subscriptionRouter);

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    message: "E-Library API is running",
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server is running on PORT: ${PORT}`);
});
