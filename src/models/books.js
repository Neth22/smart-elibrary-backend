import mongoose, { Schema } from "mongoose";
import Category from "./category.js";

const bookSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },

  author: {
    type: String,
    required: true,
    trim: true,
  },

  description: {
    type: String,
    trim: true,
  },

  isbn: {
    type: String,
    trim: true,
  },

  publishedYear: {
    type: Number,
  },

  language: {
    type: String,
    default: "English",
  },

  pages: {
    type: Number,
  },

  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Category",
    required: true,
  },

  // File storage with GUID references
  pdfFile: {
    filename: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      required: true,
    },
    fileGuid: {
      type: String,
      required: true,
      unique: true,
    },
    size: {
      type: Number,
      required: true,
    },
    mimeType: {
      type: String,
      required: true,
    }
  },

  coverImage: {
    filename: {
      type: String,
    },
    originalName: {
      type: String,
    },
    fileGuid: {
      type: String,
    },
    size: {
      type: Number,
    },
    mimeType: {
      type: String,
    }
  },

  // Access control
  isPremium: {
    type: Boolean,
    default: false, // false = free with 15-page preview, true = premium access required
  },

  previewPages: {
    type: Number,
    default: 15, // Number of pages free users can see
  },

  isActive: {
    type: Boolean,
    default: true,
  },

  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },

  emotionTags: [{
    type: String,
    enum: ['angry','disgust','fear','happy', 'neutral','sad', 'surprise'],
  }],

  // Statistics
  viewCount: {
    type: Number,
    default: 0,
  },

  downloadCount: {
    type: Number,
    default: 0,
  }

}, {
  timestamps: true // This adds createdAt and updatedAt automatically
});

const Books = mongoose.model("Books", bookSchema);
export default Books;
