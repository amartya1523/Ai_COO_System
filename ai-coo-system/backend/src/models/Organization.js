import mongoose from 'mongoose';

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      maxlength: [200, 'Name cannot exceed 200 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    logo: String,
    industry: String,
    size: {
      type: String,
      enum: ['1-10', '11-50', '51-200', '201-500', '500+'],
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    members: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        role: { type: String, enum: ['admin', 'manager', 'employee'], default: 'employee' },
        joinedAt: { type: Date, default: Date.now },
      },
    ],
    settings: {
      allowedFileTypes: {
        type: [String],
        default: ['pdf', 'docx', 'xlsx', 'csv', 'txt', 'jpg', 'jpeg', 'png'],
      },
      maxFileSizeMB: { type: Number, default: 50 },
      aiProvider: { type: String, enum: ['openai', 'gemini'], default: 'openai' },
    },
    subscription: {
      plan: { type: String, enum: ['free', 'starter', 'pro', 'enterprise'], default: 'free' },
      aiTokenLimit: { type: Number, default: 100000 },
      storageLimit: { type: Number, default: 5368709120 }, // 5GB in bytes
    },
    storageUsed: { type: Number, default: 0 },
    aiTokensUsed: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

organizationSchema.pre('save', function (next) {
  if (this.isModified('name') && !this.slug) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }
  next();
});

const Organization = mongoose.model('Organization', organizationSchema);
export default Organization;
