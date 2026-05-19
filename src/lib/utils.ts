export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(" ");
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function rgbToHex(r: number, g: number, b: number): string {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
    : null;
}

export function getPixelColor(
  imageData: ImageData,
  x: number,
  y: number
): { r: number; g: number; b: number; a: number } {
  const idx = (Math.round(y) * imageData.width + Math.round(x)) * 4;
  return {
    r: imageData.data[idx],
    g: imageData.data[idx + 1],
    b: imageData.data[idx + 2],
    a: imageData.data[idx + 3],
  };
}

export function getLuminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string): void {
  const link = document.createElement("a");
  link.download = filename;
  link.href = canvas.toDataURL("image/png");
  link.click();
}

export function canvasToSVG(
  points: Array<{ x: number; y: number; size: number; color: string; opacity: number; shape: string }>,
  width: number,
  height: number
): string {
  const shapes = points
    .map(({ x, y, size, color, opacity, shape }) => {
      const attrs = `fill="${color}" opacity="${opacity.toFixed(2)}"`;
      switch (shape) {
        case "circle":
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size / 2).toFixed(1)}" ${attrs}/>`;
        case "square": {
          const half = size / 2;
          return `<rect x="${(x - half).toFixed(1)}" y="${(y - half).toFixed(1)}" width="${size.toFixed(1)}" height="${size.toFixed(1)}" ${attrs}/>`;
        }
        case "triangle": {
          const h = size * 0.866;
          const pts = `${x.toFixed(1)},${(y - h / 2).toFixed(1)} ${(x - size / 2).toFixed(1)},${(y + h / 2).toFixed(1)} ${(x + size / 2).toFixed(1)},${(y + h / 2).toFixed(1)}`;
          return `<polygon points="${pts}" ${attrs}/>`;
        }
        case "hexagon": {
          const pts = Array.from({ length: 6 }, (_, i) => {
            const angle = (Math.PI / 3) * i - Math.PI / 6;
            return `${(x + (size / 2) * Math.cos(angle)).toFixed(1)},${(y + (size / 2) * Math.sin(angle)).toFixed(1)}`;
          }).join(" ");
          return `<polygon points="${pts}" ${attrs}/>`;
        }
        default:
          return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(size / 2).toFixed(1)}" ${attrs}/>`;
      }
    })
    .join("\n");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<rect width="${width}" height="${height}" fill="#080810"/>
${shapes}
</svg>`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
