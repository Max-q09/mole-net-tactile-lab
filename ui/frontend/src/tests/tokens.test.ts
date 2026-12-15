// @ts-expect-error node built-in in vitest
import fs from 'node:fs';
// @ts-expect-error node built-in in vitest
import path from 'node:path';
import { describe, expect, it } from 'vitest';

function parseTokens(css: string, selector: string): Record<string, string> {
  const idx = css.indexOf(selector);
  if (idx < 0) throw new Error(`Selector ${selector} not found`);
  const start = css.indexOf('{', idx);
  const end = css.indexOf('}', start);
  const block = css.slice(start + 1, end);
  const out: Record<string, string> = {};
  for (const line of block.split('\n')) {
    const m = line.match(/--([a-z0-9-]+)\s*:\s*([^;]+);/i);
    if (m) out[`--${m[1]}`] = m[2].trim();
  }
  return out;
}

function resolveHex(val: string, map: Record<string, string>): string {
  if (val.startsWith('var(')) {
    const key = val.slice(4, -1).trim();
    return resolveHex(map[key], map);
  }
  return val;
}

function relLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relLuminance(hex1);
  const l2 = relLuminance(hex2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

describe('Design tokens WCAG contrast', () => {
  const css = fs.readFileSync(path.resolve('src/styles/tokens.css'), 'utf8');
  const dark = parseTokens(css, "[data-theme='dark']");
  const light = parseTokens(css, "[data-theme='light']");

  const pairs: [string, string][] = [
    ['--text', '--bg'],
    ['--text', '--surface'],
    ['--text-muted', '--bg'],
    ['--text-muted', '--surface'],
    ['--accent', '--bg'],
    ['--accent', '--surface'],
    ['--accent-contrast', '--accent'],
    ['--warn', '--surface'],
    ['--danger', '--surface'],
  ];

  for (const [themeName, tokens] of [
    ['dark', dark],
    ['light', light],
  ] as const) {
    it(`${themeName} theme meets >= 4.5:1 contrast for all required pairs`, () => {
      for (const [fg, bg] of pairs) {
        const fgHex = resolveHex(tokens[fg], tokens);
        const bgHex = resolveHex(tokens[bg], tokens);
        const ratio = contrastRatio(fgHex, bgHex);
        expect(ratio, `${themeName} ${fg} (${fgHex}) on ${bg} (${bgHex}) = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});
