import test from 'node:test';
import assert from 'node:assert/strict';
import { clean, initials, parseAuthors, parseBibtex } from '../src/lib/bibtex.js';

test('reads braces, quotes, bare values and one-line entries', () => {
  const [a, b] = parseBibtex(`% note about user@example.com\n@Article{k1, title="A {B} \\"o", year=2024, month=feb,\n doi={10.1/a_b}}\n@inproceedings{k2,\n title={X {Y {Z}}},\n year = {2023}\n}`);
  assert.deepEqual([a.key, a.fields.year, a.fields.month, a.fields.doi], ['k1', '2024', 'feb', '10.1/a_b']);
  assert.equal(b.fields.title, 'X {Y {Z}}');
});
test('turns LaTeX into text', () => {
  assert.equal(clean('{\\"O}{\\u{g}}men and Garc{\\\'\\i}a \\& S{\\o}ren \\emph{in vivo} 1--2'), 'Öğmen and García & Søren in vivo 1–2');
});
test('reads author name styles', () => {
  assert.deepEqual(parseAuthors('Moroze, Ezekiel and Dat-Thanh N. Nguyen and {The PPMI Group} and others'), [
    { family: 'Moroze', given: 'Ezekiel' }, { family: 'Nguyen', given: 'Dat-Thanh N.' },
    { family: 'The PPMI Group', given: '' }, { family: 'et al.', given: '' },
  ]);
  assert.equal(initials('Dat-Thanh N.'), 'DTN');
});
test('explains broken entries', () => {
  assert.throws(() => parseBibtex('@article{k, title={x}'), /line 1.*closing/);
  assert.throws(() => parseBibtex('@article{k, title={x} year 2020}'), /missing comma/);
});
