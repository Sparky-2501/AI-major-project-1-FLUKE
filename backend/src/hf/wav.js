import { AppError } from '../utils/errors.js';

/** Read 16-bit PCM WAV into mono 16 kHz floats, the input Whisper expects. */
export function decodeWav(buffer) {
  if (buffer.length < 44 || buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') {
    throw new AppError(415, 'Local speech-to-text needs a WAV recording');
  }
  let format;
  let data;
  for (let offset = 12; offset + 8 <= buffer.length; ) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = buffer.subarray(offset + 8, offset + 8 + size);
    if (id === 'fmt ' && body.length >= 16) {
      format = { code: body.readUInt16LE(0), channels: body.readUInt16LE(2), rate: body.readUInt32LE(4), bits: body.readUInt16LE(14) };
    }
    if (id === 'data') data = body;
    offset += 8 + size + (size % 2);
  }
  if (!format || !data || format.code !== 1 || format.bits !== 16 || !format.channels || !format.rate) {
    throw new AppError(415, 'WAV must be 16-bit PCM');
  }
  const frames = Math.floor(data.length / (2 * format.channels));
  const mono = new Float32Array(frames);
  for (let i = 0; i < frames; i += 1) {
    let sum = 0;
    for (let c = 0; c < format.channels; c += 1) sum += data.readInt16LE((i * format.channels + c) * 2);
    mono[i] = sum / format.channels / 32768;
  }
  if (format.rate === 16000) return mono;

  // Linear resampling is enough for speech.
  const out = new Float32Array(Math.floor((frames * 16000) / format.rate));
  for (let i = 0; i < out.length; i += 1) {
    const position = (i * format.rate) / 16000;
    const left = Math.floor(position);
    const right = Math.min(left + 1, frames - 1);
    out[i] = mono[left] + (mono[right] - mono[left]) * (position - left);
  }
  return out;
}
