export type ShapeMode = "circle" | "square" | "triangle" | "hexagon" | "adaptive";
export type LightingMode = "soft" | "dramatic" | "golden-hour" | "neon" | "cinematic";
export type ColorMode = "original" | "monochrome" | "vibrant" | "pastel" | "custom";
export type DetailLevel = "low" | "medium" | "ultra";
export type DepthLevel = "flat" | "medium" | "deep";

export interface ProcessingSettings {
  shapeMode: ShapeMode;
  density: number;
  depth: DepthLevel;
  lighting: LightingMode;
  colorMode: ColorMode;
  detailLevel: DetailLevel;
  customPalette?: string[];
  aiPrompt?: string;
}

export interface Point {
  x: number;
  y: number;
  r: number;
  color: string;
  opacity: number;
  size: number;
  shape: Exclude<ShapeMode, "adaptive">;
  depth: number;
}

export interface ProcessingState {
  status: "idle" | "analyzing" | "generating" | "done" | "error";
  progress: number;
  stage: string;
  error?: string;
}

export interface ImageAnalysis {
  hasText: boolean;
  hasFace: boolean;
  edgeMap: ImageData | null;
  depthMap: number[][];
  lightDirection: { x: number; y: number };
  dominantColors: string[];
  _edges: Float32Array;
  _depth: Float32Array;
}

export interface SavedProject {
  id: string;
  name: string;
  originalUrl: string;
  resultUrl: string;
  settings: ProcessingSettings;
  createdAt: number;
}
