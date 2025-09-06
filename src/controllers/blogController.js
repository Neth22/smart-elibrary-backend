import Blog from "../models/blog.js";
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Get all blogs (with filtering, search, and pagination)
export const getAllBlogs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      category,
      status,
      featured,
      author
    } = req.query;

    // Build filter object
    const filter = {};
    
    // Only show published blogs for public access, unless user is admin/counselor
    if (!req.user || (req.user.role !== 'ADMIN' && req.user.role !== 'COUNSELOR')) {
      filter.status = 'published';
      filter.publishedAt = { $lte: new Date() };
    } else if (status) {
      filter.status = status;
    }

    // Category filter
    if (category && category !== 'all') {
      filter.category = category;
    }

    // Featured filter
    if (featured === 'true') {
      filter.featured = true;
    }

    // Author filter
    if (author) {
      filter.author = { $regex: author, $options: 'i' };
    }

    // Search functionality
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: 'i' } },
        { excerpt: { $regex: search, $options: 'i' } },
        { content: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
        { tags: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    // Calculate pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Get blogs with pagination
    const blogs = await Blog.find(filter)
      .populate('createdBy', 'userName email role')
      .populate('authorId', 'userName email')
      .sort({ publishedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Get total count for pagination
    const totalBlogs = await Blog.countDocuments(filter);
    const totalPages = Math.ceil(totalBlogs / parseInt(limit));

    res.status(200).json({
      success: true,
      message: "Blogs retrieved successfully",
      data: {
        blogs,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalBlogs,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });
  } catch (error) {
    console.error("Get blogs error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving blogs",
      error: error.message
    });
  }
};

// Get single blog by slug
export const getBlogBySlug = async (req, res) => {
  try {
    const { slug } = req.params;

    const blog = await Blog.findOne({ slug })
      .populate('createdBy', 'userName email role')
      .populate('authorId', 'userName email');

    if (!blog) {
      return res.status(404).json({
        success: false,
        message: "Blog post not found"
      });
    }

    // Check if user can view unpublished blogs
    if (blog.status !== 'published' && 
        (!req.user || (req.user.role !== 'ADMIN' && req.user.role !== 'COUNSELOR'))) {
      return res.status(403).json({
        success: false,
        message: "Blog post not available"
      });
    }

    // Increment view count (only for published blogs)
    if (blog.status === 'published') {
      await blog.incrementViews();
    }

    res.status(200).json({
      success: true,
      message: "Blog retrieved successfully",
      data: { blog }
    });
  } catch (error) {
    console.error("Get blog by slug error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving blog",
      error: error.message
    });
  }
};

// Create new blog post
export const createBlog = async (req, res) => {
  try {
    const {
      title,
      content,
      excerpt,
      category,
      tags = [],
      featured = false,
      author,
      imageAlt = "",
      status = "draft"
    } = req.body;

    // Parse tags if it's a JSON string (from FormData)
    let parsedTags = [];
    try {
      if (typeof tags === 'string') {
        parsedTags = JSON.parse(tags);
      } else if (Array.isArray(tags)) {
        parsedTags = tags;
      }
    } catch (e) {
      // If parsing fails, treat as comma-separated string
      parsedTags = typeof tags === 'string' ? tags.split(',').map(tag => tag.trim()) : [];
    }

    // Validate required fields
    if (!title || !content || !excerpt || !category || !author) {
      return res.status(400).json({
        success: false,
        message: "Title, content, excerpt, category, and author are required"
      });
    }

    // Check if slug already exists (auto-generated from title)
    const slug = title
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/--+/g, '-')
      .trim();

    const existingBlog = await Blog.findOne({ slug });
    if (existingBlog) {
      return res.status(400).json({
        success: false,
        message: "A blog with this title already exists"
      });
    }

    // Handle featured image upload
    let featuredImageData = {};
    if (req.file) {
      featuredImageData = {
        filename: req.file.filename,
        originalName: req.blogImageOriginalName,
        fileGuid: req.blogImageGuid,
        size: req.file.size,
        mimeType: req.file.mimetype
      };
    }

    // Create blog object
    const blogData = {
      title: title.trim(),
      content: content.trim(),
      excerpt: excerpt.trim(),
      category,
      tags: parsedTags.filter(tag => tag && tag.trim()),
      featured: Boolean(featured === 'true' || featured === true),
      author: author.trim(),
      authorId: req.user.id,
      featuredImage: featuredImageData,
      imageAlt: imageAlt.trim(),
      status,
      createdBy: req.user.id
    };

    const blog = new Blog(blogData);
    const savedBlog = await blog.save();

    // Populate the response
    await savedBlog.populate('createdBy', 'userName email role');
    await savedBlog.populate('authorId', 'userName email');

    res.status(201).json({
      success: true,
      message: "Blog created successfully",
      data: { blog: savedBlog }
    });
  } catch (error) {
    // Clean up uploaded file if database save fails
    if (req.file) {
      const uploadedFilePath = path.join(__dirname, '../../uploads/blogs/images', req.file.filename);
      if (fs.existsSync(uploadedFilePath)) {
        try {
          fs.unlinkSync(uploadedFilePath);
        } catch (unlinkError) {
          console.error('Error deleting uploaded file:', unlinkError);
        }
      }
    }
    
    console.error("Create blog error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during blog creation",
      error: error.message
    });
  }
};

// Update blog post
export const updateBlog = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = { ...req.body };

    // Parse tags if it's a JSON string (from FormData)
    if (updateData.tags) {
      try {
        if (typeof updateData.tags === 'string') {
          updateData.tags = JSON.parse(updateData.tags);
        }
      } catch (e) {
        // If parsing fails, treat as comma-separated string
        updateData.tags = typeof updateData.tags === 'string' 
          ? updateData.tags.split(',').map(tag => tag.trim()) 
          : [];
      }
    }

    // Handle boolean conversion for FormData
    if (typeof updateData.featured === 'string') {
      updateData.featured = updateData.featured === 'true';
    }

    // Handle featured image upload
    if (req.file) {
      updateData.featuredImage = {
        filename: req.file.filename,
        originalName: req.blogImageOriginalName,
        fileGuid: req.blogImageGuid,
        size: req.file.size,
        mimeType: req.file.mimetype
      };
    }

    // Find the blog
    const blog = await Blog.findById(id);
    if (!blog) {
      return res.status(404).json({
        success: false,
        message: "Blog post not found"
      });
    }

    // Check if user can update this blog
    if (req.user.role !== 'ADMIN' && blog.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You don't have permission to update this blog"
      });
    }

    // If title is being updated, check slug uniqueness
    if (updateData.title && updateData.title !== blog.title) {
      const newSlug = updateData.title
        .toLowerCase()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .replace(/--+/g, '-')
        .trim();

      const existingBlog = await Blog.findOne({ slug: newSlug, _id: { $ne: id } });
      if (existingBlog) {
        return res.status(400).json({
          success: false,
          message: "A blog with this title already exists"
        });
      }
    }

    // If new image uploaded, delete old image
    if (req.file && blog.featuredImage && blog.featuredImage.filename) {
      const oldImagePath = path.join(__dirname, '../../uploads/blogs/images', blog.featuredImage.filename);
      if (fs.existsSync(oldImagePath)) {
        try {
          fs.unlinkSync(oldImagePath);
        } catch (unlinkError) {
          console.error('Error deleting old image:', unlinkError);
        }
      }
    }

    // Update the blog
    const updatedBlog = await Blog.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true }
    ).populate('createdBy', 'userName email role')
     .populate('authorId', 'userName email');

    res.status(200).json({
      success: true,
      message: "Blog updated successfully",
      data: { blog: updatedBlog }
    });
  } catch (error) {
    // Clean up uploaded file if database update fails
    if (req.file) {
      const uploadedFilePath = path.join(__dirname, '../../uploads/blogs/images', req.file.filename);
      if (fs.existsSync(uploadedFilePath)) {
        try {
          fs.unlinkSync(uploadedFilePath);
        } catch (unlinkError) {
          console.error('Error deleting uploaded file:', unlinkError);
        }
      }
    }
    
    console.error("Update blog error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during blog update",
      error: error.message
    });
  }
};

// Delete blog post
export const deleteBlog = async (req, res) => {
  try {
    const { id } = req.params;

    // Find the blog
    const blog = await Blog.findById(id);
    if (!blog) {
      return res.status(404).json({
        success: false,
        message: "Blog post not found"
      });
    }

    // Check if user can delete this blog
    if (req.user.role !== 'ADMIN' && blog.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You don't have permission to delete this blog"
      });
    }

    // Delete associated image file
    if (blog.featuredImage && blog.featuredImage.filename) {
      const imagePath = path.join(__dirname, '../../uploads/blogs/images', blog.featuredImage.filename);
      if (fs.existsSync(imagePath)) {
        try {
          fs.unlinkSync(imagePath);
        } catch (unlinkError) {
          console.error('Error deleting blog image:', unlinkError);
        }
      }
    }

    await Blog.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: "Blog deleted successfully"
    });
  } catch (error) {
    console.error("Delete blog error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during blog deletion",
      error: error.message
    });
  }
};

// Toggle blog publish status
export const togglePublishStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findById(id);
    if (!blog) {
      return res.status(404).json({
        success: false,
        message: "Blog post not found"
      });
    }

    // Check permissions
    if (req.user.role !== 'ADMIN' && blog.createdBy.toString() !== req.user.id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You don't have permission to modify this blog"
      });
    }

    // Toggle status
    const newStatus = blog.status === 'published' ? 'draft' : 'published';
    
    const updatedBlog = await Blog.findByIdAndUpdate(
      id,
      { 
        status: newStatus,
        publishedAt: newStatus === 'published' ? new Date() : blog.publishedAt
      },
      { new: true, runValidators: true }
    ).populate('createdBy', 'userName email role')
     .populate('authorId', 'userName email');

    res.status(200).json({
      success: true,
      message: `Blog ${newStatus === 'published' ? 'published' : 'unpublished'} successfully`,
      data: { blog: updatedBlog }
    });
  } catch (error) {
    console.error("Toggle publish status error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during status update",
      error: error.message
    });
  }
};

// Toggle featured status
export const toggleFeaturedStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const blog = await Blog.findById(id);
    if (!blog) {
      return res.status(404).json({
        success: false,
        message: "Blog post not found"
      });
    }

    // Check permissions (only admins can feature/unfeature posts)
    if (req.user.role !== 'ADMIN') {
      return res.status(403).json({
        success: false,
        message: "Only administrators can feature blog posts"
      });
    }

    const updatedBlog = await Blog.findByIdAndUpdate(
      id,
      { featured: !blog.featured },
      { new: true, runValidators: true }
    ).populate('createdBy', 'userName email role')
     .populate('authorId', 'userName email');

    res.status(200).json({
      success: true,
      message: `Blog ${updatedBlog.featured ? 'featured' : 'unfeatured'} successfully`,
      data: { blog: updatedBlog }
    });
  } catch (error) {
    console.error("Toggle featured status error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during featured status update",
      error: error.message
    });
  }
};

// Get blog analytics/stats
export const getBlogStats = async (req, res) => {
  try {
    const totalBlogs = await Blog.countDocuments();
    const publishedBlogs = await Blog.countDocuments({ status: 'published' });
    const draftBlogs = await Blog.countDocuments({ status: 'draft' });
    const featuredBlogs = await Blog.countDocuments({ featured: true });
    
    const totalViews = await Blog.aggregate([
      { $group: { _id: null, totalViews: { $sum: '$views' } } }
    ]);
    
    const totalLikes = await Blog.aggregate([
      { $group: { _id: null, totalLikes: { $sum: '$likes' } } }
    ]);

    const categoryStats = await Blog.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    res.status(200).json({
      success: true,
      message: "Blog statistics retrieved successfully",
      data: {
        totalBlogs,
        publishedBlogs,
        draftBlogs,
        featuredBlogs,
        totalViews: totalViews[0]?.totalViews || 0,
        totalLikes: totalLikes[0]?.totalLikes || 0,
        categoryStats
      }
    });
  } catch (error) {
    console.error("Get blog stats error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving blog statistics",
      error: error.message
    });
  }
};

// Serve blog images
export const getBlogImage = async (req, res) => {
  try {
    const { filename } = req.params;
    const imagePath = path.join(__dirname, '../../uploads/blogs/images', filename);
    
    if (!fs.existsSync(imagePath)) {
      return res.status(404).json({
        success: false,
        message: "Image not found"
      });
    }

    res.sendFile(path.resolve(imagePath));
  } catch (error) {
    console.error("Get blog image error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error while retrieving image",
      error: error.message
    });
  }
};