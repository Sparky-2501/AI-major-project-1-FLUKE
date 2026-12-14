import mongoose from 'mongoose';

export const ROUNDS = ['technical', 'hr', 'behavioural', 'new_thinking'];

const turnSchema = new mongoose.Schema({
  round: { type: String, enum: ROUNDS, required: true },
  skill: { type: String, required: true },
  question: { type: String, required: true },
  followUp: { type: Number, default: 0 }, // 0 = main question, 1..n = probes
  answer: String,
  mode: { type: String, enum: ['text', 'video'] },
  evaluation: { score: Number, strengths: [String], gaps: [String] },
  answeredAt: Date,
});

const interviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    targetRole: { type: String, required: true },
    resumeContext: { type: String, default: '' },
    plan: [{ type: String, enum: ROUNDS }], // one entry per main question, in order
    maxFollowUps: Number,
    turns: [turnSchema],
    status: { type: String, enum: ['active', 'answered', 'completed'], default: 'active' },
    report: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true, optimisticConcurrency: true },
);

export const Interview = mongoose.model('Interview', interviewSchema);
