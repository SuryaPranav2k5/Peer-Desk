const mongoose = require('mongoose');

const resourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 160,
    },
    type: {
      type: String,
      enum: ['note', 'link', 'file'],
      required: true,
    },
    content: {
      type: String,
      trim: true,
      default: '',
      maxlength: 20000,
    },
    url: {
      type: String,
      trim: true,
      default: '',
      maxlength: 2048,
    },
    tags: {
      type: [String],
      default: [],
      set: (tags) =>
        Array.isArray(tags)
          ? [...new Set(tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean))]
          : [],
    },
    podId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pod',
      required: true,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

resourceSchema.index({ title: 'text', content: 'text', tags: 'text' });
resourceSchema.index({ podId: 1, tags: 1, createdAt: -1 });

module.exports = mongoose.model('Resource', resourceSchema);
