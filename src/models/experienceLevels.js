import mongoose from "mongoose";

const experienceLevelsSchema = new mongoose.Schema({
  levelName: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    enum: [
      "beginner",
      "occasional",
      "regular",
      "voracious"
    ]
  },

  displayName: {
    type: String,
    required: true,
    enum: [
      "Beginner",
      "Occasional Reader",
      "Regular Reader",
      "Voracious Reader"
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

const ExperienceLevels = mongoose.model("ExperienceLevels", experienceLevelsSchema);
export default ExperienceLevels;