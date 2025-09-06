import express from 'express';
import {
  getDashboardStats,
  getSystemHealth,
  getUserAnalytics
} from '../controllers/dashboardController.js';
import authMiddleware from '../middleware/authMiddleware.js';

const dashboardRouter = express.Router();

// All dashboard routes require authentication and admin/counselor role
const requireAdminOrCounselor = (req, res, next) => {
  if (req.user.role !== 'ADMIN' && req.user.role !== 'COUNSELOR') {
    return res.status(403).json({
      success: false,
      message: "Access denied. Admin or Counselor role required."
    });
  }
  next();
};

// Dashboard statistics routes
dashboardRouter.get('/stats', authMiddleware, requireAdminOrCounselor, getDashboardStats);
dashboardRouter.get('/health', authMiddleware, requireAdminOrCounselor, getSystemHealth);
dashboardRouter.get('/analytics/users', authMiddleware, requireAdminOrCounselor, getUserAnalytics);

export default dashboardRouter;