/** Split notes into overlapping pieces of roughly `size` characters, preferring paragraph breaks. */
export function chunkText(text, size = 900, overlap = 150) {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let current = '';
  const flush = () => {
    if (current.trim()) chunks.push(current.trim());
  };

  for (let paragraph of paragraphs) {
    while (paragraph.length > size) {
      flush();
      current = '';
      chunks.push(paragraph.slice(0, size));
      paragraph = paragraph.slice(size - overlap);
    }
    if (current && current.length + paragraph.length + 2 > size) {
      flush();
      current = `${current.slice(-overlap)}\n\n${paragraph}`;
    } else {
      current = current ? `${current}\n\n${paragraph}` : paragraph;
    }
  }
  flush();
  return chunks;
}
