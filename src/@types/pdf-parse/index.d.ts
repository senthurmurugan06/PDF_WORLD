declare module 'pdf-parse' {
  interface PDFParseResult {
    text: string;
    numpages?: number;
    numrender?: number;
    info?: Record<string, any>;
  }

  const pdfParse: (buffer: Buffer) => Promise<PDFParseResult>;
  export default pdfParse;
}

export {};
