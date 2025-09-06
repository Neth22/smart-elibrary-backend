import express from 'express';
import { getPageImage, getBookMetadata, clearBookCache } from '../controllers/pageController.js';
import { getCacheStats, clearAllCache, cleanOldCache, cleanCacheBySize } from '../utils/cacheManager.js';
import jwt from 'jsonwebtoken';
import User from '../models/user.js';

const router = express.Router();

// Middleware to check admin access
async function requireAdmin(req, res, next) {
  try {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    const user = await User.findById(decoded.id).select('role');
    
    if (!user || (user.role !== 'ADMIN' && user.role !== 'COUNSELOR')) {
      return res.status(403).json({ message: "Admin or counselor access required" });
    }

    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid authentication" });
  }
}

// Get page as image
router.get('/image/:fileGuid/:pageNumber', getPageImage);

// Get book metadata
router.get('/metadata/:fileGuid', getBookMetadata);

// Cache management routes (admin only)
router.get('/cache/stats', requireAdmin, (req, res) => {
  const stats = getCacheStats();
  res.json(stats);
});

router.delete('/cache/all', requireAdmin, (req, res) => {
  const deletedCount = clearAllCache();
  res.json({ 
    message: `Cleared all cache`,
    deletedFiles: deletedCount 
  });
});

router.delete('/cache/old', requireAdmin, (req, res) => {
  const deletedCount = cleanOldCache();
  res.json({ 
    message: `Cleaned old cache files`,
    deletedFiles: deletedCount 
  });
});

router.delete('/cache/size', requireAdmin, (req, res) => {
  const deletedCount = cleanCacheBySize();
  res.json({ 
    message: `Cleaned cache by size limit`,
    deletedFiles: deletedCount 
  });
});

// Clear book-specific cache (admin only)
router.delete('/cache/:fileGuid', clearBookCache);

export default router;