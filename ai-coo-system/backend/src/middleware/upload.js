import multer from 'multer';
import { ApiError } from '../utils/apiResponse.js';

const ALLOWED_MIME_TYPES = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-excel': 'xls',
  'text/csv': 'csv',
  'text/plain': 'txt',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/gif': 'gif',
  'image/webp': 'webp',
};

const fileFilter = (req, file, cb) => {
  if (ALLOWED_MIME_TYPES[file.mimetype]) {
    cb(null, true);
  } else {
    cb(
      new ApiError(
        400,
        `File type ${file.mimetype} not allowed. Allowed types: PDF, DOCX, XLSX, CSV, TXT, Images.`
      ),
      false
    );
  }
};

const storage = multer.memoryStorage();

const MAX_SIZE = (parseInt(process.env.MAX_FILE_SIZE_MB) || 50) * 1024 * 1024;

export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_SIZE,
    files: 10, // max 10 files per request
  },
});

export const getFileExtension = (mimetype) => ALLOWED_MIME_TYPES[mimetype] || 'bin';
