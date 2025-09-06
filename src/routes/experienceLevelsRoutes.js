import express from "express";
import {
  addExperienceLevel,
  deleteExperienceLevel,
  updateExperienceLevel,
  viewAllExperienceLevels,
  viewExperienceLevel,
} from "../controllers/experienceLevelsController.js";

const experienceLevelsRouter = express.Router();
experienceLevelsRouter.post("/", addExperienceLevel);
experienceLevelsRouter.get("/view", viewAllExperienceLevels);
experienceLevelsRouter.get("/viewById/:id", viewExperienceLevel);
experienceLevelsRouter.put("/update/:id", updateExperienceLevel);
experienceLevelsRouter.delete("/delete/:id", deleteExperienceLevel);

export default experienceLevelsRouter;