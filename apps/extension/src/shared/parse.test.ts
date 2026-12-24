import { describe, expect, it } from 'vitest';
import { clampInt, parseApiUrl, parseSalary } from './parse';

describe('parseSalary', () => {
  it.each([
    ['60000', 60_000],
    ['60,000', 60_000],
    ['60.000', 60_000],
    ['60 000', 60_000],
    ['€60,000', 60_000],
    ['60.000 €', 60_000],
    ['60000 EUR', 60_000],
    ['60k', 60_000],
    ['62,5k', 62_500],
    ['62.5K', 62_500],
    ['1.234.567', 1_234_567],
    ['60.000,50', 60_000.5],
    ['60000.5', 60_000.5],
    ['60,000 / year', 60_000],
  ])('reads %s', (text, expected) => {
    expect(parseSalary(text)).toBe(expected);
  });

  it.each(['', 'abc', '0', '-5000', '60k k', '1.23.456', '60,000-75,000'])('refuses %s', (text) => {
    expect(parseSalary(text)).toBeNull();
  });
});

describe('parseApiUrl', () => {
  it('adds a scheme and drops a trailing slash', () => {
    expect(parseApiUrl('localhost:3000')).toBe('http://localhost:3000');
    expect(parseApiUrl(' http://localhost:3000/ ')).toBe('http://localhost:3000');
    expect(parseApiUrl('api.example.com')).toBe('https://api.example.com');
    expect(parseApiUrl('https://api.example.com/v/')).toBe('https://api.example.com/v');
  });

  it('refuses what is not a web address', () => {
    expect(parseApiUrl('')).toBeNull();
    expect(parseApiUrl('ftp://example.com')).toBeNull();
    expect(parseApiUrl('http://')).toBeNull();
  });
});

describe('clampInt', () => {
  it('keeps a number within its limits', () => {
    expect(clampInt(9, 0, 5, 0)).toBe(5);
    expect(clampInt(-1, 0, 5, 0)).toBe(0);
    expect(clampInt(2.6, 0, 5, 0)).toBe(3);
    expect(clampInt(Number.NaN, 16, 100, 30)).toBe(30);
  });
});
