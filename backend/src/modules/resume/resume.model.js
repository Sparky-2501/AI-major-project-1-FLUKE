import mongoose from 'mongoose';

const resumeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, unique: true },
    fileName: String,
    text: { type: String, required: true },
    parsed: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true },
);

export const Resume = mongoose.model('Resume', resumeSchema);
