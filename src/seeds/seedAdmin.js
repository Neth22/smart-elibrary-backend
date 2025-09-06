import mongoose from "mongoose";
import User from "../models/user.js";
import bcrypt from "bcrypt";
import dotenv from "dotenv";

dotenv.config();

const seedAdmin = async () => {
  try {
    // Check if admin already exists
    const existingAdmin = await User.findOne({ 
      email: "admin@elibrary.com" 
    });

    if (existingAdmin) {
      console.log("Admin user already exists!");
      return;
    }

    // Create admin user
    const adminData = {
      userName: "System Administrator",
      email: "admin@elibrary.com",
      nic: "200012345678", // 12-digit NIC format
      phoneNumber: "+94701234567",
      gender: "Other",
      userAddress: "E-Library System",
      role: "ADMIN",
      password: bcrypt.hashSync("admin123", 10),
      isActive: true,
      preferences: {
        selectedGenres: [],
        readingGoal: "casual",
        experienceLevel: "regular"
      }
    };

    const admin = new User(adminData);
    await admin.save();

    console.log("✅ Admin user created successfully!");
    console.log("📧 Email: admin@elibrary.com");
    console.log("🔑 Password: admin123");
    console.log("👤 Role: ADMIN");
    
  } catch (error) {
    console.error("❌ Error creating admin user:", error);
  }
};

export default seedAdmin;