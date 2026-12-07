declare module "pdf-parse/lib/pdf-parse.js" {
  interface PdfResult {
    numpages: number;
    numrender: number;
    info: unknown;
    metadata: unknown;
    version: string;
    text: string;
  }
  function pdfParse(dataBuffer: Buffer): Promise<PdfResult>;
  export default pdfParse;
}
