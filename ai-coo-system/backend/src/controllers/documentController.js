import Document from '../models/Document.js';
import User from '../models/User.js';
import Organization from '../models/Organization.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ApiError, sendResponse } from '../utils/apiResponse.js';
import { uploadToR2, generateDownloadUrl, deleteFromR2, generateR2Key, copyInR2 } from '../services/r2Service.js';
import { getFileExtension } from '../middleware/upload.js';
import { extractText, chunkText, extractOCRData } from '../services/textExtractor.js';
import { generateBatchEmbeddings } from '../services/embeddingService.js';
import { notifyDocumentProcessed } from '../services/notificationService.js';
import logger from '../utils/logger.js';

// @POST /api/documents/upload
export const uploadDocument = asyncHandler(async (req, res) => {
  if (!req.files?.length && !req.file) {
    throw new ApiError(400, 'No files provided.');
  }

  const files = req.files || [req.file];
  const { folder = '/', tags, description } = req.body;
  const orgId = req.user.organization._id;

  const uploadedDocs = [];

  for (const file of files) {
    const extension = getFileExtension(file.mimetype);
    const r2Key = generateR2Key(orgId, 'documents', file.originalname.replace(/\.[^/.]+$/, ''), extension);

    // Upload to R2
    await uploadToR2({
      buffer: file.buffer,
      key: r2Key,
      mimeType: file.mimetype,
      metadata: {
        orgId: orgId.toString(),
        uploadedBy: req.user._id.toString(),
        originalName: file.originalname,
      },
    });

    // Create document record
    const document = await Document.create({
      originalName: file.originalname,
      storedName: r2Key.split('/').pop(),
      r2Key,
      mimeType: file.mimetype,
      size: file.size,
      extension,
      uploader: req.user._id,
      organization: orgId,
      folder: folder || '/',
      tags: tags ? (Array.isArray(tags) ? tags : tags.split(',').map((t) => t.trim())) : [],
      description: description || '',
      status: 'processing',
    });

    uploadedDocs.push(document);

    // Process document asynchronously
    processDocumentAsync(document._id, file.buffer, file.mimetype, req.user._id, orgId);
  }

  // Update org storage usage
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);
  await Organization.findByIdAndUpdate(orgId, { $inc: { storageUsed: totalSize } });
  await User.findByIdAndUpdate(req.user._id, { $inc: { storageUsed: totalSize } });

  sendResponse(res, 201, uploadedDocs, `${uploadedDocs.length} file(s) uploaded successfully.`);
});

// Background document processing
const processDocumentAsync = async (docId, buffer, mimeType, userId, orgId) => {
  try {
    logger.info(`Processing document: ${docId}`);

    const { text, isOCR } = await extractText(buffer, mimeType);

    if (!text || text.trim().length < 10) {
      await Document.findByIdAndUpdate(docId, {
        status: 'failed',
        processingError: 'Could not extract meaningful text from document.',
      });
      return;
    }

    // Chunk the text
    const rawChunks = chunkText(text, 1000, 200);

    // Generate embeddings
    const chunksWithEmbeddings = await generateBatchEmbeddings(rawChunks);

    // Extract OCR structured data if applicable
    let ocrData = {};
    if (isOCR || ['pdf'].includes(mimeType.split('/')[1])) {
      ocrData = extractOCRData(text);
    }

    await Document.findByIdAndUpdate(docId, {
      status: 'ready',
      extractedText: text.substring(0, 100000), // cap at 100k chars
      chunks: chunksWithEmbeddings,
      ocrData: Object.keys(ocrData).length ? ocrData : undefined,
    });

    await notifyDocumentProcessed(userId, orgId, 'document', docId);

    logger.info(`Document ${docId} processed successfully with ${chunksWithEmbeddings.length} chunks`);
  } catch (error) {
    logger.error(`Document processing failed for ${docId}: ${error.message}`);
    await Document.findByIdAndUpdate(docId, {
      status: 'failed',
      processingError: error.message,
    });
  }
};

// @GET /api/documents
export const getDocuments = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 20,
    folder,
    search,
    tags,
    mimeType,
    status,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = req.query;

  const orgId = req.user.organization._id;
  const filter = { organization: orgId, isDeleted: false };

  if (folder) filter.folder = folder;
  if (status) filter.status = status;
  if (mimeType) filter.mimeType = { $regex: mimeType, $options: 'i' };
  if (tags) filter.tags = { $in: tags.split(',') };
  if (search) {
    filter.$text = { $search: search };
  }

  const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };
  const skip = (parseInt(page) - 1) * parseInt(limit);

  const [documents, total] = await Promise.all([
    Document.find(filter)
      .select('-chunks -extractedText')
      .populate('uploader', 'name email avatar')
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit))
      .lean(),
    Document.countDocuments(filter),
  ]);

  sendResponse(res, 200, {
    documents,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / parseInt(limit)),
    },
  });
});

// @GET /api/documents/:id
export const getDocument = asyncHandler(async (req, res) => {
  const document = await Document.findOne({
    _id: req.params.id,
    organization: req.user.organization._id,
    isDeleted: false,
  })
    .select('-chunks')
    .populate('uploader', 'name email avatar');

  if (!document) throw new ApiError(404, 'Document not found.');

  // Update last accessed
  document.lastAccessed = new Date();
  await document.save({ validateBeforeSave: false });

  sendResponse(res, 200, document);
});

// @GET /api/documents/:id/download
export const downloadDocument = asyncHandler(async (req, res) => {
  const document = await Document.findOne({
    _id: req.params.id,
    organization: req.user.organization._id,
    isDeleted: false,
  });

  if (!document) throw new ApiError(404, 'Document not found.');

  const downloadUrl = await generateDownloadUrl({
    key: document.r2Key,
    expiresIn: 3600,
    filename: document.originalName,
  });

  document.downloadCount += 1;
  await document.save({ validateBeforeSave: false });

  sendResponse(res, 200, { downloadUrl, expiresIn: 3600 });
});

// @PATCH /api/documents/:id
export const updateDocument = asyncHandler(async (req, res) => {
  const { originalName, tags, description, folder } = req.body;

  const document = await Document.findOneAndUpdate(
    { _id: req.params.id, organization: req.user.organization._id, isDeleted: false },
    { $set: { originalName, tags, description, folder } },
    { new: true, runValidators: true }
  );

  if (!document) throw new ApiError(404, 'Document not found.');
  sendResponse(res, 200, document, 'Document updated.');
});

// @DELETE /api/documents/:id
export const deleteDocument = asyncHandler(async (req, res) => {
  const document = await Document.findOne({
    _id: req.params.id,
    organization: req.user.organization._id,
    isDeleted: false,
  });

  if (!document) throw new ApiError(404, 'Document not found.');

  // Soft delete
  document.isDeleted = true;
  document.deletedAt = new Date();
  await document.save({ validateBeforeSave: false });

  // Update storage usage
  await Organization.findByIdAndUpdate(req.user.organization._id, {
    $inc: { storageUsed: -document.size },
  });

  sendResponse(res, 200, null, 'Document deleted.');
});

// @GET /api/documents/folders
export const getFolders = asyncHandler(async (req, res) => {
  const orgId = req.user.organization._id;

  const folders = await Document.distinct('folder', {
    organization: orgId,
    isDeleted: false,
  });

  sendResponse(res, 200, { folders: folders.sort() });
});

// @POST /api/documents/:id/version
export const uploadNewVersion = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No file provided.');

  const document = await Document.findOne({
    _id: req.params.id,
    organization: req.user.organization._id,
    isDeleted: false,
  });

  if (!document) throw new ApiError(404, 'Document not found.');

  // Archive current version
  const archiveKey = `${document.r2Key}_v${document.currentVersion}`;
  await copyInR2(document.r2Key, archiveKey);

  document.versions.push({
    versionNumber: document.currentVersion,
    r2Key: archiveKey,
    size: document.size,
    uploadedBy: req.user._id,
    notes: req.body.notes,
  });

  // Upload new version
  const extension = getFileExtension(req.file.mimetype);
  await uploadToR2({
    buffer: req.file.buffer,
    key: document.r2Key,
    mimeType: req.file.mimetype,
  });

  document.size = req.file.size;
  document.currentVersion += 1;
  document.status = 'processing';
  await document.save();

  // Reprocess
  processDocumentAsync(document._id, req.file.buffer, req.file.mimetype, req.user._id, req.user.organization._id);

  sendResponse(res, 200, document, 'New version uploaded successfully.');
});
