import { requireNativeModule } from 'expo';

/** A line of text. Its place is from 0 to 1 across the upright picture, from the top left. */
export type TextLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** From 0 to 1. */
  confidence: number;
};

type TextReaderModule = {
  /** The text in a picture, read on the phone. Rejects when the picture cannot be opened. */
  readLines(uri: string): Promise<TextLine[]>;
};

export default requireNativeModule<TextReaderModule>('TextReader');
