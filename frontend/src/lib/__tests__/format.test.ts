import { describe, expect, it } from 'vitest';
import { formatBytes, formatDuration } from '@/lib/format';

describe('formatDuration', () => {
  it('handles sub-millisecond', () => {
    expect(formatDuration(0)).toBe('<1 ms');
  });
  it('formats milliseconds', () => {
    expect(formatDuration(42)).toBe('42 ms');
  });
  it('formats seconds with 2 fractional digits below 10s', () => {
    expect(formatDuration(2_345)).toMatch(/2\.\d{2} s/);
  });
  it('formats minutes', () => {
    expect(formatDuration(125_000)).toBe('2m 5s');
  });
});

describe('formatBytes', () => {
  it('formats bytes', () => {
    expect(formatBytes(800)).toBe('800 B');
  });
  it('formats kilobytes', () => {
    expect(formatBytes(2048)).toBe('2.0 KB');
  });
  it('formats megabytes', () => {
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});
