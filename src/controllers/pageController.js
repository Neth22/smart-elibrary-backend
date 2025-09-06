import jwt from 'jsonwebtoken';
import Books from '../models/books.js';
import User from '../models/user.js';

// Legacy endpoint - now redirects to PDF serving
export async function getPageImage(req, res) {
  try {
    const { fileGuid } = req.params;
    
    // Find the book
    const book = await Books.findOne({ 'pdfFile.fileGuid': fileGuid });
    if (!book || !book.pdfFile) {
      return res.status(404).json({ message: "Book not found" });
    }

    // Redirect to PDF serving endpoint
    const pdfUrl = `/api/books/pdf/${fileGuid}`;
    return res.status(302).json({ 
      message: "PDF to image conversion deprecated. Use direct PDF rendering.",
      pdfUrl: pdfUrl
    });

  } catch (error) {
    console.error("Error in legacy page image endpoint:", error);
    res.status(500).json({ 
      message: "Error accessing book",
      error: error.message
    });
  }
}

// Get book page count and metadata
export async function getBookMetadata(req, res) {
  try {
    const { fileGuid } = req.params;

    const book = await Books.findOne({ 'pdfFile.fileGuid': fileGuid })
      .populate('categoryId', 'categoryName')
      .populate('uploadedBy', 'userName email');

    if (!book) {
      return res.status(404).json({ message: "Book not found" });
    }

    // Check user authentication for premium status
    let isUserPremium = false;
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.SECRET_KEY);
        const user = await User.findById(decoded.id).select('isPremium premiumExpiry');
        if (user) {
          isUserPremium = user.isPremium || false;
          if (user.isPremium && user.premiumExpiry && new Date() > new Date(user.premiumExpiry)) {
            isUserPremium = false;
          }
        }
      } catch (tokenError) {
        // Invalid token, continue as guest
      }
    }

    const metadata = {
      bookId: book._id,
      title: book.title,
      author: book.author,
      totalPages: book.pages || 100,
      previewPages: book.previewPages || 15,
      isUserPremium,
      maxAllowedPage: isUserPremium ? book.pages : (book.previewPages || 15),
      category: book.categoryId?.categoryName || 'Unknown',
      description: book.description,
      language: book.language,
      publishedYear: book.publishedYear,
      isbn: book.isbn
    };

    res.json(metadata);

  } catch (error) {
    console.error("Error fetching book metadata:", error);
    res.status(500).json({ 
      message: "Error fetching book metadata",
      error: error.message
    });
  }
}

// Clear page cache for a specific book (admin only)
export async function clearBookCache(req, res) {
  try {
    const { fileGuid } = req.params;

    // Verify admin/counselor access
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      return res.status(401).json({ message: "Authentication required" });
    }

    const decoded = jwt.verify(token, process.env.SECRET_KEY);
    const user = await User.findById(decoded.id).select('role');
    
    if (!user || (user.role !== 'ADMIN' && user.role !== 'COUNSELOR')) {
      return res.status(403).json({ message: "Admin or counselor access required" });
    }

    // Clear cache files for this book
    const cacheFiles = fs.readdirSync(CACHE_DIR).filter(file => 
      file.startsWith(`${fileGuid}_page_`)
    );

    let deletedCount = 0;
    cacheFiles.forEach(file => {
      const filePath = path.join(CACHE_DIR, file);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
        deletedCount++;
      }
    });

    res.json({ 
      message: `Cache cleared for book`,
      deletedFiles: deletedCount 
    });

  } catch (error) {
    console.error("Error clearing cache:", error);
    res.status(500).json({ 
      message: "Error clearing cache",
      error: error.message
    });
  }
}