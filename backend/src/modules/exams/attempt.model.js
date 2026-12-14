import mongoose from 'mongoose';

// Questions are copied into the attempt, so old reviews stay correct if the bank changes.
const itemSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    topic: String,
    level: String,
    text: String,
    options: [String],
    answerIndex: Number,
    explanation: String,
    selected: { type: Number, default: null },
    timeSpentSec: { type: Number, default: 0 },
  },
  { _id: false },
);

const attemptSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    kind: { type: String, enum: ['aptitude', 'cs'] },
    topics: [String],
    level: String,
    durationMinutes: Number,
    items: [itemSchema],
    startedAt: Date,
    expiresAt: Date,
    submittedAt: { type: Date, default: null },
    result: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true, optimisticConcurrency: true },
);

export const ExamAttempt = mongoose.model('ExamAttempt', attemptSchema);
