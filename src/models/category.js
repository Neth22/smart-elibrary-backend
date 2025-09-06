import mongoose from "mongoose";

const categorySchema = new mongoose.Schema({
  categoryName: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },

  description: {
    type: String,
    default: "",
  },

  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true // This adds createdAt and updatedAt automatically
});

const Category = mongoose.model("Category", categorySchema);
export default Category;
