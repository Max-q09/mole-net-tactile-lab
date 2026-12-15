import { describe, expect, it } from 'vitest';
import { formatAccuracy, formatCount, formatMs, formatPoints } from '../lib/format';

describe('format helpers', () => {
  it('formats accuracy as 1-decimal percentage', () => {
    expect(formatAccuracy(0.9342)).toBe('93.4%');
    expect(formatAccuracy(0)).toBe('0.0%');
    expect(formatAccuracy(null)).toBe('—');
  });

  it('formats points with sign and 1 decimal', () => {
    expect(formatPoints(-2.14)).toBe('-2.1 pts');
    expect(formatPoints(1.5)).toBe('+1.5 pts');
    expect(formatPoints(0)).toBe('0.0 pts');
  });

  it('formats milliseconds (1 decimal below 100, integer >= 100)', () => {
    expect(formatMs(0.84)).toBe('0.8 ms');
    expect(formatMs(99.94)).toBe('99.9 ms');
    expect(formatMs(100)).toBe('100 ms');
    expect(formatMs(124.6)).toBe('125 ms');
    expect(formatMs(null)).toBe('—');
  });

  it('formats counts as integers', () => {
    expect(formatCount(40)).toBe('40');
    expect(formatCount(79.6)).toBe('80');
    expect(formatCount(undefined)).toBe('—');
  });
});
