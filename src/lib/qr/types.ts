export type ErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export type QrOptions = {
  errorCorrection: ErrorCorrectionLevel;
  typeNumber?: number;
};

export type QrMatrix = {
  size: number;
  modules: boolean[][];
};

export class QrCapacityError extends Error {
  constructor(message = "This text is too long for the selected error correction level.") {
    super(message);
    this.name = "QrCapacityError";
  }
}
