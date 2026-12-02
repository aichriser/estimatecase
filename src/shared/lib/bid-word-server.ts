import { SaxesParser } from 'saxes';
import { fromBufferPromise } from 'yauzl';

const maxDocumentXml = 2 * 1024 * 1024;
const wordNamespaces = new Set([
  'http://schemas.openxmlformats.org/wordprocessingml/2006/main',
  'http://purl.oclc.org/ooxml/wordprocessingml/main',
]);

export async function readWordParagraphs(data: ArrayBuffer) {
  const archive = await fromBufferPromise(Buffer.from(data));
  try {
    if (archive.entryCount > 1000) throw new Error('Too many archive entries');
    for await (const entry of archive.eachEntry()) {
      if (entry.fileName !== 'word/document.xml') continue;
      if (entry.uncompressedSize > maxDocumentXml)
        throw new Error('Document XML is too large');
      const parser = new SaxesParser({ xmlns: true });
      const decoder = new TextDecoder('utf-8', { fatal: true });
      const paragraphs: string[] = [];
      const active: string[] = [];
      let insideText = false;
      parser.on('doctype', () => {
        throw new Error('Document types are unsupported');
      });
      parser.on('opentag', ({ local, uri }) => {
        if (!wordNamespaces.has(uri)) return;
        if (local === 'p') active.push('');
        if (local === 't') insideText = true;
        if (active.length && ['tab', 'br', 'cr'].includes(local)) {
          active[active.length - 1] += ' ';
        }
      });
      function append(value: string) {
        if (insideText && active.length)
          active[active.length - 1] += value.replace(/[\r\n]+/g, ' ');
      }
      parser.on('text', append);
      parser.on('cdata', append);
      parser.on('closetag', ({ local, uri }) => {
        if (!wordNamespaces.has(uri)) return;
        if (local === 't') insideText = false;
        if (local === 'p') paragraphs.push(active.pop() ?? '');
      });
      const stream = await archive.openReadStreamPromise(entry);
      let bytes = 0;
      for await (const chunk of stream as AsyncIterable<Buffer>) {
        bytes += chunk.length;
        if (bytes > maxDocumentXml)
          throw new Error('Document XML is too large');
        parser.write(decoder.decode(chunk, { stream: true }));
      }
      parser.write(decoder.decode()).close();
      return paragraphs;
    }
    throw new Error('Missing Word document body');
  } finally {
    archive.close();
  }
}
