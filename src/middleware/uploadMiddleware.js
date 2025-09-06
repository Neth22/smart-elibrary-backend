import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs';

// Create uploads directory if it doesn't exist
const createUploadsDir = () => {
  const uploadDirs = [
    'uploads/books/pdfs',
    'uploads/books/covers',
    'uploads/blogs/images'
  ];

  uploadDirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  });
};

createUploadsDir();

// Configure storage for PDFs
const pdfStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/books/pdfs/');
  },
  filename: (req, file, cb) => {
    const fileGuid = uuidv4();
    const extension = path.extname(file.originalname);
    const filename = `${fileGuid}${extension}`;
    
    // Store the GUID in request for database saving
    req.fileGuid = fileGuid;
    req.originalName = file.originalname;
    
    cb(null, filename);
  }
});

// Configure storage for cover images
const imageStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/books/covers/');
  },
  filename: (req, file, cb) => {
    const fileGuid = uuidv4();
    const extension = path.extname(file.originalname);
    const filename = `${fileGuid}${extension}`;
    
    // Store the GUID in request for database saving
    if (file.fieldname === 'coverImage') {
      req.coverImageGuid = fileGuid;
      req.coverImageOriginalName = file.originalname;
    }
    
    cb(null, filename);
  }
});

// File filter for PDFs
const pdfFileFilter = (req, file, cb) => {
  if (file.fieldname === 'pdfFile') {
    // Check if file is PDF
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed for book uploads!'), false);
    }
  } else if (file.fieldname === 'coverImage') {
    // Check if file is image
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed for cover images!'), false);
    }
  } else {
    cb(new Error('Unexpected field name!'), false);
  }
};

// Create multer upload configurations
export const uploadBookFiles = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      if (file.fieldname === 'pdfFile') {
        cb(null, 'uploads/books/pdfs/');
      } else if (file.fieldname === 'coverImage') {
        cb(null, 'uploads/books/covers/');
      }
    },
    filename: (req, file, cb) => {
      const fileGuid = uuidv4();
      const extension = path.extname(file.originalname);
      const filename = `${fileGuid}${extension}`;
      
      // Store metadata in request object
      if (file.fieldname === 'pdfFile') {
        req.pdfFileGuid = fileGuid;
        req.pdfOriginalName = file.originalname;
      } else if (file.fieldname === 'coverImage') {
        req.coverImageGuid = fileGuid;
        req.coverImageOriginalName = file.originalname;
      }
      
      cb(null, filename);
    }
  }),
  fileFilter: pdfFileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit for PDFs
  }
}).fields([
  { name: 'pdfFile', maxCount: 1 },
  { name: 'coverImage', maxCount: 1 }
]);

// Middleware to handle file upload errors
export const handleUploadErrors = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        message: 'File too large. Maximum size is 50MB.',
        error: err.message
      });
    } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        message: 'Unexpected file field.',
        error: err.message
      });
    }
  } else if (err) {
    return res.status(400).json({
      message: 'File upload error.',
      error: err.message
    });
  }
  next();
};

// Configure storage for blog images
export const uploadBlogImage = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/blogs/images/');
    },
    filename: (req, file, cb) => {
      const fileGuid = uuidv4();
      const extension = path.extname(file.originalname);
      const filename = `${fileGuid}${extension}`;
      
      // Store metadata in request object
      req.blogImageGuid = fileGuid;
      req.blogImageOriginalName = file.originalname;
      
      cb(null, filename);
    }
  }),
  fileFilter: (req, file, cb) => {
    // Check if file is image
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed for blog images!'), false);
    }
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit for blog images
  }
}).single('featuredImage');