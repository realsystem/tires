/**
 * Regression tests for issues found in the code review:
 * CSV export crash, import validation, implausible tire sizes, embed-code injection.
 */

import { test } from 'node:test';
import assert from 'node:assert';
import { parseTireSize } from '../../src/engine/tireParser.js';
import { calculateTireComparison } from '../../src/engine/tireCalculator.js';
import { generateAdvisory } from '../../src/engine/advisoryEngine.js';
import { exportToCSV, csvCell, validateImportData } from '../../src/utils/exportImport.js';
import { buildEmbedCode, sanitizeEmbedWidth, sanitizeEmbedHeight } from '../../src/utils/embedCode.js';

function makeResults(formData = {}) {
  const comparison = calculateTireComparison(
    parseTireSize('265/70R17'),
    parseTireSize('285/75R17'),
    { axleGearRatio: 4.1 },
    {},
    'weekend_trail'
  );
  const advisory = generateAdvisory(comparison, 'weekend_trail', { suspensionType: 'ifs' });
  return { comparison, advisory, compatibility: { isValid: true, warnings: [] }, formData };
}

/** Run exportToCSV with just enough browser globals, and return the file text it produced. */
async function runCsvExport(results) {
  let blob;
  const savedCreate = URL.createObjectURL;
  const savedRevoke = URL.revokeObjectURL;
  const savedDocument = globalThis.document;
  URL.createObjectURL = (b) => { blob = b; return 'blob:test'; };
  URL.revokeObjectURL = () => {};
  globalThis.document = {
    createElement: () => ({ click() {} }),
    body: { appendChild() {}, removeChild() {} }
  };
  try {
    exportToCSV(results);
  } finally {
    URL.createObjectURL = savedCreate;
    URL.revokeObjectURL = savedRevoke;
    globalThis.document = savedDocument;
  }
  return blob.text();
}

test('CSV export works on real results (used to throw "reading \'current\'")', async () => {
  const csv = await runCsvExport(makeResults({ vehicleType: 'Toyota Tacoma' }));
  assert.match(csv, /^Offroad Tire & Gear Ratio Engineering Tool - Results Export/);
  assert.match(csv, /Tire Size,265\/70R17,285\/75R17/);
  assert.match(csv, /RPM @ 65 mph,/);
});

test('CSV export quotes cells that contain commas', async () => {
  const csv = await runCsvExport(makeResults({ vehicleType: 'Toyota Tacoma', vehicleLabel: 'SR5, TRD' }));
  assert.match(csv, /Vehicle,"Toyota Tacoma — SR5, TRD"/);
});

test('csvCell follows RFC 4180 quoting', () => {
  assert.strictEqual(csvCell('plain'), 'plain');
  assert.strictEqual(csvCell(12.5), '12.5');
  assert.strictEqual(csvCell(null), '');
  assert.strictEqual(csvCell('a,b'), '"a,b"');
  assert.strictEqual(csvCell('say "hi"'), '"say ""hi"""');
  assert.strictEqual(csvCell('two\nlines'), '"two\nlines"');
});

test('import validation accepts a file the app exported itself', () => {
  const results = makeResults({ currentTireSize: '265/70R17' });
  const exported = JSON.parse(JSON.stringify({ version: '1.0', formData: results.formData, results }));
  assert.strictEqual(validateImportData(exported), null);
});

test('import validation rejects files that would crash the results screen', () => {
  const results = makeResults();
  const good = () => JSON.parse(JSON.stringify({ version: '1.0', formData: {}, results }));

  assert.ok(validateImportData(null));
  assert.ok(validateImportData([]));
  assert.ok(validateImportData({ version: '1.0', formData: {}, results: {} }), 'empty results');
  assert.ok(validateImportData({ version: '1.0', formData: [], results: results }), 'formData must be an object');

  for (const key of ['current', 'new', 'differences', 'speedometerError', 'clearance']) {
    const data = good();
    delete data.results.comparison[key];
    assert.ok(validateImportData(data), `missing comparison.${key}`);
  }

  const noAdvisory = good();
  delete noAdvisory.results.advisory;
  assert.ok(validateImportData(noAdvisory), 'missing advisory');

  const noTireText = good();
  noTireText.results.comparison.current.formatted = undefined;
  assert.ok(validateImportData(noTireText), 'missing tire size text');
});

test('parser rejects sizes that are not real tires', () => {
  for (const bad of ['0/0R0', '265/70R1', '999/99R99', '15x10.50R17', '265/0R17', '0/70R17', '35x1.50R17']) {
    assert.throws(() => parseTireSize(bad), /not realistic/, bad);
  }
});

test('parser still accepts real sizes, including load index suffixes and flotation', () => {
  for (const good of ['265/70R17', 'LT315/70R17', 'P265/70R17', '285/75r16', '35x12.50R17', '33x10.50-15', '40x13.50R17', '265/70R17 109S']) {
    const tire = parseTireSize(good);
    assert.ok(Number.isFinite(tire.diameter) && tire.diameter > 0, good);
  }
});

test('embed width and height are reduced to plain numbers', () => {
  assert.strictEqual(sanitizeEmbedWidth('100%'), '100%');
  assert.strictEqual(sanitizeEmbedWidth('600'), '600px');
  assert.strictEqual(sanitizeEmbedWidth(' 800px '), '800px');
  assert.strictEqual(sanitizeEmbedWidth('100%" onload="alert(1)'), '100%');
  assert.strictEqual(sanitizeEmbedWidth('150%'), '100%');
  assert.strictEqual(sanitizeEmbedWidth('5'), '100%');
  assert.strictEqual(sanitizeEmbedWidth(''), '100%');

  assert.strictEqual(sanitizeEmbedHeight('400'), 400);
  assert.strictEqual(sanitizeEmbedHeight('650px'), 650);
  assert.strictEqual(sanitizeEmbedHeight('400" onload="x'), 400);
  assert.strictEqual(sanitizeEmbedHeight('-5'), 400);
  assert.strictEqual(sanitizeEmbedHeight('1e5'), 400);
});

test('embed code cannot be broken out of its attributes', () => {
  const code = buildEmbedCode('https://overlandn.com/tires/embed.html?current=265%2F70R17', '100%" onload="alert(1)', '400');
  assert.ok(!code.includes('onload'), code);
  assert.match(code, /^<iframe src="https:\/\/overlandn\.com\/tires\/embed\.html\?current=265%2F70R17" width="100%" height="400px" /);

  const quoted = buildEmbedCode('https://x.test/?a="><script>', '600', '400');
  assert.ok(!quoted.includes('"><script>'), quoted);
});
