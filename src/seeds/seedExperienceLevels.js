import mongoose from "mongoose";
import ExperienceLevels from "../models/experienceLevels.js";

const seedExperienceLevels = async () => {
  const experienceLevels = [
    {
      levelName: "beginner",
      displayName: "Beginner",
      description: "Just starting my reading journey"
    },
    {
      levelName: "occasional",
      displayName: "Occasional Reader",
      description: "Read a few books per year"
    },
    {
      levelName: "regular",
      displayName: "Regular Reader",
      description: "Read regularly each month"
    },
    {
      levelName: "voracious",
      displayName: "Voracious Reader",
      description: "Constantly reading multiple books"
    }
  ];

  try {
    // Clear existing experience levels
    await ExperienceLevels.deleteMany({});
    
    // Insert new experience levels
    await ExperienceLevels.insertMany(experienceLevels);
    
    console.log("Experience levels seeded successfully!");
  } catch (error) {
    console.error("Error seeding experience levels:", error);
  }
};

export default seedExperienceLevels;