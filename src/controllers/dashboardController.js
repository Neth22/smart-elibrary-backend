import User from '../models/user.js';
import Book from '../models/books.js';
import Review from '../models/review.js';
import mongoose from 'mongoose';

// Get dashboard overview statistics
export const getDashboardStats = async (req, res) => {
  try {
    // Get current date for recent activity calculations
    const now = new Date();
    const today = new Date(now.setHours(0, 0, 0, 0));
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(today.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Parallel aggregation for better performance
    const [
      totalUsers,
      activeUsersToday,
      premiumUsers,
      totalCounselors,
      activeCounselors,
      totalBooks,
      totalReviews,
      averageRating,
      recentUsers,
      userGrowthStats,
      bookStats,
      reviewStats,
      genreDistribution
    ] = await Promise.all([
      // Total users count
      User.countDocuments({ role: 'USER' }),
      
      // Active users today (users who logged in today)
      User.countDocuments({ 
        role: 'USER',
        lastLoginAt: { $gte: today }
      }),
      
      // Premium users count
      User.countDocuments({ 
        role: 'USER',
        isPremium: true,
        $or: [
          { premiumExpiry: null },
          { premiumExpiry: { $gt: new Date() } }
        ]
      }),
      
      // Total counselors
      User.countDocuments({ role: 'COUNSELOR' }),
      
      // Active counselors (active account status)
      User.countDocuments({ 
        role: 'COUNSELOR',
        isActive: true 
      }),
      
      // Total books
      Book.countDocuments(),
      
      // Total reviews
      Review.countDocuments(),
      
      // Average book rating across all books
      Review.aggregate([
        {
          $group: {
            _id: null,
            averageRating: { $avg: '$rating' }
          }
        }
      ]),
      
      // Recent user registrations (last 5)
      User.find({ role: 'USER' })
        .select('userName email createdAt isPremium')
        .sort({ createdAt: -1 })
        .limit(5),
      
      // User growth statistics
      User.aggregate([
        {
          $match: { role: 'USER' }
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$createdAt"
              }
            },
            count: { $sum: 1 }
          }
        },
        {
          $sort: { "_id": -1 }
        },
        {
          $limit: 30
        }
      ]),
      
      // Book statistics by category
      Book.aggregate([
        {
          $lookup: {
            from: 'categories',
            localField: 'category',
            foreignField: '_id',
            as: 'categoryInfo'
          }
        },
        {
          $group: {
            _id: '$categoryInfo.categoryName',
            count: { $sum: 1 }
          }
        }
      ]),
      
      // Review statistics
      Review.aggregate([
        {
          $group: {
            _id: {
              rating: '$rating'
            },
            count: { $sum: 1 }
          }
        },
        {
          $sort: { '_id.rating': 1 }
        }
      ]),
      
      // Genre preference distribution
      User.aggregate([
        {
          $match: { 
            role: 'USER',
            'preferences.selectedGenres': { $exists: true, $ne: [] }
          }
        },
        {
          $unwind: '$preferences.selectedGenres'
        },
        {
          $group: {
            _id: '$preferences.selectedGenres',
            count: { $sum: 1 }
          }
        },
        {
          $sort: { count: -1 }
        },
        {
          $limit: 10
        }
      ])
    ]);

    // Calculate growth percentages
    const usersThisWeek = await User.countDocuments({ 
      role: 'USER',
      createdAt: { $gte: weekAgo } 
    });
    const usersLastWeek = await User.countDocuments({ 
      role: 'USER',
      createdAt: { 
        $gte: new Date(weekAgo.getTime() - 7 * 24 * 60 * 60 * 1000),
        $lt: weekAgo 
      } 
    });

    const userGrowthPercentage = usersLastWeek > 0 
      ? ((usersThisWeek - usersLastWeek) / usersLastWeek * 100).toFixed(1)
      : usersThisWeek > 0 ? 100 : 0;

    // Format response data
    const dashboardData = {
      overview: {
        totalUsers,
        activeUsersToday,
        premiumUsers,
        totalCounselors,
        activeCounselors,
        totalBooks,
        totalReviews,
        averageRating: averageRating.length > 0 ? Math.round(averageRating[0].averageRating * 10) / 10 : 0
      },
      growth: {
        userGrowthPercentage: parseFloat(userGrowthPercentage),
        newUsersThisWeek: usersThisWeek,
        userGrowthStats: userGrowthStats.reverse() // Most recent first
      },
      activity: {
        recentUsers: recentUsers.map(user => ({
          id: user._id,
          name: user.userName,
          email: user.email,
          joinDate: user.createdAt,
          isPremium: user.isPremium
        }))
      },
      analytics: {
        booksByCategory: bookStats,
        reviewDistribution: reviewStats.reduce((acc, item) => {
          acc[item._id.rating] = item.count;
          return acc;
        }, {}),
        topGenres: genreDistribution
      }
    };

    res.status(200).json({
      success: true,
      message: "Dashboard statistics retrieved successfully",
      data: dashboardData
    });

  } catch (error) {
    console.error("Dashboard stats error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving dashboard statistics",
      error: error.message
    });
  }
};

// Get system health status
export const getSystemHealth = async (req, res) => {
  try {
    const healthChecks = {
      database: 'unknown',
      api: 'running',
      authentication: 'online',
      storage: 'unknown'
    };

    // Database health check
    try {
      await mongoose.connection.db.admin().ping();
      healthChecks.database = 'connected';
    } catch (error) {
      healthChecks.database = 'error';
    }

    // Storage check (simplified - check if we can access user count)
    try {
      const userCount = await User.countDocuments();
      const totalSpace = 100; // Simplified - in real app, check actual disk space
      const usedSpace = Math.min(Math.floor(userCount / 100 * 75), 90); // Simulated usage
      healthChecks.storage = {
        status: usedSpace > 80 ? 'warning' : 'healthy',
        usage: `${usedSpace}%`,
        usedPercentage: usedSpace
      };
    } catch (error) {
      healthChecks.storage = { status: 'error', usage: 'N/A' };
    }

    res.status(200).json({
      success: true,
      message: "System health status retrieved successfully", 
      data: { health: healthChecks }
    });

  } catch (error) {
    console.error("System health error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while checking system health",
      error: error.message
    });
  }
};

// Get user activity analytics
export const getUserAnalytics = async (req, res) => {
  try {
    const { period = '7d' } = req.query;
    
    let dateFilter;
    const now = new Date();
    
    switch (period) {
      case '24h':
        dateFilter = new Date(now.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case '30d':
        dateFilter = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      default:
        dateFilter = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    }

    const [
      registrationTrend,
      activeUsersTrend,
      premiumConversions,
      usersByRole
    ] = await Promise.all([
      // Registration trend
      User.aggregate([
        {
          $match: { 
            createdAt: { $gte: dateFilter },
            role: 'USER'
          }
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: period === '24h' ? "%H:00" : "%Y-%m-%d",
                date: "$createdAt"
              }
            },
            registrations: { $sum: 1 }
          }
        },
        {
          $sort: { "_id": 1 }
        }
      ]),
      
      // Active users trend (users with recent login)
      User.aggregate([
        {
          $match: {
            lastLoginAt: { $gte: dateFilter },
            role: 'USER'
          }
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: period === '24h' ? "%H:00" : "%Y-%m-%d", 
                date: "$lastLoginAt"
              }
            },
            activeUsers: { $sum: 1 }
          }
        },
        {
          $sort: { "_id": 1 }
        }
      ]),
      
      // Premium conversions
      User.aggregate([
        {
          $match: {
            role: 'USER',
            isPremium: true,
            updatedAt: { $gte: dateFilter }
          }
        },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m-%d",
                date: "$updatedAt"
              }
            },
            conversions: { $sum: 1 }
          }
        },
        {
          $sort: { "_id": 1 }
        }
      ]),
      
      // Users by role distribution
      User.aggregate([
        {
          $group: {
            _id: '$role',
            count: { $sum: 1 }
          }
        }
      ])
    ]);

    res.status(200).json({
      success: true,
      message: "User analytics retrieved successfully",
      data: {
        registrationTrend,
        activeUsersTrend, 
        premiumConversions,
        usersByRole,
        period
      }
    });

  } catch (error) {
    console.error("User analytics error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving user analytics",
      error: error.message
    });
  }
};