import Books from "../models/books.js";
import User from "../models/user.js";
import jwt from "jsonwebtoken";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Get all books with search, filtering, and pagination
export async function viewAllBooks(req, res) {
  try {
    const {
      search,
      category,
      author,
      language,
      isPremium,
      isActive = "true",
      sortBy = "newest",
      page = 1,
      limit = 10,
      trending = false,
    } = req.query;

    // Handle both category and category[] parameters
    const categoryParam = category || req.query["category[]"];

    // Build search query
    const query = {};

    // Active filter (default to active books only)
    if (isActive !== "all") {
      query.isActive = isActive === "true";
    }

    // Search across title, author, and description
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), "i");
      query.$or = [
        { title: searchRegex },
        { author: searchRegex },
        { description: searchRegex },
      ];
    }

    // Category filter - handle both single and multiple categories
    if (categoryParam && categoryParam !== "all") {
      if (Array.isArray(categoryParam)) {
        query.categoryId = { $in: categoryParam };
      } else {
        query.categoryId = categoryParam;
      }
    }

    // Author filter
    if (author && author.trim()) {
      query.author = new RegExp(author.trim(), "i");
    }

    // Language filter
    if (language && language !== "all") {
      query.language = language;
    }

    // Premium filter
    if (isPremium !== undefined && isPremium !== "all") {
      query.isPremium = isPremium === "true";
    }

    // Build sort query
    let sortQuery = {};
    switch (sortBy) {
      case "newest":
        sortQuery = { createdAt: -1 };
        break;
      case "oldest":
        sortQuery = { createdAt: 1 };
        break;
      case "title":
        sortQuery = { title: 1 };
        break;
      case "author":
        sortQuery = { author: 1 };
        break;
      case "popular":
        sortQuery = { viewCount: -1, downloadCount: -1 };
        break;
      case "trending":
        // Trending books: high activity in last 30 days
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        query.updatedAt = { $gte: thirtyDaysAgo };
        sortQuery = { viewCount: -1, createdAt: -1 };
        break;
      default:
        sortQuery = { createdAt: -1 };
    }

    // Handle trending request
    if (trending === "true") {
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      query.updatedAt = { $gte: thirtyDaysAgo };
      sortQuery = { viewCount: -1, downloadCount: -1, createdAt: -1 };
    }

    // Pagination
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const skip = (pageNumber - 1) * limitNumber;

    // Execute query with pagination
    const [books, totalCount] = await Promise.all([
      Books.find(query)
        .populate("categoryId", "categoryName")
        .populate("uploadedBy", "userName email")
        .sort(sortQuery)
        .skip(skip)
        .limit(limitNumber),
      Books.countDocuments(query),
    ]);

    // Calculate pagination info
    const totalPages = Math.ceil(totalCount / limitNumber);
    const hasNextPage = pageNumber < totalPages;
    const hasPrevPage = pageNumber > 1;

    res.status(200).json({
      books,
      pagination: {
        currentPage: pageNumber,
        totalPages,
        totalCount,
        hasNextPage,
        hasPrevPage,
        limit: limitNumber,
      },
    });
  } catch (error) {
    console.error("Error fetching books:", error);
    res.status(500).json({
      message: "Failed to retrieve books.",
      error: error.message,
    });
  }
}

// Add new book with file uploads
export async function addBook(req, res) {
  try {
    const {
      title,
      author,
      description,
      isbn,
      publishedYear,
      language,
      pages,
      categoryId,
      isPremium,
      previewPages,
      isActive,
      emotionTags,
    } = req.body;

    // Check if PDF file was uploaded
    if (!req.files || !req.files.pdfFile || !req.files.pdfFile[0]) {
      return res.status(400).json({
        message: "PDF file is required",
      });
    }

    // Validate required fields
    if (!title || !author || !categoryId) {
      return res.status(400).json({
        message: "Title, author, and category are required",
      });
    }

    const pdfFile = req.files.pdfFile[0];
    const coverImage = req.files.coverImage ? req.files.coverImage[0] : null;

    // Create book data
    const bookData = {
      title: title?.trim(),
      author: author?.trim(),
      description: description?.trim(),
      isbn: isbn?.trim(),
      publishedYear: publishedYear ? parseInt(publishedYear) : undefined,
      language: language || "English",
      pages: pages ? parseInt(pages) : undefined,
      categoryId,
      isPremium: isPremium === "true" || isPremium === true,
      previewPages: previewPages ? parseInt(previewPages) : 15,
      isActive: isActive !== "false" && isActive !== false,
      emotionTags: emotionTags
        ? Array.isArray(emotionTags)
          ? emotionTags
          : [emotionTags]
        : [],
      uploadedBy: req.user.id,

      // PDF file information
      pdfFile: {
        filename: pdfFile.filename,
        originalName: pdfFile.originalname,
        fileGuid: req.pdfFileGuid,
        size: pdfFile.size,
        mimeType: pdfFile.mimetype,
      },
    };

    // Add cover image if provided
    if (coverImage) {
      bookData.coverImage = {
        filename: coverImage.filename,
        originalName: coverImage.originalname,
        fileGuid: req.coverImageGuid,
        size: coverImage.size,
        mimeType: coverImage.mimetype,
      };
    }

    const book = new Books(bookData);
    const savedBook = await book.save();

    // Populate references for response
    await savedBook.populate("categoryId", "categoryName");
    await savedBook.populate("uploadedBy", "userName email");

    res.status(201).json({
      message: "Book uploaded successfully!",
      book: savedBook,
    });
  } catch (error) {
    console.error("Error adding book:", error);

    // Clean up uploaded files if database save fails
    if (req.files) {
      if (req.files.pdfFile && req.files.pdfFile[0]) {
        const pdfPath = req.files.pdfFile[0].path;
        if (fs.existsSync(pdfPath)) {
          fs.unlinkSync(pdfPath);
        }
      }
      if (req.files.coverImage && req.files.coverImage[0]) {
        const coverPath = req.files.coverImage[0].path;
        if (fs.existsSync(coverPath)) {
          fs.unlinkSync(coverPath);
        }
      }
    }

    res.status(500).json({
      message: "Error uploading book",
      error: error.message,
    });
  }
}

// Update book (without changing files)
export async function updateBook(req, res) {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    // Clean and validate data
    if (updateData.title) updateData.title = updateData.title.trim();
    if (updateData.author) updateData.author = updateData.author.trim();
    if (updateData.description)
      updateData.description = updateData.description.trim();
    if (updateData.isbn) updateData.isbn = updateData.isbn.trim();
    if (updateData.publishedYear)
      updateData.publishedYear = parseInt(updateData.publishedYear);
    if (updateData.pages) updateData.pages = parseInt(updateData.pages);
    if (updateData.previewPages)
      updateData.previewPages = parseInt(updateData.previewPages);
    if (updateData.isPremium)
      updateData.isPremium =
        updateData.isPremium === "true" || updateData.isPremium === true;
    if (updateData.isActive !== undefined)
      updateData.isActive =
        updateData.isActive !== "false" && updateData.isActive !== false;

    // Remove fields that shouldn't be updated via this endpoint
    delete updateData.pdfFile;
    delete updateData.coverImage;
    delete updateData.uploadedBy;
    delete updateData.createdAt;
    delete updateData.updatedAt;

    const updatedBook = await Books.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate("categoryId", "categoryName")
      .populate("uploadedBy", "userName email");

    if (!updatedBook) {
      return res.status(404).json({
        message: "Book not found",
      });
    }

    res.status(200).json({
      message: "Book updated successfully",
      book: updatedBook,
    });
  } catch (error) {
    console.error("Error updating book:", error);
    res.status(500).json({
      message: "Error updating book",
      error: error.message,
    });
  }
}

// Update book with files
export async function updateBookWithFiles(req, res) {
  try {
    const { id } = req.params;
    const {
      title,
      author,
      description,
      isbn,
      publishedYear,
      language,
      pages,
      categoryId,
      isPremium,
      previewPages,
      isActive,
      emotionTags,
    } = req.body;

    // Find the existing book
    const existingBook = await Books.findById(id);
    if (!existingBook) {
      return res.status(404).json({ message: "Book not found" });
    }

    // Validate required fields
    if (!title || !author || !categoryId) {
      return res.status(400).json({
        message: "Title, author, and category are required",
      });
    }

    // Prepare update data
    const updateData = {
      title: title?.trim(),
      author: author?.trim(),
      description: description?.trim(),
      isbn: isbn?.trim(),
      publishedYear: publishedYear ? parseInt(publishedYear) : undefined,
      language: language || "English",
      pages: pages ? parseInt(pages) : undefined,
      categoryId,
      isPremium: isPremium === "true" || isPremium === true,
      previewPages: previewPages ? parseInt(previewPages) : 15,
      isActive: isActive !== "false" && isActive !== false,
      emotionTags: emotionTags
        ? Array.isArray(emotionTags)
          ? emotionTags
          : [emotionTags]
        : [],
    };

    // Handle file updates
    if (req.files) {
      // Update PDF file if provided
      if (req.files.pdfFile && req.files.pdfFile[0]) {
        const pdfFile = req.files.pdfFile[0];

        // Delete old PDF file
        if (existingBook.pdfFile && existingBook.pdfFile.filename) {
          const oldPdfPath = path.join(
            __dirname,
            "../../uploads/books/pdfs",
            existingBook.pdfFile.filename
          );
          if (fs.existsSync(oldPdfPath)) {
            fs.unlinkSync(oldPdfPath);
          }
        }

        // Update with new PDF file data
        updateData.pdfFile = {
          filename: pdfFile.filename,
          originalName: pdfFile.originalname,
          fileGuid: req.pdfFileGuid,
          size: pdfFile.size,
          mimeType: pdfFile.mimetype,
        };
      }

      // Update cover image if provided
      if (req.files.coverImage && req.files.coverImage[0]) {
        const coverImage = req.files.coverImage[0];

        // Delete old cover image
        if (existingBook.coverImage && existingBook.coverImage.filename) {
          const oldCoverPath = path.join(
            __dirname,
            "../../uploads/books/covers",
            existingBook.coverImage.filename
          );
          if (fs.existsSync(oldCoverPath)) {
            fs.unlinkSync(oldCoverPath);
          }
        }

        // Update with new cover image data
        updateData.coverImage = {
          filename: coverImage.filename,
          originalName: coverImage.originalname,
          fileGuid: req.coverImageGuid,
          size: coverImage.size,
          mimeType: coverImage.mimetype,
        };
      }
    }

    const updatedBook = await Books.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate("categoryId", "categoryName")
      .populate("uploadedBy", "userName email");

    res.status(200).json({
      message: "Book updated successfully!",
      book: updatedBook,
    });
  } catch (error) {
    console.error("Error updating book with files:", error);

    // Clean up uploaded files if update fails
    if (req.files) {
      if (req.files.pdfFile && req.files.pdfFile[0]) {
        const pdfPath = req.files.pdfFile[0].path;
        if (fs.existsSync(pdfPath)) {
          fs.unlinkSync(pdfPath);
        }
      }
      if (req.files.coverImage && req.files.coverImage[0]) {
        const coverPath = req.files.coverImage[0].path;
        if (fs.existsSync(coverPath)) {
          fs.unlinkSync(coverPath);
        }
      }
    }

    res.status(500).json({
      message: "Error updating book",
      error: error.message,
    });
  }
}

// Delete book and associated files
export async function deleteBook(req, res) {
  try {
    const { id } = req.params;

    const book = await Books.findById(id);

    if (!book) {
      return res.status(404).json({
        message: "Book not found",
      });
    }

    // Delete associated files
    if (book.pdfFile && book.pdfFile.filename) {
      const pdfPath = path.join(
        process.cwd(),
        "uploads/books/pdfs",
        book.pdfFile.filename
      );
      if (fs.existsSync(pdfPath)) {
        fs.unlinkSync(pdfPath);
      }
    }

    if (book.coverImage && book.coverImage.filename) {
      const coverPath = path.join(
        __dirname,
        "../../uploads/books/covers",
        book.coverImage.filename
      );
      if (fs.existsSync(coverPath)) {
        fs.unlinkSync(coverPath);
      }
    }

    // Delete from database
    await Books.findByIdAndDelete(id);

    res.status(200).json({
      message: "Book and associated files deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting book:", error);
    res.status(500).json({
      message: "Error deleting book",
      error: error.message,
    });
  }
}

// Get book cover image
export async function getBookCover(req, res) {
  try {
    const { fileGuid } = req.params;

    const book = await Books.findOne({ "coverImage.fileGuid": fileGuid });

    if (!book || !book.coverImage) {
      return res.status(404).json({ message: "Cover image not found" });
    }

    const imagePath = path.join(
      __dirname,
      "../../uploads/books/covers",
      book.coverImage.filename
    );

    if (!fs.existsSync(imagePath)) {
      return res.status(404).json({ message: "Image file not found" });
    }

    res.setHeader("Content-Type", book.coverImage.mimeType);
    res.setHeader("Content-Length", book.coverImage.size);
    res.sendFile(path.resolve(imagePath));
  } catch (error) {
    console.error("Error serving cover image:", error);
    res.status(500).json({
      message: "Error serving cover image",
      error: error.message,
    });
  }
}

// Get PDF file (with access control for preview vs full access)
export async function getPdfFile(req, res) {
  try {
    const { fileGuid } = req.params;
    const { preview, download } = req.query;

    const book = await Books.findOne({ "pdfFile.fileGuid": fileGuid });

    if (!book || !book.pdfFile) {
      return res.status(404).json({ message: "PDF file not found" });
    }

    const pdfPath = path.join(
      process.cwd(),
      "uploads/books/pdfs",
      book.pdfFile.filename
    );

    if (!fs.existsSync(pdfPath)) {
      return res.status(404).json({ message: "PDF file not found on server" });
    }

    // Check user authentication and premium status
    let user = null;
    let isUserPremium = false;

    // Try to get user from Authorization header
    const token = req.headers.authorization?.replace("Bearer ", "");
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.SECRET_KEY);
        user = await User.findById(decoded.id).select("-password");
        if (user) {
          isUserPremium = user.isPremium || false;
          // Check if premium access is expired
          if (
            user.isPremium &&
            user.premiumExpiry &&
            new Date() > new Date(user.premiumExpiry)
          ) {
            isUserPremium = false;
            // Update user status if premium expired
            await User.findByIdAndUpdate(user._id, {
              isPremium: false,
              premiumExpiry: null,
            });
          }
        }
      } catch (tokenError) {
        // Invalid token, continue as guest
        console.log("Invalid token, continuing as guest");
      }
    }

    // Handle download requests
    if (download === "true") {
      // Only premium users can download
      if (!isUserPremium) {
        return res.status(403).json({
          message: "Premium access required for downloads",
          requiresPremium: true,
        });
      }

      // Update download count
      await Books.findByIdAndUpdate(book._id, { $inc: { downloadCount: 1 } });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Length", book.pdfFile.size);
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${book.pdfFile.originalName}"`
      );

      return res.sendFile(path.resolve(pdfPath));
    }

    // Update view count (for viewing, not downloading)
    await Books.findByIdAndUpdate(book._id, { $inc: { viewCount: 1 } });

    // Set headers for PDF viewing
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Length", book.pdfFile.size);
    res.setHeader(
      "Content-Disposition",
      `inline; filename="${book.pdfFile.originalName}"`
    );

    // Add headers to indicate user access level and book limits
    res.setHeader("X-User-Premium", isUserPremium ? "true" : "false");
    res.setHeader("X-Book-Premium", book.isPremium ? "true" : "false");
    res.setHeader("X-Preview-Pages", book.previewPages?.toString() || "15");
    res.setHeader("X-Total-Pages", book.pages?.toString() || "unknown");

    // Set CORS headers for frontend access
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
      "Access-Control-Allow-Methods",
      "GET, POST, PUT, DELETE, OPTIONS"
    );
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Requested-With"
    );
    res.setHeader(
      "Access-Control-Expose-Headers",
      "X-User-Premium,X-Book-Premium,X-Preview-Pages,X-Total-Pages"
    );

    res.sendFile(path.resolve(pdfPath));
  } catch (error) {
    console.error("Error serving PDF file:", error);
    res.status(500).json({
      message: "Error serving PDF file",
      error: error.message,
    });
  }
}
