declare module 'pdf-parse' {
  interface PDFParseResult {
    text: string;
    numpages?: number;
    numrender?: number;
    info?: Record<string, any>;
  }

  export default function pdfParse(buffer: Buffer): Promise<PDFParseResult>;
}

export {};
