import bcrypt from "bcrypt";
import User from "../models/user.js";
import jwt from "jsonwebtoken";
import { StripeService } from "../services/stripeService.js";

const SECRET_KEY = process.env.SECRET_KEY;

export async function createUser(req, res) {
  try {
    const { userName, email, nic, phoneNumber, gender, userAddress, password, preferences } = req.body;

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

    // Create user object
    const newUserData = {
      userName,
      email,
      nic,
      phoneNumber,
      gender,
      userAddress: userAddress || "",
      password: hashedPassword,
      preferences: preferences || {}
    };

    const user = new User(newUserData);
    const savedUser = await user.save();

    // Create Stripe customer for the new user
    try {
      const stripeCustomer = await StripeService.createStripeCustomer(savedUser);
      
      // Update user with Stripe customer ID
      await User.findByIdAndUpdate(savedUser._id, {
        stripeCustomerId: stripeCustomer.id
      });
      
      console.log(`Stripe customer created for user ${savedUser._id}: ${stripeCustomer.id}`);
    } catch (stripeError) {
      // Log the error but don't fail registration
      console.error('Failed to create Stripe customer during registration:', stripeError);
    }

    // Return user data without password
    const { password: _, ...userResponse } = savedUser.toObject();
    
    res.status(201).json({
      message: "User registered successfully",
      user: userResponse
    });

  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({
      message: "Internal server error during registration",
      error: error.message
    });
  }
}

export function viewAllUsers(req, res) {
  User.find({}, "-password")
    .then((user) => {
      res.status(200).json(user);
    })
    .catch(() => {
      res.status(400).json({
        massege: "Failed to retrieve users",
      });
    });
}

export function updateUser(req, res) {
  const userId = req.params.id;
  const updateData = req.body;

  User.findByIdAndUpdate(userId, updateData, { new: true })
    .select("-password")
    .then((user) => {
      res.json({
        message: "User updated successfully !!!",
        user: user,
      });
    })

    .catch(() => {
      res.json({
        message: "User not updated !!!",
      });
    });
}

export function deleteUser(req, res) {
  const userId = req.params.id;

  User.findByIdAndDelete(userId)
    .then((deletedUser) => {
      if (!deletedUser) {
        return res.json({
          message: "User not found !!!",
        });
      }

      res.json({
        message: "User deleted successfully !!!",
      });
    })
    .catch(() => {
      res.json({
        message: "User not deleted !!!",
      });
    });
}

export async function loginUser(req, res) {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        message: "Invalid credentials"
      });
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid credentials"
      });
    }

    // Update last login time
    user.lastLoginAt = new Date();
    await user.save();

    const tokenpayload = {
      id: user._id,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(tokenpayload, SECRET_KEY, { expiresIn: "24h" });
    
    // Return user data without password
    const { password: _, ...userResponse } = user.toObject();
    
    res.status(200).json({
      message: "Login successful",
      token: token,
      user: userResponse
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      message: "Internal Server Error",
      error: error.message
    });
  }
}

export async function adminLogin(req, res) {
  const { email, password } = req.body;

  try {
    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required"
      });
    }

    // Find user and check if they are admin or counselor
    const user = await User.findOne({ 
      email, 
      role: { $in: ["ADMIN", "COUNSELOR"] } 
    });
    if (!user) {
      return res.status(401).json({
        message: "Invalid credentials"
      });
    }

    // Check if account is active
    if (!user.isActive) {
      return res.status(401).json({
        message: "Account is deactivated"
      });
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid credentials"
      });
    }

    // Update last login time for admin/counselor
    user.lastLoginAt = new Date();
    await user.save();

    const tokenpayload = {
      id: user._id,
      email: user.email,
      role: user.role,
    };

    const token = jwt.sign(tokenpayload, SECRET_KEY, { expiresIn: "8h" }); // Shorter expiry for admin
    
    // Return admin user data without password
    const { password: _, ...adminResponse } = user.toObject();
    
    res.status(200).json({
      message: `${user.role === 'ADMIN' ? 'Admin' : 'Counselor'} login successful`,
      token: token,
      user: adminResponse
    });
  } catch (error) {
    console.error("Admin login error:", error);
    res.status(500).json({
      message: "Internal Server Error",
      error: error.message
    });
  }
}

export async function updateUserPreferences(req, res) {
  try {
    const { selectedGenres, readingGoal, experienceLevel } = req.body;
    const userId = req.user.id; // From auth middleware

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $set: {
          "preferences.selectedGenres": selectedGenres,
          "preferences.readingGoal": readingGoal,
          "preferences.experienceLevel": experienceLevel
        }
      },
      { new: true, select: "-password" }
    );

    if (!updatedUser) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    res.status(200).json({
      message: "Preferences updated successfully",
      user: updatedUser
    });

  } catch (error) {
    console.error("Update preferences error:", error);
    res.status(500).json({
      message: "Internal Server Error",
      error: error.message
    });
  }
}

// Toggle user active status
export async function toggleUserStatus(req, res) {
  try {
    const { id } = req.params;

    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    const updatedUser = await User.findByIdAndUpdate(
      id,
      { isActive: !user.isActive },
      { new: true }
    ).select("-password");

    res.status(200).json({
      message: `User ${updatedUser.isActive ? 'activated' : 'deactivated'} successfully`,
      user: updatedUser
    });

  } catch (error) {
    console.error("Toggle user status error:", error);
    res.status(500).json({
      message: "Internal server error during status update",
      error: error.message
    });
  }
}

// Toggle user premium status
export async function toggleUserPremiumStatus(req, res) {
  try {
    const { id } = req.params;
    const { isPremium, premiumExpiry } = req.body;

    // Validate admin/counselor permission
    if (req.user.role !== 'ADMIN' && req.user.role !== 'COUNSELOR') {
      return res.status(403).json({
        message: "Only admins and counselors can modify premium status"
      });
    }

    // Find the user
    const user = await User.findById(id);
    if (!user) {
      return res.status(404).json({
        message: "User not found"
      });
    }

    // Update premium status
    const updateData = { isPremium };
    
    // Handle premium expiry date
    if (isPremium && premiumExpiry) {
      updateData.premiumExpiry = new Date(premiumExpiry);
    } else if (!isPremium) {
      updateData.premiumExpiry = null;
    }

    const updatedUser = await User.findByIdAndUpdate(
      id,
      updateData,
      { new: true, select: '-password' }
    );

    res.status(200).json({
      message: `User ${isPremium ? 'granted' : 'removed'} premium access successfully`,
      user: updatedUser
    });

  } catch (error) {
    console.error("Toggle premium status error:", error);
    res.status(500).json({
      message: "Internal server error during premium status update",
      error: error.message
    });
  }
}

// Get current user profile
export async function getUserProfile(req, res) {
  try {
    const userId = req.user.id; // From auth middleware
    
    const user = await User.findById(userId).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Profile retrieved successfully",
      data: user
    });

  } catch (error) {
    console.error("Get profile error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving profile",
      error: error.message
    });
  }
}

// Update current user profile
export async function updateUserProfile(req, res) {
  try {
    const userId = req.user.id; // From auth middleware
    const updateData = req.body;

    // Remove fields that shouldn't be updated through profile
    delete updateData.password;
    delete updateData.role;
    delete updateData.isPremium;
    delete updateData.premiumExpiry;
    delete updateData.isActive;

    // Validate email uniqueness if email is being updated
    if (updateData.email) {
      const existingUser = await User.findOne({ 
        email: updateData.email, 
        _id: { $ne: userId } 
      });
      
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: "Email already exists"
        });
      }
    }

    // Validate NIC uniqueness if NIC is being updated
    if (updateData.nic) {
      const existingUser = await User.findOne({ 
        nic: updateData.nic, 
        _id: { $ne: userId } 
      });
      
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: "NIC already exists"
        });
      }
    }

    const updatedUser = await User.findByIdAndUpdate(
      userId,
      updateData,
      { new: true, select: '-password', runValidators: true }
    );

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      data: updatedUser
    });

  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while updating profile",
      error: error.message
    });
  }
}

// Change user password
export async function changeUserPassword(req, res) {
  try {
    const userId = req.user.id; // From auth middleware
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required"
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long"
      });
    }

    // Find user with password
    const user = await User.findById(userId);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }

    // Verify current password
    const isCurrentPasswordValid = bcrypt.compareSync(currentPassword, user.password);
    
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect"
      });
    }

    // Hash new password
    const hashedNewPassword = bcrypt.hashSync(newPassword, 10);

    // Update password
    await User.findByIdAndUpdate(userId, { password: hashedNewPassword });

    res.status(200).json({
      success: true,
      message: "Password changed successfully"
    });

  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while changing password",
      error: error.message
    });
  }
}
