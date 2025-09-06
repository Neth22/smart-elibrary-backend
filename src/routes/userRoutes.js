import express from "express";
import {
  createUser,
  deleteUser,
  loginUser,
  adminLogin,
  updateUser,
  updateUserPreferences,
  viewAllUsers,
  toggleUserStatus,
  toggleUserPremiumStatus,
  getUserProfile,
  updateUserProfile,
  changeUserPassword,
} from "../controllers/userController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const userRouter = express.Router();

// Public routes
userRouter.post("/register", createUser);
userRouter.post("/login", loginUser);
userRouter.post("/adminlogin", adminLogin);

// Protected routes
userRouter.get("/view", authMiddleware, viewAllUsers);
userRouter.put("/update/:id", authMiddleware, updateUser);
userRouter.put("/preferences", authMiddleware, updateUserPreferences);
userRouter.patch("/toggle-status/:id", authMiddleware, toggleUserStatus);
userRouter.patch("/toggle-premium/:id", authMiddleware, toggleUserPremiumStatus);
userRouter.delete("/deleteUser/:id", authMiddleware, deleteUser);

// Profile routes
userRouter.get("/profile", authMiddleware, getUserProfile);
userRouter.put("/profile", authMiddleware, updateUserProfile);
userRouter.put("/change-password", authMiddleware, changeUserPassword);

export default userRouter;
