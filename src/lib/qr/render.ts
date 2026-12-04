import type { QrMatrix } from "./types";

export type QrRenderOptions = {
  moduleSize?: number;
  quietZone?: number;
};

const DEFAULT_MODULE_SIZE = 8;
const DEFAULT_QUIET_ZONE = 4;

export function renderQrToCanvas(
  canvas: HTMLCanvasElement,
  matrix: QrMatrix,
  options: QrRenderOptions = {},
): void {
  const moduleSize = Math.max(1, Math.floor(options.moduleSize ?? DEFAULT_MODULE_SIZE));
  const quietZone = Math.max(4, Math.floor(options.quietZone ?? DEFAULT_QUIET_ZONE));
  const totalModules = matrix.size + quietZone * 2;
  const pixels = totalModules * moduleSize;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas 2D rendering is unavailable.");
  }

  canvas.width = pixels;
  canvas.height = pixels;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, pixels, pixels);
  context.fillStyle = "#000000";

  for (let row = 0; row < matrix.size; row += 1) {
    const line = matrix.modules[row];
    if (!line) {
      continue;
    }
    for (let column = 0; column < matrix.size; column += 1) {
      if (line[column]) {
        context.fillRect(
          (column + quietZone) * moduleSize,
          (row + quietZone) * moduleSize,
          moduleSize,
          moduleSize,
        );
      }
    }
  }
}
