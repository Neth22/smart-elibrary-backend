import express from "express";
import {
  addBook,
  deleteBook,
  updateBook,
  updateBookWithFiles,
  viewAllBooks,
  getBookCover,
  getPdfFile
} from "../controllers/bookController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { uploadBookFiles, handleUploadErrors } from "../middleware/uploadMiddleware.js";

const booksRouter = express.Router();

// Public routes
booksRouter.get("/viewAll", viewAllBooks);
booksRouter.get("/cover/:fileGuid", getBookCover);
booksRouter.get("/pdf/:fileGuid", getPdfFile);

// Protected routes (require authentication)
booksRouter.post("/", authMiddleware, uploadBookFiles, handleUploadErrors, addBook);
booksRouter.put("/update/:id", authMiddleware, updateBook);
booksRouter.put("/update-with-files/:id", authMiddleware, uploadBookFiles, handleUploadErrors, updateBookWithFiles);
booksRouter.delete("/:id", authMiddleware, deleteBook);

export default booksRouter;
