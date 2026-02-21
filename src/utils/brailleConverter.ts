import type { BrailleCell, BrailleData } from "../types";

const BRAILLE_BASE = 0x2800;

// Braille dot layout in a 2x4 grid:
//   col0  col1
//   dot1  dot4   row0
//   dot2  dot5   row1
//   dot3  dot6   row2
//   dot7  dot8   row3
const DOT_MAP = [
  [0x01, 0x08], // row 0
  [0x02, 0x10], // row 1
  [0x04, 0x20], // row 2
  [0x40, 0x80], // row 3
] as const;

interface ConvertOptions {
  cols?: number;
  rows?: number;
  threshold?: number;
}

export function canvasToBraille(
  sourceCanvas: HTMLCanvasElement,
  options: ConvertOptions = {},
): BrailleData {
  const { cols = 80, rows = 24, threshold = 50 } = options;

  const brailleWidth = cols * 2;
  const brailleHeight = rows * 4;

  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const ctx = sourceCanvas.getContext("2d")!;
  const imageData = ctx.getImageData(0, 0, srcW, srcH);
  const pixels = imageData.data;

  const blockW = srcW / brailleWidth;
  const blockH = srcH / brailleHeight;

  const result: BrailleData = [];

  for (let row = 0; row < rows; row++) {
    const line: BrailleCell[] = [];
    for (let col = 0; col < cols; col++) {
      const startX = col * 2;
      const startY = row * 4;

      let code = 0;
      let totalR = 0,
        totalG = 0,
        totalB = 0;
      let activeCount = 0;

      for (let dy = 0; dy < 4; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          const dotX = startX + dx;
          const dotY = startY + dy;

          const x0 = Math.floor(dotX * blockW);
          const y0 = Math.floor(dotY * blockH);
          const x1 = Math.floor((dotX + 1) * blockW);
          const y1 = Math.floor((dotY + 1) * blockH);

          let avgR = 0,
            avgG = 0,
            avgB = 0,
            avgA = 0;
          let count = 0;
          for (let py = y0; py < y1; py++) {
            for (let px = x0; px < x1; px++) {
              const idx = (py * srcW + px) * 4;
              avgR += pixels[idx]!;
              avgG += pixels[idx + 1]!;
              avgB += pixels[idx + 2]!;
              avgA += pixels[idx + 3]!;
              count++;
            }
          }

          if (count > 0) {
            avgR /= count;
            avgG /= count;
            avgB /= count;
            avgA /= count;
          }

          const brightness = avgR * 0.299 + avgG * 0.587 + avgB * 0.114;

          if (avgA > 128 && brightness > threshold) {
            code |= DOT_MAP[dy]![dx]!;
            totalR += avgR;
            totalG += avgG;
            totalB += avgB;
            activeCount++;
          }
        }
      }

      const color =
        activeCount > 0
          ? {
              r: Math.round(totalR / activeCount),
              g: Math.round(totalG / activeCount),
              b: Math.round(totalB / activeCount),
            }
          : { r: 0, g: 0, b: 0 };

      line.push({
        char: String.fromCharCode(BRAILLE_BASE + code),
        color,
      });
    }
    result.push(line);
  }

  return result;
}

export function brailleToPrintf(brailleData: BrailleData): string {
  if (!brailleData || brailleData.length === 0) return "";

  const lines: string[] = [];

  for (const row of brailleData) {
    let line = "";
    let lastColor: string | null = null;

    for (const { char, color } of row) {
      const colorKey = `${color.r};${color.g};${color.b}`;

      if (char === "\u2800") {
        line += " ";
        lastColor = null;
      } else {
        if (colorKey !== lastColor) {
          line += `\\e[38;2;${colorKey}m`;
          lastColor = colorKey;
        }
        line += char;
      }
    }

    if (lastColor) {
      line += "\\e[0m";
    }

    line = line.replace(/ +$/, "");
    lines.push(line);
  }

  while (lines.length > 0 && lines[lines.length - 1] === "") {
    lines.pop();
  }

  return lines.map((l) => `printf '${l}\\n'`).join("\n");
}
