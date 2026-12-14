import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    profile: {
      targetRole: { type: String, default: '' },
      college: { type: String, default: '' },
      graduationYear: Number,
      hoursPerWeek: Number,
      bio: { type: String, default: '' },
    },
  },
  { timestamps: true },
);

export const User = mongoose.model('User', userSchema);
