import express from 'express';
import {
  getBookReviews,
  addReview,
  updateReview,
  deleteReview,
  toggleLike,
  getUserReviews,
  getBookStats
} from '../controllers/reviewController.js';
import authMiddleware from '../middleware/authMiddleware.js';
import { addPremiumStatus } from '../middleware/premiumMiddleware.js';

const reviewRouter = express.Router();

// Public routes (no authentication required)
reviewRouter.get('/book/:bookId', getBookReviews); // Get all reviews for a book
reviewRouter.get('/book/:bookId/stats', getBookStats); // Get book rating statistics

// Protected routes (require authentication)
// Note: Premium checks are handled in the controller based on the action
reviewRouter.post('/book/:bookId', authMiddleware, addPremiumStatus, addReview); // Add review
reviewRouter.put('/:reviewId', authMiddleware, addPremiumStatus, updateReview); // Update review
reviewRouter.delete('/:reviewId', authMiddleware, deleteReview); // Delete review
reviewRouter.post('/:reviewId/like', authMiddleware, toggleLike); // Toggle like on review

// User-specific routes
reviewRouter.get('/user/my-reviews', authMiddleware, getUserReviews); // Get current user's reviews

export default reviewRouter;