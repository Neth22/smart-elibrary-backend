import Stripe from 'stripe';
import User from '../models/user.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

export class StripeService {
  
  static async createStripeCustomer(userData) {
    try {
      const customer = await stripe.customers.create({
        email: userData.email,
        name: userData.userName,
        metadata: {
          userId: userData._id.toString(),
          nic: userData.nic,
          phoneNumber: userData.phoneNumber
        }
      });
      
      return customer;
    } catch (error) {
      console.error('Error creating Stripe customer:', error);
      throw new Error('Failed to create Stripe customer');
    }
  }

  static async findOrCreateCustomer(user) {
    try {
      // If user already has a Stripe customer ID, return it
      if (user.stripeCustomerId) {
        const customer = await stripe.customers.retrieve(user.stripeCustomerId);
        return customer;
      }

      // Check if customer exists by email
      const existingCustomers = await stripe.customers.list({
        email: user.email,
        limit: 1
      });

      if (existingCustomers.data.length > 0) {
        // Customer exists, update user with Stripe customer ID
        const customer = existingCustomers.data[0];
        await User.findByIdAndUpdate(user._id, {
          stripeCustomerId: customer.id
        });
        return customer;
      }

      // Create new customer
      const customer = await this.createStripeCustomer(user);
      
      // Update user with Stripe customer ID
      await User.findByIdAndUpdate(user._id, {
        stripeCustomerId: customer.id
      });

      return customer;
    } catch (error) {
      console.error('Error finding/creating customer:', error);
      throw new Error('Failed to manage Stripe customer');
    }
  }

  static async createCheckoutSession(user, priceId = null) {
    try {
      const customer = await this.findOrCreateCustomer(user);
      
      // Use the price ID from env if no specific price ID is provided
      const finalPriceId = priceId || process.env.STRIPE_PRICE_ID;
      
      const session = await stripe.checkout.sessions.create({
        customer: customer.id,
        payment_method_types: ['card'],
        line_items: [
          {
            price: finalPriceId,
            quantity: 1,
          },
        ],
        mode: 'subscription',
        success_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/subscription/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5173'}/subscription?canceled=true`,
        metadata: {
          userId: user._id.toString(),
        },
      });

      return session;
    } catch (error) {
      console.error('Error creating checkout session:', error);
      throw new Error('Failed to create checkout session');
    }
  }

  static async handleSubscriptionCreated(subscription) {
    try {
      const customerId = subscription.customer;
      const user = await User.findOne({ stripeCustomerId: customerId });
      
      if (!user) {
        console.error('User not found for customer:', customerId);
        return;
      }

      // Calculate premium expiry date
      const currentPeriodEnd = new Date(subscription.current_period_end * 1000);
      
      // Update user to premium
      await User.findByIdAndUpdate(user._id, {
        isPremium: true,
        premiumExpiry: currentPeriodEnd
      });

      console.log(`User ${user._id} upgraded to premium until ${currentPeriodEnd}`);
    } catch (error) {
      console.error('Error handling subscription created:', error);
    }
  }

  static async handleSubscriptionUpdated(subscription) {
    try {
      const customerId = subscription.customer;
      const user = await User.findOne({ stripeCustomerId: customerId });
      
      if (!user) {
        console.error('User not found for customer:', customerId);
        return;
      }

      // Update premium expiry date
      const currentPeriodEnd = new Date(subscription.current_period_end * 1000);
      
      await User.findByIdAndUpdate(user._id, {
        isPremium: subscription.status === 'active',
        premiumExpiry: currentPeriodEnd
      });

      console.log(`User ${user._id} subscription updated - Status: ${subscription.status}, Expires: ${currentPeriodEnd}`);
    } catch (error) {
      console.error('Error handling subscription updated:', error);
    }
  }

  static async handleSubscriptionDeleted(subscription) {
    try {
      const customerId = subscription.customer;
      const user = await User.findOne({ stripeCustomerId: customerId });
      
      if (!user) {
        console.error('User not found for customer:', customerId);
        return;
      }

      // Remove premium status
      await User.findByIdAndUpdate(user._id, {
        isPremium: false,
        premiumExpiry: null
      });

      console.log(`User ${user._id} premium subscription canceled`);
    } catch (error) {
      console.error('Error handling subscription deleted:', error);
    }
  }

  static async getCustomerSubscriptions(user) {
    try {
      const customer = await this.findOrCreateCustomer(user);
      
      const subscriptions = await stripe.subscriptions.list({
        customer: customer.id,
        status: 'active',
        limit: 10
      });

      return subscriptions.data;
    } catch (error) {
      console.error('Error getting customer subscriptions:', error);
      throw new Error('Failed to get subscriptions');
    }
  }

  static async cancelSubscription(subscriptionId) {
    try {
      const subscription = await stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: true
      });

      return subscription;
    } catch (error) {
      console.error('Error canceling subscription:', error);
      throw new Error('Failed to cancel subscription');
    }
  }

  static async constructWebhookEvent(body, signature) {
    try {
      const event = stripe.webhooks.constructEvent(
        body,
        signature,
        process.env.STRIPE_WEBHOOK_SECRET
      );
      return event;
    } catch (error) {
      console.error('Webhook signature verification failed:', error);
      throw new Error('Webhook signature verification failed');
    }
  }
}