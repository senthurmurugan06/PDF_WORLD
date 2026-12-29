interface ImportMetaEnv {
  readonly BASE_URL: string;
  readonly VITE_DASHBOARD_API_URL?: string;
  readonly VITE_API_URL?: string;
  readonly VITE_WS_URL?: string;
  readonly VITE_LIBREOFFICE_SERVER_URL?: string;
  readonly VITE_CONVERSION_API_URL?: string;
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*.css';

declare module 'pdfjs-dist/build/pdf.worker.min.mjs?url';

declare module 'pdf-parse';

declare module 'tesseract.js/dist/worker.min.js?url' {
  const src: string;
  export default src;
}

declare module 'tesseract.js-core/tesseract-core-lstm.wasm.js?url' {
  const src: string;
  export default src;
}
