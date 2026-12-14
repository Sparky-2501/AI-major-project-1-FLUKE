import mongoose from 'mongoose';

const noteSchema = new mongoose.Schema(
  {
    subject: { type: String, required: true },
    title: { type: String, required: true },
    fileName: String,
    chunkCount: Number,
    status: { type: String, enum: ['processing', 'ready', 'failed'], default: 'processing' },
    embedded: { type: Boolean, default: false },
    error: String,
  },
  { timestamps: true },
);

// The text of the notes lives only in this collection. No user route reads it.
const chunkSchema = new mongoose.Schema({
  noteId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  subject: { type: String, required: true, index: true },
  index: Number,
  text: { type: String, required: true },
  embedding: { type: [Number], select: false },
});

export const Note = mongoose.model('Note', noteSchema);
export const NoteChunk = mongoose.model('NoteChunk', chunkSchema);
