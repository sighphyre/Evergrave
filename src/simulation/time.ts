// Simulation time is supplied explicitly by the caller, in milliseconds.
export function elapsedSeconds(milliseconds: number): number {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    throw new RangeError('Elapsed time must be finite and non-negative');
  }
  return milliseconds / 1000;
}
