import { describe, expect, test } from "bun:test";
import { renderQrToCanvas } from "./render";
import { encodeQr } from "./encoder";

function fakeCanvas() {
  const calls: Array<[number, number, number, number]> = [];
  const context = {
    fillStyle: "",
    fillRect(x: number, y: number, width: number, height: number) {
      calls.push([x, y, width, height]);
    },
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: (kind: string) => (kind === "2d" ? context : null),
  } as unknown as HTMLCanvasElement;
  return { canvas, calls };
}

describe("QR renderer", () => {
  test("renders a white background and black modules with a quiet zone", () => {
    const matrix = encodeQr("test", { errorCorrection: "M" });
    const { canvas, calls } = fakeCanvas();
    renderQrToCanvas(canvas, matrix, { moduleSize: 4, quietZone: 4 });
    expect(canvas.width).toBe((matrix.size + 8) * 4);
    expect(canvas.height).toBe(canvas.width);
    expect(calls[0]).toEqual([0, 0, canvas.width, canvas.height]);
    expect(calls.length).toBeGreaterThan(1);
    expect(calls.slice(1).every(([x, y]) => x >= 16 && y >= 16)).toBe(true);
  });

  test("never renders a quiet zone below four modules", () => {
    const matrix = encodeQr("test", { errorCorrection: "M" });
    const { canvas } = fakeCanvas();
    renderQrToCanvas(canvas, matrix, { moduleSize: 2, quietZone: 0 });
    expect(canvas.width).toBe((matrix.size + 8) * 2);
  });
});
