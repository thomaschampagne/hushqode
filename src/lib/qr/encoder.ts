import qrcode from "qrcode-generator";
import { QrCapacityError, type QrMatrix, type QrOptions } from "./types";

qrcode.stringToBytes = (value: string): number[] => [...new TextEncoder().encode(value)];

export function encodeQr(text: string, options: QrOptions): QrMatrix {
  if (typeof text !== "string" || text.length === 0) {
    throw new QrCapacityError("Enter text or a secret first.");
  }

  try {
    const code = qrcode((options.typeNumber ?? 0) as 0, options.errorCorrection);
    code.addData(text, "Byte");
    code.make();
    const size = code.getModuleCount();
    const modules: boolean[][] = [];
    for (let row = 0; row < size; row += 1) {
      const line: boolean[] = [];
      for (let column = 0; column < size; column += 1) {
        line.push(code.isDark(row, column));
      }
      modules.push(line);
    }
    return { size, modules };
  } catch {
    throw new QrCapacityError();
  }
}
