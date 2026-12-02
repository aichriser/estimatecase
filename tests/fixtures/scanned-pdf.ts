export function scannedPdf(
  image: Buffer,
  includeTextPage: boolean,
  options: { header?: boolean; scannedPages?: number } = {}
) {
  const ascii = (value: string) => Buffer.from(value, 'ascii');
  const stream = (content: Buffer, options = '') =>
    Buffer.concat([
      ascii(`<< /Length ${content.length} ${options} >>\nstream\n`),
      content,
      ascii('\nendstream'),
    ]);
  const pages = [
    ...(includeTextPage ? ['6 0 R'] : []),
    '3 0 R',
    ...Array.from(
      { length: (options.scannedPages ?? 1) - 1 },
      (_, index) => `${9 + index} 0 R`
    ),
  ];
  const scan = ascii(
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 750 250] /Resources << /XObject << /Im 4 0 R >> /Font << /F1 7 0 R >> >> /Contents 5 0 R >>'
  );
  const objects = [
    ascii('<< /Type /Catalog /Pages 2 0 R >>'),
    ascii(
      `<< /Type /Pages /Count ${pages.length} /Kids [${pages.join(' ')}] >>`
    ),
    scan,
    stream(
      image,
      '/Type /XObject /Subtype /Image /Width 1500 /Height 500 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode'
    ),
    stream(
      ascii(
        'q 750 0 0 250 0 0 cm /Im Do Q' +
          (options.header
            ? ' BT /F1 15 Tf 40 25 Td (Procurement technical requirements) Tj ET'
            : '')
      )
    ),
    ascii(
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 750 250] /Resources << /Font << /F1 7 0 R >> >> /Contents 8 0 R >>'
    ),
    ascii('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'),
    stream(
      ascii(
        'BT /F1 20 Tf 30 190 Td (The system must support single sign-on.) Tj ET'
      )
    ),
    ...Array.from({ length: (options.scannedPages ?? 1) - 1 }, () => scan),
  ];
  const parts = [ascii('%PDF-1.4\n')];
  let length = parts[0].length;
  const entries = ['0000000000 65535 f \n'];
  objects.forEach((body, index) => {
    const object = Buffer.concat([
      ascii(`${index + 1} 0 obj\n`),
      body,
      ascii('\nendobj\n'),
    ]);
    entries.push(`${String(length).padStart(10, '0')} 00000 n \n`);
    parts.push(object);
    length += object.length;
  });
  parts.push(
    ascii(
      `xref\n0 ${entries.length}\n${entries.join('')}trailer\n<< /Size ${entries.length} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`
    )
  );
  return new Uint8Array(Buffer.concat(parts));
}
