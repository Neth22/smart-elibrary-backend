import ReadingGoals from "../models/readingGoals.js";

export function addReadingGoal(req, res) {
  const newReadingGoalData = req.body;

  if (newReadingGoalData.goalName) {
    newReadingGoalData.goalName = newReadingGoalData.goalName.trim();
  }

  const readingGoal = new ReadingGoals(newReadingGoalData);

  readingGoal
    .save()
    .then(() => {
      res.status(201).json({
        message: "New Reading Goal Added !!!",
      });
    })
    .catch(() => {
      res.status(400).json({
        message: "There Was An Issue Adding The Reading Goal !!!",
      });
    });
}

export function viewAllReadingGoals(req, res) {
  ReadingGoals.find({ isActive: true })
    .then((readingGoals) => {
      res.status(200).json(readingGoals);
    })
    .catch(() => {
      res.status(500).json({
        message: "Failed to retrieve reading goals",
      });
    });
}

export function viewReadingGoal(req, res) {
  const readingGoalId = req.params.id;

  ReadingGoals.findById(readingGoalId)
    .then((readingGoal) => {
      if (!readingGoal) {
        return res.status(404).json({
          message: "Reading Goal Not Found !!!",
        });
      }

      res.json(readingGoal);
    })
    .catch(() => {
      res.status(500).json({
        message: "Failed To Retrieve Reading Goal !!!",
      });
    });
}

export function updateReadingGoal(req, res) {
  const readingGoalId = req.params.id;
  const updateReadingGoalData = req.body;

  ReadingGoals.findByIdAndUpdate(readingGoalId, updateReadingGoalData, { new: true })
    .then((readingGoal) => {
      if (!readingGoal) {
        return res.status(404).json({
          message: "Reading Goal Not Found !!!",
        });
      }

      res.status(200).json({
        message: "Reading Goal Updated Successfully !!!",
        readingGoal: readingGoal,
      });
    })
    .catch(() => {
      res.status(500).json({
        message: "Reading Goal not updated !!!",
      });
    });
}

export function deleteReadingGoal(req, res) {
  const readingGoalId = req.params.id;

  ReadingGoals.findByIdAndDelete(readingGoalId)
    .then((deletedReadingGoal) => {
      if (!deletedReadingGoal) {
        return res.status(404).json({
          message: "Reading Goal not found !!!",
        });
      }
      res.status(200).json({
        message: "Reading Goal deleted successfully !!!",
      });
    })
    .catch(() => {
      res.status(500).json({
        message: "Reading Goal not deleted !!!",
      });
    });
}