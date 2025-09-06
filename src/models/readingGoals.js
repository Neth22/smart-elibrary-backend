import mongoose from "mongoose";

const readingGoalsSchema = new mongoose.Schema({
  goalName: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    enum: [
      "casual",
      "educational", 
      "career",
      "challenge"
    ]
  },

  displayName: {
    type: String,
    required: true,
    enum: [
      "Casual Reading",
      "Educational Growth",
      "Career Development", 
      "Personal Challenge"
    ]
  },

  description: {
    type: String,
    required: true,
  },

  isActive: {
    type: Boolean,
    default: true,
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const ReadingGoals = mongoose.model("ReadingGoals", readingGoalsSchema);
export default ReadingGoals;