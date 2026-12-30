/* Additional document/prepaint and palette checks, independent of Angular's DOM emulator. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('src/index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
assert(html.indexOf('<script>') < html.indexOf('<body'));
for (const [saved, systemDark, expected] of [
  ['light', true, 'light'], ['dark', false, 'dark'], ['system', true, 'dark'],
  [null, false, 'light'], ['invalid', true, 'dark'], ['blocked', true, 'dark'],
]) {
  const document = { documentElement: { dataset: {}, style: {} } };
  vm.runInNewContext(script, {
    document,
    localStorage: { getItem: () => { if (saved === 'blocked') throw Error('Blocked'); return saved; } },
    matchMedia: () => ({ matches: systemDark }),
  });
  assert.equal(document.documentElement.dataset.theme, expected);
  assert.equal(document.documentElement.style.colorScheme, expected);
}
const css = fs.readFileSync('src/theme.css', 'utf8');
const dark = css.match(/:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/)[1];
const tokens = Object.fromEntries([...dark.matchAll(/--bloom-([\w-]+): (#[\dA-Fa-f]{6});/g)].map(m => [m[1], m[2]]));
function luminance(hex) {
  const rgb = hex.slice(1).match(/../g).map(c => parseInt(c, 16) / 255)
    .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return rgb[0] * .2126 + rgb[1] * .7152 + rgb[2] * .0722;
}
function contrast(a, b) {
  const pair = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (pair[0] + .05) / (pair[1] + .05);
}
let count = 0;
for (const background of ['cream', 'parchment', 'card', 'paper', 'white-surface', 'success', 'blossom', 'lavender', 'profile-green', 'profile-rose', 'profile-blue', 'profile-gold', 'profile-purple']) {
  for (const foreground of ['ink', 'ink-soft', 'forest', 'moss']) {
    const ratio = contrast(tokens[foreground], tokens[background]);
    assert(ratio >= 4.5, `${foreground} on ${background}: ${ratio.toFixed(2)}:1`);
    count++;
  }
}
for (const background of ['moss', 'forest-fill', 'inverse', 'danger-fill']) {
  assert(contrast(tokens['on-accent'], tokens[background]) >= 4.5);
  count++;
}
console.log(`PASS: 6 prepaint scenarios; ${count} Dark text/surface contrast pairs meet WCAG AA 4.5:1.`);
