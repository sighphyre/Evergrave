import { describe, expect, it } from 'vitest';
import { elapsedSeconds } from './time';

describe('simulation time', () => {
  it.each([[0, 0], [500, 0.5], [1000, 1], [2500, 2.5]])('converts %s milliseconds to %s seconds', (ms, seconds) => {
    expect(elapsedSeconds(ms)).toBe(seconds);
  });
  it.each([-1, NaN, Infinity, -Infinity])('rejects invalid elapsed time: %s', (ms) => {
    expect(() => elapsedSeconds(ms)).toThrow(RangeError);
  });
});
