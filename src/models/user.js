import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  userName: {
    type: String,
    required: true,
  },
  email: {
    type: String,
    unique: true,
    required: true,
  },
  nic: {
    type: String,
    required: true,
    unique: true,
  },
  phoneNumber: {
    type: String,
    required: true,
  },
  gender: {
    type: String,
    enum: ["Male", "Female", "Other"],
    required: true,
  },
  userAddress: {
    type: String,
  },
  role: {
    type: String,
    enum: ["USER", "ADMIN", "COUNSELOR"],
    default: "USER",
  },
  password: {
    type: String,
    required: true,
  },
  preferences: {
    selectedGenres: [{
      type: String
    }],
    readingGoal: {
      type: String,
      enum: ["casual", "educational", "career", "challenge"]
    },
    experienceLevel: {
      type: String,
      enum: ["beginner", "occasional", "regular", "voracious"]
    }
  },
  profile: {
    type: String,
    default:
      "https://img.freepik.com/free-vector/user-blue-gradient_78370-4692.jpg?t=st=1751957041~exp=1751960641~hmac=73c0de2cb3aca459acc4f38a8eb36d2079068ebe1eb6e34621054f7f81675e3c&w=1380",
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  isPremium: {
    type: Boolean,
    default: false,
  },
  premiumExpiry: {
    type: Date,
    default: null,
  },
  stripeCustomerId: {
    type: String,
    default: null,
  },
  lastLoginAt: {
    type: Date,
    default: Date.now,
  }
}, {
  timestamps: true
});

const User = mongoose.model("User", userSchema);
export default User;
