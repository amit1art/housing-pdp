import type {
  ProcessingSettings,
  Point,
  ImageAnalysis,
  ShapeMode,
} from "@/types";
import { getLuminance, clamp, lerp } from "./utils";

// Sobel edge detection
function computeEdgeMap(imageData: ImageData): Float32Array {
  const { width, height, data } = imageData;
  const edges = new Float32Array(width * height);
  const gray = new Float32Array(width * height);

  for (let i = 0; i < width * height; i++) {
    gray[i] = getLuminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) / 255;
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const gx =
        -gray[(y - 1) * width + (x - 1)] +
        gray[(y - 1) * width + (x + 1)] +
        -2 * gray[y * width + (x - 1)] +
        2 * gray[y * width + (x + 1)] +
        -gray[(y + 1) * width + (x - 1)] +
        gray[(y + 1) * width + (x + 1)];

      const gy =
        -gray[(y - 1) * width + (x - 1)] +
        -2 * gray[(y - 1) * width + x] +
        -gray[(y - 1) * width + (x + 1)] +
        gray[(y + 1) * width + (x - 1)] +
        2 * gray[(y + 1) * width + x] +
        gray[(y + 1) * width + (x + 1)];

      edges[y * width + x] = Math.sqrt(gx * gx + gy * gy);
    }
  }

  return edges;
}

// Simplified depth map from luminance + edge proximity
function computeDepthMap(imageData: ImageData, edges: Float32Array): Float32Array {
  const { width, height, data } = imageData;
  const depth = new Float32Array(width * height);

  // Use luminance as a rough depth proxy
  for (let i = 0; i < width * height; i++) {
    const lum = getLuminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) / 255;
    const edgeBoost = edges[i] * 2;
    depth[i] = clamp(lum * 0.7 + edgeBoost * 0.3, 0, 1);
  }

  // Vertical bias — upper portion tends to be background (smaller)
  for (let y = 0; y < height; y++) {
    const verticalBias = 1 - y / height;
    for (let x = 0; x < width; x++) {
      depth[y * width + x] = lerp(depth[y * width + x], verticalBias, 0.15);
    }
  }

  return depth;
}

// Detect dominant light direction from brightest region
function detectLightDirection(imageData: ImageData): { x: number; y: number } {
  const { width, height, data } = imageData;
  let totalX = 0, totalY = 0, totalW = 0;

  const step = 4;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      const lum = getLuminance(data[i], data[i + 1], data[i + 2]);
      if (lum > 200) {
        totalX += x * lum;
        totalY += y * lum;
        totalW += lum;
      }
    }
  }

  if (totalW === 0) return { x: -0.5, y: -0.5 };
  const cx = totalX / totalW / width - 0.5;
  const cy = totalY / totalW / height - 0.5;
  const len = Math.sqrt(cx * cx + cy * cy) || 1;
  return { x: cx / len, y: cy / len };
}

// Apply lighting tint to color
function applyLighting(
  r: number,
  g: number,
  b: number,
  lightFactor: number,
  lighting: ProcessingSettings["lighting"]
): [number, number, number] {
  switch (lighting) {
    case "dramatic": {
      const contrast = 1.5;
      const mid = 128;
      return [
        clamp((r - mid) * contrast + mid, 0, 255),
        clamp((g - mid) * contrast + mid, 0, 255),
        clamp((b - mid) * contrast + mid, 0, 255),
      ];
    }
    case "golden-hour": {
      return [
        clamp(r * 1.15, 0, 255),
        clamp(g * 1.0, 0, 255),
        clamp(b * 0.75, 0, 255),
      ];
    }
    case "neon": {
      const maxC = Math.max(r, g, b);
      const factor = maxC > 0 ? 255 / maxC : 1;
      return [
        clamp(r * factor * (lightFactor * 0.5 + 0.5), 0, 255),
        clamp(g * factor * (lightFactor * 0.5 + 0.5), 0, 255),
        clamp(b * factor * (lightFactor * 0.5 + 0.5), 0, 255),
      ];
    }
    case "cinematic": {
      return [
        clamp(r * 0.95 + 5, 0, 255),
        clamp(g * 0.88, 0, 255),
        clamp(b * 0.75 + 15, 0, 255),
      ];
    }
    default:
      return [r, g, b];
  }
}

// Apply color mode
function applyColorMode(
  r: number,
  g: number,
  b: number,
  mode: ProcessingSettings["colorMode"],
  palette?: string[]
): [number, number, number] {
  switch (mode) {
    case "monochrome": {
      const l = getLuminance(r, g, b);
      return [l, l, l];
    }
    case "vibrant": {
      const l = getLuminance(r, g, b) / 255;
      const factor = 1.4;
      return [
        clamp(128 + (r - 128) * factor, 0, 255),
        clamp(128 + (g - 128) * factor, 0, 255),
        clamp(128 + (b - 128) * factor, 0, 255),
      ];
    }
    case "pastel": {
      return [
        clamp(r * 0.6 + 100, 0, 255),
        clamp(g * 0.6 + 100, 0, 255),
        clamp(b * 0.6 + 100, 0, 255),
      ];
    }
    default:
      return [r, g, b];
  }
}

// Determine shape for adaptive mode
function getAdaptiveShape(
  edgeStrength: number,
  depthValue: number,
  x: number,
  y: number,
  width: number,
  height: number
): Exclude<ShapeMode, "adaptive"> {
  if (edgeStrength > 0.4) return "square";
  if (depthValue > 0.7) return "circle";
  const gridPos = (Math.floor(x / 20) + Math.floor(y / 20)) % 3;
  if (gridPos === 0) return "hexagon";
  if (gridPos === 1) return "triangle";
  return "circle";
}

function poisson2D(width: number, height: number, minDist: number): Array<[number, number]> {
  const cellSize = minDist / Math.SQRT2;
  const gridW = Math.ceil(width / cellSize);
  const gridH = Math.ceil(height / cellSize);
  const grid: Array<[number, number] | null> = new Array(gridW * gridH).fill(null);
  const active: Array<[number, number]> = [];
  const points: Array<[number, number]> = [];

  const first: [number, number] = [Math.random() * width, Math.random() * height];
  const gx = Math.floor(first[0] / cellSize);
  const gy = Math.floor(first[1] / cellSize);
  grid[gy * gridW + gx] = first;
  active.push(first);
  points.push(first);

  while (active.length > 0) {
    const idx = Math.floor(Math.random() * active.length);
    const point = active[idx];
    let found = false;

    for (let k = 0; k < 30; k++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = minDist * (1 + Math.random());
      const nx = point[0] + Math.cos(angle) * mag;
      const ny = point[1] + Math.sin(angle) * mag;

      if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue;

      const ngx = Math.floor(nx / cellSize);
      const ngy = Math.floor(ny / cellSize);
      let ok = true;

      for (let dy = -2; dy <= 2 && ok; dy++) {
        for (let dx = -2; dx <= 2 && ok; dx++) {
          const checkX = ngx + dx;
          const checkY = ngy + dy;
          if (checkX < 0 || checkX >= gridW || checkY < 0 || checkY >= gridH) continue;
          const neighbor = grid[checkY * gridW + checkX];
          if (!neighbor) continue;
          const dist = Math.hypot(nx - neighbor[0], ny - neighbor[1]);
          if (dist < minDist) ok = false;
        }
      }

      if (ok) {
        grid[ngy * gridW + ngx] = [nx, ny];
        active.push([nx, ny]);
        points.push([nx, ny]);
        found = true;
        break;
      }
    }

    if (!found) active.splice(idx, 1);
  }

  return points;
}

export function analyzeImage(imageData: ImageData): ImageAnalysis {
  const edges = computeEdgeMap(imageData);
  const depth = computeDepthMap(imageData, edges);
  const lightDirection = detectLightDirection(imageData);

  // Collect dominant colors (simple k-means with 6 buckets)
  const { width, height, data } = imageData;
  const colorMap = new Map<string, number>();
  const step = Math.max(1, Math.floor((width * height) / 1000));
  for (let i = 0; i < width * height; i += step) {
    const r = Math.round(data[i * 4] / 32) * 32;
    const g = Math.round(data[i * 4 + 1] / 32) * 32;
    const b = Math.round(data[i * 4 + 2] / 32) * 32;
    const key = `${r},${g},${b}`;
    colorMap.set(key, (colorMap.get(key) ?? 0) + 1);
  }
  const dominantColors = [...colorMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([k]) => {
      const [r, g, b] = k.split(",").map(Number);
      return `rgb(${r},${g},${b})`;
    });

  // Detect text: look for high-contrast horizontal runs
  let hasText = false;
  const horizRuns = new Array(height).fill(0);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (edges[y * width + x] > 0.3) horizRuns[y]++;
    }
    if (horizRuns[y] > width * 0.3) { hasText = true; break; }
  }

  return {
    hasText,
    hasFace: false,
    edgeMap: null,
    depthMap: [],
    lightDirection,
    dominantColors,
    _edges: edges,
    _depth: depth,
  } as ImageAnalysis;
}

export interface GenerateOptions {
  imageData: ImageData;
  settings: ProcessingSettings;
  analysis: ImageAnalysis;
  onProgress?: (progress: number, stage: string) => void;
}

export async function generatePoints(opts: GenerateOptions): Promise<Point[]> {
  const { imageData, settings, analysis, onProgress } = opts;
  const { width, height, data } = imageData;
  const edges = analysis._edges;
  const depth = analysis._depth;

  onProgress?.(5, "Computing density map…");

  const densityBase = settings.density / 100;
  const detailMult = settings.detailLevel === "ultra" ? 1.6 : settings.detailLevel === "medium" ? 1.0 : 0.6;

  // Build a density grid from edge + detail level
  const densityMap = new Float32Array(width * height);
  for (let i = 0; i < densityMap.length; i++) {
    const edgeBoost = edges[i] * 2;
    densityMap[i] = clamp(densityBase + edgeBoost * densityBase * detailMult, 0.01, 1);
  }

  onProgress?.(15, "Placing points…");

  // Base spacing from density
  const baseSpacing = lerp(28, 4, densityBase * detailMult);
  const basePoints = poisson2D(width, height, baseSpacing);

  onProgress?.(40, "Sampling colors…");

  const points: Point[] = [];
  const total = basePoints.length;

  for (let i = 0; i < total; i++) {
    if (i % 1000 === 0) {
      onProgress?.(40 + (i / total) * 40, "Rendering shapes…");
      // Yield to not block UI
      await new Promise((r) => setTimeout(r, 0));
    }

    const [px, py] = basePoints[i];
    const ix = clamp(Math.round(px), 0, width - 1);
    const iy = clamp(Math.round(py), 0, height - 1);
    const idx = (iy * width + ix) * 4;

    let r = data[idx];
    let g = data[idx + 1];
    let b = data[idx + 2];
    const a = data[idx + 3] / 255;

    if (a < 0.1) continue;

    const depthVal = depth[iy * width + ix];
    const edgeVal = edges[iy * width + ix];
    const lum = getLuminance(r, g, b) / 255;

    // Light factor based on detected light direction
    const lightFactor = clamp(
      0.5 + analysis.lightDirection.x * (px / width - 0.5) + analysis.lightDirection.y * (py / height - 0.5),
      0,
      1
    );

    // Apply lighting
    [r, g, b] = applyLighting(r, g, b, lightFactor, settings.lighting);
    // Apply color mode
    [r, g, b] = applyColorMode(r, g, b, settings.colorMode);

    // Size based on depth and detail
    const depthFactor =
      settings.depth === "flat"
        ? 1
        : settings.depth === "medium"
        ? lerp(0.6, 1.4, depthVal)
        : lerp(0.3, 2.0, depthVal);

    const sizeBase = lerp(2, 12, densityBase * depthFactor * detailMult);
    const size = clamp(sizeBase * (0.8 + edgeVal * 0.4), 1.5, 20);

    // Shape selection
    let shape: Exclude<ShapeMode, "adaptive">;
    if (settings.shapeMode === "adaptive") {
      shape = getAdaptiveShape(edgeVal, depthVal, px, py, width, height);
    } else {
      shape = settings.shapeMode as Exclude<ShapeMode, "adaptive">;
    }

    // Opacity based on depth and luminance
    const opacity = clamp(0.5 + depthVal * 0.4 + lum * 0.1, 0.2, 0.95) * a;

    points.push({
      x: px,
      y: py,
      r,
      color: `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`,
      opacity,
      size,
      shape,
      depth: depthVal,
    });
  }

  onProgress?.(90, "Finalizing…");
  return points;
}

export function drawPoints(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  animationProgress = 1
): void {
  const visible = Math.ceil(points.length * animationProgress);

  for (let i = 0; i < visible; i++) {
    const pt = points[i];
    ctx.globalAlpha = pt.opacity * Math.min(1, (visible - i) < 20 ? (visible - i) / 20 : 1);
    ctx.fillStyle = pt.color;

    const x = pt.x;
    const y = pt.y;
    const s = pt.size;
    const h = s * 0.866;

    ctx.beginPath();
    switch (pt.shape) {
      case "circle":
        ctx.arc(x, y, s / 2, 0, Math.PI * 2);
        break;
      case "square":
        ctx.rect(x - s / 2, y - s / 2, s, s);
        break;
      case "triangle":
        ctx.moveTo(x, y - h / 2);
        ctx.lineTo(x - s / 2, y + h / 2);
        ctx.lineTo(x + s / 2, y + h / 2);
        break;
      case "hexagon": {
        for (let j = 0; j < 6; j++) {
          const angle = (Math.PI / 3) * j - Math.PI / 6;
          const px2 = x + (s / 2) * Math.cos(angle);
          const py2 = y + (s / 2) * Math.sin(angle);
          if (j === 0) ctx.moveTo(px2, py2);
          else ctx.lineTo(px2, py2);
        }
        break;
      }
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
