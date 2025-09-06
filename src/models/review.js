import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema({
  bookId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  rating: {
    type: Number,
    min: 1,
    max: 5,
    required: true
  },
  comment: {
    type: String,
    trim: true,
    maxlength: 2000,
    default: ''
  },
  likes: {
    type: Number,
    default: 0,
    min: 0
  },
  likedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  isEdited: {
    type: Boolean,
    default: false
  },
  editedAt: {
    type: Date
  },
  isReported: {
    type: Boolean,
    default: false
  },
  reportCount: {
    type: Number,
    default: 0
  },
  isApproved: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Compound index to ensure unique rating per user per book
reviewSchema.index(
  { bookId: 1, userId: 1 },
  { 
    unique: true,
    name: 'unique_user_book_rating'
  }
);

// Index for efficient queries
reviewSchema.index({ bookId: 1, createdAt: -1 });
reviewSchema.index({ userId: 1, createdAt: -1 });
reviewSchema.index({ bookId: 1, rating: -1 });

// Virtual for populated user data
reviewSchema.virtual('user', {
  ref: 'User',
  localField: 'userId',
  foreignField: '_id',
  justOne: true
});

// Virtual for populated book data
reviewSchema.virtual('book', {
  ref: 'Book',
  localField: 'bookId',
  foreignField: '_id',
  justOne: true
});

// Method to toggle like
reviewSchema.methods.toggleLike = function(userId) {
  const userIdString = userId.toString();
  const likedIndex = this.likedBy.findIndex(id => id.toString() === userIdString);
  
  if (likedIndex === -1) {
    // User hasn't liked, add like
    this.likedBy.push(userId);
    this.likes += 1;
  } else {
    // User has liked, remove like
    this.likedBy.splice(likedIndex, 1);
    this.likes -= 1;
  }
  
  return this.save();
};

// Static method to get book statistics
reviewSchema.statics.getBookStats = async function(bookId) {
  const stats = await this.aggregate([
    {
      $match: {
        bookId: new mongoose.Types.ObjectId(bookId),
        rating: { $exists: true, $ne: null }
      }
    },
    {
      $group: {
        _id: null,
        averageRating: { $avg: '$rating' },
        totalRatings: { $sum: 1 },
        ratingDistribution: {
          $push: '$rating'
        }
      }
    }
  ]);

  if (stats.length === 0) {
    return {
      averageRating: 0,
      totalRatings: 0,
      ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
    };
  }

  const result = stats[0];
  
  // Calculate rating distribution
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  result.ratingDistribution.forEach(rating => {
    distribution[rating] = (distribution[rating] || 0) + 1;
  });

  return {
    averageRating: Math.round(result.averageRating * 10) / 10, // Round to 1 decimal
    totalRatings: result.totalRatings,
    ratingDistribution: distribution
  };
};

// Static method to get existing review for update
reviewSchema.statics.getExistingReview = async function(userId, bookId) {
  return await this.findOne({ userId, bookId });
};

// Pre-save middleware
reviewSchema.pre('save', function(next) {
  // Set editedAt if this is an update
  if (this.isModified() && !this.isNew) {
    this.isEdited = true;
    this.editedAt = new Date();
  }
  
  next();
});

const Review = mongoose.model('Review', reviewSchema);

export default Review;