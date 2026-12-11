import { describe, expect, it } from 'vitest';
import { readableTextOn } from './venue-page';

describe('readableTextOn', () => {
  it('uses dark text on light brand colors', () => {
    expect(readableTextOn('#C6FF2E')).toBe('#0B0B0F'); // signal lime
    expect(readableTextOn('#FFFFFF')).toBe('#0B0B0F');
  });

  it('uses white text on dark brand colors', () => {
    expect(readableTextOn('#000000')).toBe('#FFFFFF');
    expect(readableTextOn('#5A0F1E')).toBe('#FFFFFF'); // oxblood
  });
});
