import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['aptitude', 'cs'], required: true },
    topic: { type: String, required: true },
    level: { type: String, enum: ['easy', 'medium', 'hard'], required: true },
    text: { type: String, required: true },
    options: { type: [String], required: true },
    answerIndex: { type: Number, required: true, min: 0, max: 3 },
    explanation: String,
    source: { type: String, enum: ['computed', 'seed', 'llm'], required: true },
    hash: { type: String, required: true, unique: true },
    embedding: { type: [Number], select: false },
    status: { type: String, enum: ['active', 'retired'], default: 'active' },
    reviewed: { type: Boolean, default: false },
    reports: [{ userId: mongoose.Schema.Types.ObjectId, reason: String, at: { type: Date, default: Date.now } }],
  },
  { timestamps: true },
);
questionSchema.index({ kind: 1, topic: 1, level: 1, status: 1 });

export const Question = mongoose.model('Question', questionSchema);
