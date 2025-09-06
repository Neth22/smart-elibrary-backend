import express from 'express';
import {
  createCheckoutSession,
  getSubscriptionStatus,
  cancelSubscription,
  handleStripeWebhook,
  verifyCheckoutSession
} from '../controllers/subscriptionController.js';
import authMiddleware from '../middleware/authMiddleware.js';

const router = express.Router();

// Protected routes (require authentication)
router.post('/create-checkout', authMiddleware, createCheckoutSession);
router.get('/status', authMiddleware, getSubscriptionStatus);
router.post('/cancel', authMiddleware, cancelSubscription);
router.get('/verify/:sessionId', authMiddleware, verifyCheckoutSession);

// Webhook route (no authentication needed - Stripe handles verification)
// Raw body middleware is already applied in main app for /api/subscription/webhook
router.post('/webhook', handleStripeWebhook);

export default router;