import fs from 'fs';
import path from 'path';
import cron from 'node-cron';

const CACHE_DIR = path.join(process.cwd(), 'cache', 'page-images');
const MAX_CACHE_AGE_HOURS = 24 * 7; // 7 days
const MAX_CACHE_SIZE_MB = 500; // 500MB limit

// Clean old cache files
export function cleanOldCache() {
  try {
    if (!fs.existsSync(CACHE_DIR)) return;

    const files = fs.readdirSync(CACHE_DIR);
    const cutoffTime = Date.now() - (MAX_CACHE_AGE_HOURS * 60 * 60 * 1000);
    let deletedCount = 0;

    files.forEach(filename => {
      const filePath = path.join(CACHE_DIR, filename);
      const stats = fs.statSync(filePath);
      
      if (stats.mtime.getTime() < cutoffTime) {
        fs.unlinkSync(filePath);
        deletedCount++;
      }
    });

    console.log(`Cache cleanup: Deleted ${deletedCount} old cache files`);
    return deletedCount;
  } catch (error) {
    console.error('Error cleaning cache:', error);
    return 0;
  }
}

// Clean cache by size limit
export function cleanCacheBySize() {
  try {
    if (!fs.existsSync(CACHE_DIR)) return;

    const files = fs.readdirSync(CACHE_DIR);
    const fileStats = files.map(filename => {
      const filePath = path.join(CACHE_DIR, filename);
      const stats = fs.statSync(filePath);
      return {
        filename,
        filePath,
        size: stats.size,
        mtime: stats.mtime
      };
    });

    // Sort by modification time (oldest first)
    fileStats.sort((a, b) => a.mtime - b.mtime);

    let totalSize = fileStats.reduce((sum, file) => sum + file.size, 0);
    const maxSizeBytes = MAX_CACHE_SIZE_MB * 1024 * 1024;
    let deletedCount = 0;

    while (totalSize > maxSizeBytes && fileStats.length > 0) {
      const oldestFile = fileStats.shift();
      fs.unlinkSync(oldestFile.filePath);
      totalSize -= oldestFile.size;
      deletedCount++;
    }

    if (deletedCount > 0) {
      console.log(`Cache size cleanup: Deleted ${deletedCount} files to stay under ${MAX_CACHE_SIZE_MB}MB limit`);
    }

    return deletedCount;
  } catch (error) {
    console.error('Error cleaning cache by size:', error);
    return 0;
  }
}

// Get cache statistics
export function getCacheStats() {
  try {
    if (!fs.existsSync(CACHE_DIR)) {
      return {
        fileCount: 0,
        totalSizeMB: 0,
        oldestFile: null,
        newestFile: null
      };
    }

    const files = fs.readdirSync(CACHE_DIR);
    let totalSize = 0;
    let oldestTime = Infinity;
    let newestTime = 0;

    files.forEach(filename => {
      const filePath = path.join(CACHE_DIR, filename);
      const stats = fs.statSync(filePath);
      totalSize += stats.size;
      
      if (stats.mtime.getTime() < oldestTime) {
        oldestTime = stats.mtime.getTime();
      }
      if (stats.mtime.getTime() > newestTime) {
        newestTime = stats.mtime.getTime();
      }
    });

    return {
      fileCount: files.length,
      totalSizeMB: Math.round((totalSize / (1024 * 1024)) * 100) / 100,
      oldestFile: oldestTime === Infinity ? null : new Date(oldestTime),
      newestFile: newestTime === 0 ? null : new Date(newestTime)
    };
  } catch (error) {
    console.error('Error getting cache stats:', error);
    return { fileCount: 0, totalSizeMB: 0, oldestFile: null, newestFile: null };
  }
}

// Clear all cache
export function clearAllCache() {
  try {
    if (!fs.existsSync(CACHE_DIR)) return 0;

    const files = fs.readdirSync(CACHE_DIR);
    files.forEach(filename => {
      const filePath = path.join(CACHE_DIR, filename);
      fs.unlinkSync(filePath);
    });

    console.log(`Cleared all cache: Deleted ${files.length} files`);
    return files.length;
  } catch (error) {
    console.error('Error clearing all cache:', error);
    return 0;
  }
}

// Initialize automatic cache cleanup (runs daily at 2 AM)
export function initCacheScheduler() {
  // Clean old files daily at 2:00 AM
  cron.schedule('0 2 * * *', () => {
    console.log('Running scheduled cache cleanup...');
    cleanOldCache();
    cleanCacheBySize();
  });

  // Clean by size every 6 hours
  cron.schedule('0 */6 * * *', () => {
    cleanCacheBySize();
  });

  console.log('Cache cleanup scheduler initialized');
}