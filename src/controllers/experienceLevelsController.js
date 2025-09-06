import ExperienceLevels from "../models/experienceLevels.js";

export function addExperienceLevel(req, res) {
  const newExperienceLevelData = req.body;

  if (newExperienceLevelData.levelName) {
    newExperienceLevelData.levelName = newExperienceLevelData.levelName.trim();
  }

  const experienceLevel = new ExperienceLevels(newExperienceLevelData);

  experienceLevel
    .save()
    .then(() => {
      res.status(201).json({
        message: "New Experience Level Added !!!",
      });
    })
    .catch(() => {
      res.status(400).json({
        message: "There Was An Issue Adding The Experience Level !!!",
      });
    });
}

export function viewAllExperienceLevels(req, res) {
  ExperienceLevels.find({ isActive: true })
    .then((experienceLevels) => {
      res.status(200).json(experienceLevels);
    })
    .catch(() => {
      res.status(500).json({
        message: "Failed to retrieve experience levels",
      });
    });
}

export function viewExperienceLevel(req, res) {
  const experienceLevelId = req.params.id;

  ExperienceLevels.findById(experienceLevelId)
    .then((experienceLevel) => {
      if (!experienceLevel) {
        return res.status(404).json({
          message: "Experience Level Not Found !!!",
        });
      }

      res.json(experienceLevel);
    })
    .catch(() => {
      res.status(500).json({
        message: "Failed To Retrieve Experience Level !!!",
      });
    });
}

export function updateExperienceLevel(req, res) {
  const experienceLevelId = req.params.id;
  const updateExperienceLevelData = req.body;

  ExperienceLevels.findByIdAndUpdate(experienceLevelId, updateExperienceLevelData, { new: true })
    .then((experienceLevel) => {
      if (!experienceLevel) {
        return res.status(404).json({
          message: "Experience Level Not Found !!!",
        });
      }

      res.status(200).json({
        message: "Experience Level Updated Successfully !!!",
        experienceLevel: experienceLevel,
      });
    })
    .catch(() => {
      res.status(500).json({
        message: "Experience Level not updated !!!",
      });
    });
}

export function deleteExperienceLevel(req, res) {
  const experienceLevelId = req.params.id;

  ExperienceLevels.findByIdAndDelete(experienceLevelId)
    .then((deletedExperienceLevel) => {
      if (!deletedExperienceLevel) {
        return res.status(404).json({
          message: "Experience Level not found !!!",
        });
      }
      res.status(200).json({
        message: "Experience Level deleted successfully !!!",
      });
    })
    .catch(() => {
      res.status(500).json({
        message: "Experience Level not deleted !!!",
      });
    });
}