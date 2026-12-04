export function wipeBytes(bytes: Uint8Array | null | undefined): void {
  bytes?.fill(0);
}
