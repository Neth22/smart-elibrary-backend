import express from "express";
import {
  addReadingGoal,
  deleteReadingGoal,
  updateReadingGoal,
  viewAllReadingGoals,
  viewReadingGoal,
} from "../controllers/readingGoalsController.js";

const readingGoalsRouter = express.Router();
readingGoalsRouter.post("/", addReadingGoal);
readingGoalsRouter.get("/view", viewAllReadingGoals);
readingGoalsRouter.get("/viewById/:id", viewReadingGoal);
readingGoalsRouter.put("/update/:id", updateReadingGoal);
readingGoalsRouter.delete("/delete/:id", deleteReadingGoal);

export default readingGoalsRouter;