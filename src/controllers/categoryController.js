import Category from "../models/category.js";

export function addCategory(req, res) {
  const newCategoryData = req.body;

  if (newCategoryData.categoryName) {
    newCategoryData.categoryName = newCategoryData.categoryName.trim();
  }

  const category = new Category(newCategoryData);

  category
    .save()
    .then((savedCategory) => {
      res.status(201).json({
        message: "New Category Added Successfully!",
        category: savedCategory
      });
    })
    .catch((error) => {
      console.error('Error creating category:', error);
      res.status(400).json({
        message: error.message || "There was an issue adding the category",
      });
    });
}

export function viewAllCategories(req, res) {
  Category.find()
    .sort({ createdAt: -1 })
    .then((categories) => {
      res.status(200).json(categories);
    })
    .catch((error) => {
      console.error('Error fetching categories:', error);
      res.status(500).json({
        message: "Failed to retrieve categories",
        error: error.message
      });
    });
}

export function viewCategory(req, res) {
  const categoryId = req.params.id;

  Category.findById(categoryId)
    .then((category) => {
      if (!category) {
        return res.status(404).json({
          message: "Category Not Found !!!",
        });
      }

      res.json(category);
    })

    .catch(() => {
      res.status(500).json({
        message: "Failed To Retrieve Category !!!",
      });
    });
}

export function updateCategory(req, res) {
  const categoryId = req.params.id;
  const updateCategoryData = req.body;

  Category.findByIdAndUpdate(categoryId, updateCategoryData, { new: true })
    .then((category) => {
      if (!category) {
        return res.status(404).json({
          message: "Category Not Found !!!",
        });
      }

      res.status(200).json({
        message: "Category Updated Successfully !!!",
        category: category,
      });
    })

    .catch(() => {
      res.status(500).json({
        message: "Category not updated !!!",
      });
    });
}

export function deleteCategory(req, res) {
  const categoryId = req.params.id;

  Category.findByIdAndDelete(categoryId)
    .then((deletedCategory) => {
      if (!deletedCategory) {
        return res.status(404).json({
          message: "Category not found",
        });
      }
      res.status(200).json({
        message: "Category deleted successfully",
        category: deletedCategory
      });
    })
    .catch((error) => {
      console.error('Error deleting category:', error);
      res.status(500).json({
        message: "Failed to delete category",
        error: error.message
      });
    });
}