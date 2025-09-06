import { StripeService } from '../services/stripeService.js';
import User from '../models/user.js';

export async function createCheckoutSession(req, res) {
  try {
    const user = req.user; // req.user is already the full user object from middleware
    const { priceId } = req.body;

    // Check if user is already premium
    if (user.isPremium) {
      return res.status(400).json({
        success: false,
        message: 'User already has an active premium subscription'
      });
    }

    const session = await StripeService.createCheckoutSession(user, priceId);

    res.json({
      success: true,
      checkoutUrl: session.url,
      sessionId: session.id
    });

  } catch (error) {
    console.error('Error creating checkout session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create checkout session',
      error: error.message
    });
  }
}

export async function getSubscriptionStatus(req, res) {
  try {
    const user = req.user; // req.user is already the full user object from middleware

    let subscriptions = [];
    if (user.stripeCustomerId) {
      try {
        subscriptions = await StripeService.getCustomerSubscriptions(user);
      } catch (stripeError) {
        console.error('Error fetching Stripe subscriptions:', stripeError);
      }
    }

    res.json({
      success: true,
      subscription: {
        isPremium: user.isPremium,
        premiumExpiry: user.premiumExpiry,
        hasStripeCustomer: !!user.stripeCustomerId,
        activeSubscriptions: subscriptions.length,
        subscriptions: subscriptions.map(sub => ({
          id: sub.id,
          status: sub.status,
          currentPeriodEnd: new Date(sub.current_period_end * 1000),
          cancelAtPeriodEnd: sub.cancel_at_period_end,
          canceledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000) : null
        }))
      }
    });

  } catch (error) {
    console.error('Error getting subscription status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to get subscription status',
      error: error.message
    });
  }
}

export async function cancelSubscription(req, res) {
  try {
    const user = req.user; // req.user is already the full user object from middleware
    const { subscriptionId } = req.body;

    if (!subscriptionId) {
      return res.status(400).json({
        success: false,
        message: 'Subscription ID is required'
      });
    }

    const subscription = await StripeService.cancelSubscription(subscriptionId);

    res.json({
      success: true,
      message: 'Subscription will be canceled at the end of the current billing period',
      subscription: {
        id: subscription.id,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodEnd: new Date(subscription.current_period_end * 1000)
      }
    });

  } catch (error) {
    console.error('Error canceling subscription:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to cancel subscription',
      error: error.message
    });
  }
}

export async function handleStripeWebhook(req, res) {
  try {
    const signature = req.headers['stripe-signature'];
    
    if (!signature) {
      return res.status(400).json({
        success: false,
        message: 'Missing Stripe signature'
      });
    }

    // Construct the event using raw body
    const event = StripeService.constructWebhookEvent(req.body, signature);

    console.log('Received Stripe webhook:', event.type);

    // Handle the event
    switch (event.type) {
      case 'customer.subscription.created':
        await StripeService.handleSubscriptionCreated(event.data.object);
        break;
      
      case 'customer.subscription.updated':
        await StripeService.handleSubscriptionUpdated(event.data.object);
        break;
      
      case 'customer.subscription.deleted':
        await StripeService.handleSubscriptionDeleted(event.data.object);
        break;
      
      case 'checkout.session.completed':
        // Handle successful checkout
        console.log('Checkout session completed:', event.data.object.id);
        break;
      
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    res.json({
      success: true,
      message: 'Webhook processed successfully'
    });

  } catch (error) {
    console.error('Webhook error:', error);
    res.status(400).json({
      success: false,
      message: 'Webhook processing failed',
      error: error.message
    });
  }
}

export async function verifyCheckoutSession(req, res) {
  try {
    const { sessionId } = req.params;
    const user = req.user; // req.user is already the full user object from middleware

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: 'Session ID is required'
      });
    }

    // Import Stripe directly for this specific check
    import('stripe').then(async (Stripe) => {
      const stripe = new Stripe.default(process.env.STRIPE_SECRET_KEY);
      
      try {
        const session = await stripe.checkout.sessions.retrieve(sessionId);
        
        if (session.metadata.userId !== user._id.toString()) {
          return res.status(403).json({
            success: false,
            message: 'Unauthorized access to checkout session'
          });
        }

        // If payment is completed, activate premium subscription in database
        if (session.payment_status === 'paid' && !user.isPremium) {
          // Set premium expiry to 1 month from now
          const premiumExpiry = new Date();
          premiumExpiry.setMonth(premiumExpiry.getMonth() + 1);
          
          await User.findByIdAndUpdate(user._id, {
            isPremium: true,
            premiumExpiry: premiumExpiry
          });
          
          console.log(`Premium activated for user ${user._id} until ${premiumExpiry}`);
        }

        res.json({
          success: true,
          session: {
            id: session.id,
            paymentStatus: session.payment_status,
            customerEmail: session.customer_details?.email,
            amountTotal: session.amount_total,
            currency: session.currency
          }
        });

      } catch (stripeError) {
        console.error('Error retrieving checkout session:', stripeError);
        res.status(500).json({
          success: false,
          message: 'Failed to verify checkout session'
        });
      }
    });

  } catch (error) {
    console.error('Error verifying checkout session:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify checkout session',
      error: error.message
    });
  }
}