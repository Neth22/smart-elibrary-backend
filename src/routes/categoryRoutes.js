import express from "express";
import {
  addCategory,
  deleteCategory,
  updateCategory,
  viewAllCategories,
  viewCategory,
} from "../controllers/categoryController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const categoryRouter = express.Router();

// Public routes
categoryRouter.get("/view", viewAllCategories);
categoryRouter.get("/viewById/:id", viewCategory);

// Protected routes (require authentication)
categoryRouter.post("/create", authMiddleware, addCategory);
categoryRouter.put("/update/:id", authMiddleware, updateCategory);
categoryRouter.delete("/delete/:id", authMiddleware, deleteCategory);

export default categoryRouter;
