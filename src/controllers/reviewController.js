import Review from '../models/review.js';
import Book from '../models/books.js';

// Get all reviews for a book
export const getBookReviews = async (req, res) => {
  try {
    const { bookId } = req.params;
    const {
      page = 1,
      limit = 10,
      type = 'all', // 'all', 'ratings', 'comments'
      sortBy = 'newest' // 'newest', 'oldest', 'rating_high', 'rating_low', 'most_liked'
    } = req.query;

    // Build filter
    const filter = { bookId };
    
    if (type !== 'all') {
      if (type === 'ratings') {
        filter.$or = [{ type: 'rating' }, { type: 'both' }];
      } else if (type === 'comments') {
        filter.$or = [{ type: 'comment' }, { type: 'both' }];
      }
    }

    // Build sort
    let sort = {};
    switch (sortBy) {
      case 'oldest':
        sort = { createdAt: 1 };
        break;
      case 'rating_high':
        sort = { rating: -1, createdAt: -1 };
        break;
      case 'rating_low':
        sort = { rating: 1, createdAt: -1 };
        break;
      case 'most_liked':
        sort = { likes: -1, createdAt: -1 };
        break;
      default: // newest
        sort = { createdAt: -1 };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get reviews with populated user data
    const reviews = await Review.find(filter)
      .populate('userId', 'userName email isPremium role')
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count
    const totalReviews = await Review.countDocuments(filter);
    const totalPages = Math.ceil(totalReviews / parseInt(limit));

    // Get book statistics
    const bookStats = await Review.getBookStats(bookId);

    res.status(200).json({
      success: true,
      message: "Reviews retrieved successfully",
      data: {
        reviews,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalReviews,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        },
        bookStats
      }
    });
  } catch (error) {
    console.error("Get book reviews error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving reviews",
      error: error.message
    });
  }
};

// Add or update a review
export const addReview = async (req, res) => {
  try {
    const { bookId } = req.params;
    const { rating, comment = '' } = req.body;
    const userId = req.user.id;

    // Validate input - rating is now mandatory
    if (!rating) {
      return res.status(400).json({
        success: false,
        message: "Rating is required"
      });
    }

    // Check if rating is valid
    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5"
      });
    }

    // Check if book exists
    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: "Book not found"
      });
    }

    // Check if user is premium
    if (!req.user.isPremium) {
      return res.status(403).json({
        success: false,
        message: "Premium subscription required to rate books",
        requiresPremium: true
      });
    }

    // Check if user already has a review for this book
    const existingReview = await Review.getExistingReview(userId, bookId);

    let savedReview;
    
    if (existingReview) {
      // Update existing review
      existingReview.rating = rating;
      existingReview.comment = comment.trim();
      savedReview = await existingReview.save();
    } else {
      // Create new review
      const reviewData = {
        bookId,
        userId,
        rating,
        comment: comment.trim()
      };

      const review = new Review(reviewData);
      savedReview = await review.save();
    }

    // Populate user data for response
    await savedReview.populate('userId', 'userName email isPremium role');

    res.status(existingReview ? 200 : 201).json({
      success: true,
      message: existingReview ? "Review updated successfully" : "Review added successfully",
      data: { review: savedReview }
    });
  } catch (error) {
    console.error("Add/update review error:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error while processing review",
      error: error.message
    });
  }
};

// Update a review
export const updateReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user.id;

    // Find the review
    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found"
      });
    }

    // Check if user owns the review
    if (review.userId.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own reviews"
      });
    }

    // Validate input
    if (!rating && !comment?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Either rating or comment is required"
      });
    }

    // Check if rating is valid
    if (rating && (rating < 1 || rating > 5)) {
      return res.status(400).json({
        success: false,
        message: "Rating must be between 1 and 5"
      });
    }

    // Check premium requirements
    if (rating && !req.user.isPremium) {
      return res.status(403).json({
        success: false,
        message: "Premium subscription required to rate books",
        requiresPremium: true
      });
    }

    if (comment?.trim() && !req.user.isPremium) {
      return res.status(403).json({
        success: false,
        message: "Premium subscription required to comment on books",
        requiresPremium: true
      });
    }

    // Update review
    const updateData = {};
    if (rating) updateData.rating = rating;
    if (comment?.trim()) updateData.comment = comment.trim();
    if (!comment?.trim()) updateData.comment = undefined;

    const updatedReview = await Review.findByIdAndUpdate(
      reviewId,
      updateData,
      { new: true, runValidators: true }
    ).populate('userId', 'userName email isPremium role');

    res.status(200).json({
      success: true,
      message: "Review updated successfully",
      data: { review: updatedReview }
    });
  } catch (error) {
    console.error("Update review error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while updating review",
      error: error.message
    });
  }
};

// Delete a review
export const deleteReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.id;

    // Find the review
    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found"
      });
    }

    // Check if user owns the review or is admin
    if (review.userId.toString() !== userId.toString() && req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: "You can only delete your own reviews"
      });
    }

    await Review.findByIdAndDelete(reviewId);

    res.status(200).json({
      success: true,
      message: "Review deleted successfully"
    });
  } catch (error) {
    console.error("Delete review error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while deleting review",
      error: error.message
    });
  }
};

// Toggle like on a review
export const toggleLike = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.id;

    const review = await Review.findById(reviewId);
    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Review not found"
      });
    }

    await review.toggleLike(userId);
    await review.populate('userId', 'userName email isPremium role');

    res.status(200).json({
      success: true,
      message: "Like toggled successfully",
      data: { review }
    });
  } catch (error) {
    console.error("Toggle like error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while toggling like",
      error: error.message
    });
  }
};

// Get user's reviews
export const getUserReviews = async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      page = 1,
      limit = 10,
      type = 'all'
    } = req.query;

    // Build filter
    const filter = { userId };
    
    if (type !== 'all') {
      if (type === 'ratings') {
        filter.$or = [{ type: 'rating' }, { type: 'both' }];
      } else if (type === 'comments') {
        filter.$or = [{ type: 'comment' }, { type: 'both' }];
      }
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const reviews = await Review.find(filter)
      .populate('bookId', 'title author category featuredImage')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalReviews = await Review.countDocuments(filter);
    const totalPages = Math.ceil(totalReviews / parseInt(limit));

    res.status(200).json({
      success: true,
      message: "User reviews retrieved successfully",
      data: {
        reviews,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalReviews,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });
  } catch (error) {
    console.error("Get user reviews error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving user reviews",
      error: error.message
    });
  }
};

// Get book rating statistics
export const getBookStats = async (req, res) => {
  try {
    const { bookId } = req.params;

    const stats = await Review.getBookStats(bookId);

    res.status(200).json({
      success: true,
      message: "Book statistics retrieved successfully",
      data: { stats }
    });
  } catch (error) {
    console.error("Get book stats error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving book statistics",
      error: error.message
    });
  }
};