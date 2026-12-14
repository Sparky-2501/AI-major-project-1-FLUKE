import mongoose from 'mongoose';
import { notFound } from './errors.js';

/** Load a document only if it belongs to this user. */
export async function findOwned(Model, id, userId, label) {
  if (!mongoose.isValidObjectId(id)) throw notFound(label);
  const doc = await Model.findOne({ _id: id, userId });
  if (!doc) throw notFound(label);
  return doc;
}

/** Keep user text inside a clearly marked block so the model treats it as data. */
export function asData(tag, text) {
  const clean = String(text ?? '').replaceAll(`</${tag}>`, '');
  return `<${tag}>\n${clean}\n</${tag}>`;
}

export const clip = (text, max) => (text.length > max ? text.slice(0, max) : text);
