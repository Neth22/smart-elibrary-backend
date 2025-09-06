import mongoose from "mongoose";
import ReadingGoals from "../models/readingGoals.js";

const seedReadingGoals = async () => {
  const readingGoals = [
    {
      goalName: "casual",
      displayName: "Casual Reading",
      description: "Read for fun and relaxation"
    },
    {
      goalName: "educational",
      displayName: "Educational Growth",
      description: "Expand knowledge and skills"
    },
    {
      goalName: "career",
      displayName: "Career Development",
      description: "Professional growth and advancement"
    },
    {
      goalName: "challenge",
      displayName: "Personal Challenge",
      description: "Set and achieve reading targets"
    }
  ];

  try {
    // Clear existing reading goals
    await ReadingGoals.deleteMany({});
    
    // Insert new reading goals
    await ReadingGoals.insertMany(readingGoals);
    
    console.log("Reading goals seeded successfully!");
  } catch (error) {
    console.error("Error seeding reading goals:", error);
  }
};

export default seedReadingGoals;