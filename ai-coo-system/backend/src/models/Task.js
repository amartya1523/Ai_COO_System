import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, maxlength: 2000 },
    attachments: [{ name: String, r2Key: String, url: String }],
  },
  { timestamps: true }
);

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      maxlength: [500, 'Title cannot exceed 500 characters'],
    },
    description: {
      type: String,
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'review', 'done', 'cancelled'],
      default: 'todo',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'urgent'],
      default: 'medium',
    },
    assignedTo: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    dueDate: Date,
    completedAt: Date,
    labels: [
      {
        name: String,
        color: String,
      },
    ],
    attachments: [
      {
        document: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
        name: String,
        r2Key: String,
      },
    ],
    comments: [commentSchema],
    source: {
      type: String,
      enum: ['manual', 'ai_chat', 'document', 'meeting', 'ai_agent'],
      default: 'manual',
    },
    sourceReference: {
      documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
      chatSessionId: String,
      meetingId: String,
    },
    estimatedHours: Number,
    actualHours: Number,
    position: { type: Number, default: 0 }, // for kanban ordering
    isDeleted: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

taskSchema.index({ organization: 1, status: 1 });
taskSchema.index({ organization: 1, assignedTo: 1 });
taskSchema.index({ organization: 1, dueDate: 1 });
taskSchema.index({ title: 'text', description: 'text' });

const Task = mongoose.model('Task', taskSchema);
export default Task;
