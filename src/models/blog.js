import mongoose from "mongoose";

const blogSchema = new mongoose.Schema(
  {
    // Core Blog Fields
    title: {
      type: String,
      required: [true, "Blog title is required"],
      trim: true,
      maxLength: [200, "Title cannot exceed 200 characters"]
    },
    content: {
      type: String,
      required: [true, "Blog content is required"]
    },
    excerpt: {
      type: String,
      required: [true, "Blog excerpt is required"],
      trim: true,
      maxLength: [500, "Excerpt cannot exceed 500 characters"]
    },
    slug: {
      type: String,
      unique: true,
      trim: true,
      lowercase: true
    },
    category: {
      type: String,
      required: [true, "Blog category is required"],
      enum: {
        values: ["Technology", "Psychology", "Lifestyle", "Accessibility", "Community", "Environment", "Education", "Health"],
        message: "Invalid category selected"
      }
    },
    tags: [{
      type: String,
      trim: true
    }],
    featured: {
      type: Boolean,
      default: false
    },

    // Author/Metadata Fields
    author: {
      type: String,
      required: [true, "Author name is required"],
      trim: true
    },
    authorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Author ID is required"]
    },
    readTime: {
      type: String,
      default: "5 min read"
    },
    publishedAt: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: {
        values: ["draft", "published", "archived"],
        message: "Status must be draft, published, or archived"
      },
      default: "draft"
    },

    // Media Fields
    featuredImage: {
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
    imageAlt: {
      type: String,
      default: ""
    },

    // Engagement Fields
    views: {
      type: Number,
      default: 0,
      min: 0
    },
    likes: {
      type: Number,
      default: 0,
      min: 0
    },

    // System Fields
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Creator ID is required"]
    }
  },
  {
    timestamps: true, // This adds createdAt and updatedAt automatically
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Index for better performance
blogSchema.index({ status: 1, publishedAt: -1 });
blogSchema.index({ category: 1 });
blogSchema.index({ featured: 1, status: 1 });
blogSchema.index({ createdBy: 1 });

// Virtual for formatted publish date
blogSchema.virtual('formattedPublishedAt').get(function() {
  if (this.publishedAt) {
    return this.publishedAt.toLocaleDateString();
  }
  return null;
});

// Pre-save middleware to generate slug from title
blogSchema.pre('save', function(next) {
  if (this.isModified('title') || !this.slug) {
    this.slug = this.title
      .toLowerCase()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/\s+/g, '-') // Replace spaces with hyphens
      .replace(/--+/g, '-') // Replace multiple hyphens with single
      .trim();
  }
  
  // Set authorId to createdBy if not set
  if (!this.authorId && this.createdBy) {
    this.authorId = this.createdBy;
  }
  
  next();
});

// Pre-save middleware to set publishedAt when status changes to published
blogSchema.pre('save', function(next) {
  if (this.isModified('status') && this.status === 'published' && !this.publishedAt) {
    this.publishedAt = new Date();
  }
  next();
});

// Pre-save middleware to calculate read time based on content length
blogSchema.pre('save', function(next) {
  if (this.isModified('content')) {
    const wordsPerMinute = 200; // Average reading speed
    const wordCount = this.content.split(/\s+/).length;
    const readTimeMinutes = Math.ceil(wordCount / wordsPerMinute);
    this.readTime = `${readTimeMinutes} min read`;
  }
  next();
});

// Static method to get published blogs
blogSchema.statics.getPublished = function() {
  return this.find({ 
    status: 'published',
    publishedAt: { $lte: new Date() }
  }).populate('createdBy', 'userName email');
};

// Static method to get featured blogs
blogSchema.statics.getFeatured = function() {
  return this.find({ 
    status: 'published',
    featured: true,
    publishedAt: { $lte: new Date() }
  }).populate('createdBy', 'userName email');
};

// Instance method to increment views
blogSchema.methods.incrementViews = function() {
  this.views += 1;
  return this.save();
};

// Instance method to toggle like
blogSchema.methods.toggleLike = function() {
  this.likes += 1;
  return this.save();
};

const Blog = mongoose.model("Blog", blogSchema);

export default Blog;