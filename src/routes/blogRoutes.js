import express from "express";
import {
  getAllBlogs,
  getBlogBySlug,
  createBlog,
  updateBlog,
  deleteBlog,
  togglePublishStatus,
  toggleFeaturedStatus,
  getBlogStats,
  getBlogImage
} from "../controllers/blogController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import { uploadBlogImage, handleUploadErrors } from "../middleware/uploadMiddleware.js";

const blogRouter = express.Router();

// Public routes (no authentication required)
blogRouter.get("/", getAllBlogs); // Get all published blogs with filtering/search
blogRouter.get("/slug/:slug", getBlogBySlug); // Get single blog by slug
blogRouter.get("/image/:filename", getBlogImage); // Serve blog images

// Protected routes (require authentication)
// Admin/Counselor only routes
blogRouter.post("/create", authMiddleware, uploadBlogImage, handleUploadErrors, (req, res, next) => {
  // Check if user is admin or counselor
  if (req.user.role !== 'ADMIN' && req.user.role !== 'COUNSELOR') {
    return res.status(403).json({
      success: false,
      message: "Only admins and counselors can create blog posts"
    });
  }
  next();
}, createBlog);

blogRouter.put("/update/:id", authMiddleware, uploadBlogImage, handleUploadErrors, updateBlog); // Update blog (with permission check in controller)
blogRouter.delete("/delete/:id", authMiddleware, deleteBlog); // Delete blog (with permission check in controller)

// Admin/Counselor management routes
blogRouter.patch("/toggle-publish/:id", authMiddleware, (req, res, next) => {
  if (req.user.role !== 'ADMIN' && req.user.role !== 'COUNSELOR') {
    return res.status(403).json({
      success: false,
      message: "Only admins and counselors can publish/unpublish blogs"
    });
  }
  next();
}, togglePublishStatus);

// Admin only routes
blogRouter.patch("/toggle-featured/:id", authMiddleware, (req, res, next) => {
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({
      success: false,
      message: "Only administrators can feature/unfeature blog posts"
    });
  }
  next();
}, toggleFeaturedStatus);

blogRouter.get("/admin/stats", authMiddleware, (req, res, next) => {
  if (req.user.role !== 'ADMIN' && req.user.role !== 'COUNSELOR') {
    return res.status(403).json({
      success: false,
      message: "Only admins and counselors can view blog statistics"
    });
  }
  next();
}, getBlogStats);

// Get all blogs including drafts (admin/counselor view)
blogRouter.get("/admin/all", authMiddleware, (req, res, next) => {
  if (req.user.role !== 'ADMIN' && req.user.role !== 'COUNSELOR') {
    return res.status(403).json({
      success: false,
      message: "Only admins and counselors can view all blogs"
    });
  }
  next();
}, getAllBlogs);

export default blogRouter;