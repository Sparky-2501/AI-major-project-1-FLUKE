import mongoose from 'mongoose';

export async function connectDb(uri) {
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  // Make sure unique indexes exist before the first request.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
}
