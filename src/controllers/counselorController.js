import bcrypt from "bcrypt";
import User from "../models/user.js";

// Get all counselors
export async function getAllCounselors(req, res) {
  try {
    const counselors = await User.find({ role: "COUNSELOR" })
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({
      message: "Counselors retrieved successfully",
      counselors: counselors
    });
  } catch (error) {
    console.error("Get counselors error:", error);
    res.status(500).json({
      message: "Internal server error",
      error: error.message
    });
  }
}

// Create new counselor
export async function createCounselor(req, res) {
  try {
    const { userName, email, nic, phoneNumber, gender, userAddress, password } = req.body;

    // Validate required fields
    if (!userName || !email || !nic || !phoneNumber || !gender || !password) {
      return res.status(400).json({
        message: "All required fields must be provided",
        required: ["userName", "email", "nic", "phoneNumber", "gender", "password"]
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ email }, { nic }] 
    });

    if (existingUser) {
      return res.status(400).json({
        message: existingUser.email === email ? 
          "User with this email already exists" : 
          "User with this NIC already exists"
      });
    }

    // Hash password
    const hashedPassword = bcrypt.hashSync(password, 10);

    // Create counselor object
    const counselorData = {
      userName,
      email,
      nic,
      phoneNumber,
      gender,
      userAddress: userAddress || "",
      password: hashedPassword,
      role: "COUNSELOR",
      isActive: true,
      preferences: {
        selectedGenres: [],
        readingGoal: "educational",
        experienceLevel: "regular"
      }
    };

    const counselor = new User(counselorData);
    const savedCounselor = await counselor.save();

    // Return counselor data without password
    const { password: _, ...counselorResponse } = savedCounselor.toObject();
    
    res.status(201).json({
      message: "Counselor created successfully",
      counselor: counselorResponse
    });

  } catch (error) {
    console.error("Create counselor error:", error);
    res.status(500).json({
      message: "Internal server error during counselor creation",
      error: error.message
    });
  }
}

// Update counselor
export async function updateCounselor(req, res) {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    // Remove sensitive fields that shouldn't be updated via this endpoint
    delete updateData.password;
    delete updateData.role;

    // If updating email or NIC, check for duplicates
    if (updateData.email || updateData.nic) {
      const query = {
        _id: { $ne: id },
        $or: []
      };

      if (updateData.email) {
        query.$or.push({ email: updateData.email });
      }
      if (updateData.nic) {
        query.$or.push({ nic: updateData.nic });
      }

      const duplicate = await User.findOne(query);
      if (duplicate) {
        return res.status(400).json({
          message: duplicate.email === updateData.email ? 
            "Email already exists" : 
            "NIC already exists"
        });
      }
    }

    const updatedCounselor = await User.findByIdAndUpdate(
      id, 
      updateData, 
      { new: true, runValidators: true }
    ).select("-password");

    if (!updatedCounselor) {
      return res.status(404).json({
        message: "Counselor not found"
      });
    }

    res.status(200).json({
      message: "Counselor updated successfully",
      counselor: updatedCounselor
    });

  } catch (error) {
    console.error("Update counselor error:", error);
    res.status(500).json({
      message: "Internal server error during counselor update",
      error: error.message
    });
  }
}

// Delete counselor
export async function deleteCounselor(req, res) {
  try {
    const { id } = req.params;

    const deletedCounselor = await User.findByIdAndDelete(id);

    if (!deletedCounselor) {
      return res.status(404).json({
        message: "Counselor not found"
      });
    }

    res.status(200).json({
      message: "Counselor deleted successfully"
    });

  } catch (error) {
    console.error("Delete counselor error:", error);
    res.status(500).json({
      message: "Internal server error during counselor deletion",
      error: error.message
    });
  }
}

// Toggle counselor active status
export async function toggleCounselorStatus(req, res) {
  try {
    const { id } = req.params;

    const counselor = await User.findById(id);
    if (!counselor || counselor.role !== "COUNSELOR") {
      return res.status(404).json({
        message: "Counselor not found"
      });
    }

    const updatedCounselor = await User.findByIdAndUpdate(
      id,
      { isActive: !counselor.isActive },
      { new: true }
    ).select("-password");

    res.status(200).json({
      message: `Counselor ${updatedCounselor.isActive ? 'activated' : 'deactivated'} successfully`,
      counselor: updatedCounselor
    });

  } catch (error) {
    console.error("Toggle counselor status error:", error);
    res.status(500).json({
      message: "Internal server error during status update",
      error: error.message
    });
  }
}

// Get single counselor by ID
export async function getCounselorById(req, res) {
  try {
    const { id } = req.params;

    const counselor = await User.findById(id)
      .select("-password");

    if (!counselor || counselor.role !== "COUNSELOR") {
      return res.status(404).json({
        message: "Counselor not found"
      });
    }

    res.status(200).json({
      message: "Counselor retrieved successfully",
      counselor: counselor
    });

  } catch (error) {
    console.error("Get counselor by ID error:", error);
    res.status(500).json({
      message: "Internal server error",
      error: error.message
    });
  }
}