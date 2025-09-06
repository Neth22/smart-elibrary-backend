import express from "express";
import {
  getAllCounselors,
  createCounselor,
  updateCounselor,
  deleteCounselor,
  toggleCounselorStatus,
  getCounselorById
} from "../controllers/counselorController.js";
import authMiddleware from "../middleware/authMiddleware.js";

const counselorRouter = express.Router();

// Admin-only routes (require authentication and admin role)
counselorRouter.get("/", authMiddleware, getAllCounselors);
counselorRouter.post("/create", authMiddleware, createCounselor);
counselorRouter.get("/:id", authMiddleware, getCounselorById);
counselorRouter.put("/update/:id", authMiddleware, updateCounselor);
counselorRouter.patch("/toggle-status/:id", authMiddleware, toggleCounselorStatus);
counselorRouter.delete("/delete/:id", authMiddleware, deleteCounselor);

export default counselorRouter;