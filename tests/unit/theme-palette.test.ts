import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('uses the LobeHub background palette in both themes', () => {
  const css = readFileSync('src/config/style/theme.css', 'utf8');
  const [light, dark] = css.split(/^\.dark \{/m);
  const palette = (theme: string) =>
    [...theme.matchAll(/^  --(background|card|muted|popover): (#[a-f0-9]+);/gm)]
      .map(([, role, color]) => [role, color]);
  assert.deepEqual(palette(light), [
    ['background', '#f8f8f8'],
    ['card', '#ffffff'],
    ['popover', '#ffffff'],
    ['muted', '#fbfbfb'],
  ]);
  assert.deepEqual(palette(dark), [
    ['background', '#000000'],
    ['card', '#0d0d0d'],
    ['popover', '#1a1a1a'],
    ['muted', '#060606'],
  ]);
});
