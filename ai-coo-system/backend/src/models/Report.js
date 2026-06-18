import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['weekly', 'monthly', 'executive', 'ai_insights', 'financial', 'sales', 'hr', 'custom'],
      required: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    generatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['generating', 'ready', 'failed'],
      default: 'generating',
    },
    content: {
      summary: String,
      sections: [
        {
          title: String,
          content: String,
          data: mongoose.Schema.Types.Mixed,
        },
      ],
      insights: [String],
      recommendations: [String],
      metrics: mongoose.Schema.Types.Mixed,
    },
    period: {
      start: Date,
      end: Date,
    },
    exportUrl: String,
    r2Key: String,
    tokensUsed: Number,
    isArchived: { type: Boolean, default: false },
  },
  { timestamps: true }
);

reportSchema.index({ organization: 1, type: 1 });
reportSchema.index({ organization: 1, createdAt: -1 });

const Report = mongoose.model('Report', reportSchema);
export default Report;
