// Middleware to check if user has premium access
export const requirePremium = (req, res, next) => {
  try {
    // Check if user is authenticated first
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required"
      });
    }

    // Check if user has premium access
    if (!req.user.isPremium) {
      return res.status(403).json({
        success: false,
        message: "Premium subscription required to access this feature",
        requiresPremium: true
      });
    }

    next();
  } catch (error) {
    console.error("Premium middleware error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error in premium check",
      error: error.message
    });
  }
};

// Middleware to check if user has premium access for specific actions
export const checkPremiumForAction = (action) => {
  return (req, res, next) => {
    try {
      // Check if user is authenticated first
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Authentication required"
        });
      }

      // Check if user has premium access
      if (!req.user.isPremium) {
        return res.status(403).json({
          success: false,
          message: `Premium subscription required to ${action}`,
          requiresPremium: true,
          action: action
        });
      }

      next();
    } catch (error) {
      console.error("Premium action middleware error:", error);
      res.status(500).json({
        success: false,
        message: "Internal server error in premium check",
        error: error.message
      });
    }
  };
};

// Middleware that allows access but adds premium status to request
export const addPremiumStatus = (req, res, next) => {
  try {
    // Add premium status to request for conditional logic
    req.isPremium = req.user ? req.user.isPremium || false : false;
    req.premiumRequired = false; // Controllers can set this to true if needed
    
    next();
  } catch (error) {
    console.error("Premium status middleware error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error in premium status check",
      error: error.message
    });
  }
};