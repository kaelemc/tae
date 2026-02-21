export type BrailleCell = {
  char: string;
  color: { r: number; g: number; b: number };
};

export type BrailleData = BrailleCell[][];

export type TextElement = {
  id: string;
  type: "text";
  text: string;
  x: number;
  y: number;
  color: string;
  fontSize: number;
  width: number;
  height: number;
};

export type ImageElement = {
  id: string;
  type: "image";
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export type CanvasElement = TextElement | ImageElement;
