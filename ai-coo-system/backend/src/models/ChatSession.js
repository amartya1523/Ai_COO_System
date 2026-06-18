import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true,
    },
    content: {
      type: String,
      required: true,
    },
    citations: [
      {
        documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
        documentName: String,
        chunkIndex: Number,
        excerpt: String,
        relevanceScore: Number,
      },
    ],
    tokensUsed: Number,
    model: String,
    processingTime: Number, // ms
    metadata: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

const chatSessionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      default: 'New Chat',
      maxlength: 200,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    messages: [messageSchema],
    documents: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Document',
      },
    ],
    agentType: {
      type: String,
      enum: ['general', 'finance', 'sales', 'hr', 'legal', 'marketing', 'operations'],
      default: 'general',
    },
    totalTokensUsed: { type: Number, default: 0 },
    isArchived: { type: Boolean, default: false },
    isPinned: { type: Boolean, default: false },
    lastMessageAt: Date,
  },
  { timestamps: true }
);

chatSessionSchema.index({ user: 1, organization: 1 });
chatSessionSchema.index({ user: 1, lastMessageAt: -1 });

const ChatSession = mongoose.model('ChatSession', chatSessionSchema);
export default ChatSession;
