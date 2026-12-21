declare module 'pdfmake/build/pdfmake' {
  export interface PdfMakeGeneratedDocument {
    getBuffer(): Promise<Uint8Array>;
    getBlob: (() => Promise<Blob>) | undefined;
  }

  export interface PdfMakeInstance {
    addVirtualFileSystem(vfs: Record<string, string>): void;
    addFontContainer?(container: unknown): void;
    addFonts(fonts: Record<string, unknown>): void;
    createPdf(docDefinition: unknown): PdfMakeGeneratedDocument;
  }

  const pdfMake: PdfMakeInstance;
  export default pdfMake;
}
