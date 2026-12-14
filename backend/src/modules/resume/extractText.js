import { extractText, getDocumentProxy } from 'unpdf';
import mammoth from 'mammoth';
import { AppError } from '../../utils/errors.js';

/** Detect the type from the file's own bytes, not from the name the client sent. */
export async function extractDocumentText(buffer, { minChars = 100, maxChars = 15000 } = {}) {
  let text;
  try {
    if (buffer.subarray(0, 5).toString() === '%PDF-') {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      ({ text } = await extractText(pdf, { mergePages: true }));
    } else if (buffer.subarray(0, 2).toString() === 'PK') {
      ({ value: text } = await mammoth.extractRawText({ buffer }));
    } else if (!buffer.includes(0)) {
      text = buffer.toString('utf8');
    } else {
      throw new AppError(415, 'Upload a PDF, DOCX or plain text resume');
    }
  } catch (err) {
    if (err.status) throw err;
    throw new AppError(422, 'Could not read this file. Is it a valid PDF or DOCX?');
  }
  text = text.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < minChars) {
    throw new AppError(422, 'Almost no text found. Scanned image resumes are not supported.');
  }
  return text.slice(0, maxChars);
}

export const extractResumeText = (buffer) => extractDocumentText(buffer);
