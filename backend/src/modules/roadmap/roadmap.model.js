import mongoose from 'mongoose';

const taskSchema = new mongoose.Schema({
  title: String,
  description: String,
  type: { type: String },
  estimatedHours: Number,
  dueDate: Date,
  status: { type: String, enum: ['todo', 'in_progress', 'done'], default: 'todo' },
  completedAt: Date,
});

const roadmapSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
    targetRole: String,
    hoursPerWeek: Number,
    months: [{ title: String, focus: String, startDate: Date, endDate: Date, tasks: [taskSchema] }],
  },
  { timestamps: true, optimisticConcurrency: true },
);

export const Roadmap = mongoose.model('Roadmap', roadmapSchema);
