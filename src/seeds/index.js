import mongoose from "mongoose";
import seedCategories from "./seedCategories.js";
import seedReadingGoals from "./seedReadingGoals.js";
import seedExperienceLevels from "./seedExperienceLevels.js";
import seedAdmin from "./seedAdmin.js";
import dotenv from "dotenv";

dotenv.config();

const runSeeds = async () => {
  try {
    // Connect to MongoDB
    const mongoUrl = process.env.DATABASE_URL;
    await mongoose.connect(mongoUrl);
    console.log("Connected to MongoDB for seeding");

    // Run seed functions
    await seedCategories();
    await seedReadingGoals();
    await seedExperienceLevels();
    await seedAdmin();

    console.log("All seeds completed successfully!");
  } catch (error) {
    console.error("Error running seeds:", error);
  } finally {
    // Close MongoDB connection
    await mongoose.connection.close();
    console.log("MongoDB connection closed");
    process.exit(0);
  }
};

runSeeds();