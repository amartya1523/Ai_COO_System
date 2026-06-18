import mongoose from 'mongoose';

const documentChunkSchema = new mongoose.Schema({
  content: { type: String, required: true },
  embedding: { type: [Number], default: [] },
  chunkIndex: { type: Number, required: true },
  tokenCount: Number,
  metadata: {
    page: Number,
    section: String,
  },
});

const documentSchema = new mongoose.Schema(
  {
    originalName: {
      type: String,
      required: true,
      trim: true,
    },
    storedName: {
      type: String,
      required: true,
    },
    r2Key: {
      type: String,
      required: true,
      unique: true,
    },
    mimeType: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    extension: String,
    uploader: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    folder: {
      type: String,
      default: '/',
    },
    tags: [String],
    description: String,
    status: {
      type: String,
      enum: ['uploading', 'processing', 'ready', 'failed'],
      default: 'uploading',
    },
    processingError: String,
    // Extracted text content
    extractedText: {
      type: String,
      select: false, // don't include by default in queries
    },
    // Text chunks with embeddings for RAG
    chunks: {
      type: [documentChunkSchema],
      select: false,
    },
    // OCR results for scanned documents
    ocrData: {
      invoiceNumber: String,
      gst: String,
      pan: String,
      vendor: String,
      customer: String,
      dates: [String],
      totals: mongoose.Schema.Types.Mixed,
      taxes: mongoose.Schema.Types.Mixed,
      addresses: [String],
      rawText: String,
    },
    // Version history
    versions: [
      {
        versionNumber: Number,
        r2Key: String,
        size: Number,
        uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        uploadedAt: { type: Date, default: Date.now },
        notes: String,
      },
    ],
    currentVersion: { type: Number, default: 1 },
    // Sharing
    sharedWith: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        permission: { type: String, enum: ['view', 'edit'], default: 'view' },
        sharedAt: { type: Date, default: Date.now },
      },
    ],
    isPublic: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false },
    deletedAt: Date,
    downloadCount: { type: Number, default: 0 },
    lastAccessed: Date,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

// Text search index
documentSchema.index({ originalName: 'text', description: 'text', tags: 'text' });
documentSchema.index({ organization: 1, uploader: 1 });
documentSchema.index({ organization: 1, status: 1 });
// Note: r2Key index is already created by unique:true on the field above
documentSchema.index({ isDeleted: 1 });

// Virtual for file type category
documentSchema.virtual('fileCategory').get(function () {
  const imageTypes = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
  const docTypes = ['pdf', 'docx', 'doc'];
  const spreadsheetTypes = ['xlsx', 'xls', 'csv'];
  const ext = this.extension?.toLowerCase();

  if (imageTypes.includes(ext)) return 'image';
  if (docTypes.includes(ext)) return 'document';
  if (spreadsheetTypes.includes(ext)) return 'spreadsheet';
  if (ext === 'txt') return 'text';
  return 'other';
});

const Document = mongoose.model('Document', documentSchema);
export default Document;
