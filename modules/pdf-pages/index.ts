import { requireNativeModule } from 'expo';

type PdfPagesModule = {
  getPageCount(uri: string): Promise<number>;
  /** Writes one page as a JPEG on white, `width` pixels wide, to `destination`. */
  renderPage(
    uri: string,
    index: number,
    width: number,
    destination: string
  ): Promise<{ width: number; height: number }>;
};

export default requireNativeModule<PdfPagesModule>('PdfPages');
