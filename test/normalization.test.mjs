// Pinned test for module `normalization` (src/normalization.mjs).
// Covers: §13.3 static analysis of a normalization sequence: every vector of the T-16 table,
// the starting values by locator language, and the result shape. Skips until the module exists.
import { assert } from './_assert.mjs';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SRC = new URL('../src/normalization.mjs', import.meta.url);

if (existsSync(fileURLToPath(SRC))) {
  const { analyzeSequence } = await import(SRC.href);

  // §13.3 starting values: column is a known single string; any other language is unknown
  const JSON_START = () => ({ type: null, min: 0, exact: false });
  const COLUMN_START = () => ({ type: 'string', min: 0, exact: true });
  // Operations as they appear in a contract (with the arguments the schema requires)
  const ARGS = { split: { separator: ',' }, join: { separator: ',' }, replace: { pattern: 'a', replacement: 'b' },
    'regex-extract': { pattern: '(a)' }, lookup: { values: { a: 'b' } }, coalesce: { arguments: [''] } };
  const ops = (names) => names.map((operation) => ({ operation, ...(ARGS[operation] || {}) }));

  // §13.3 T-16 vectors: operations, kind, max, source, expected
  const V = [
    [['split', 'join'], 'string', 1, 'JSON', 'none'],
    [['split'], 'string', 1, 'JSON', 'FR-304'],
    [['split'], 'string', '*', 'JSON', 'none'],
    [['trim', 'parse-integer'], 'integer', 1, 'JSON', 'none'],
    [['parse-integer', 'trim'], 'integer', 1, 'JSON', 'FR-206@1'],
    [['parse-integer', 'join'], 'string', 1, 'JSON', 'FR-206@1'],
    [['parse-date'], 'datetime', 1, 'JSON', 'FR-304'],
    [['split', 'split', 'flatten'], 'string', '*', 'JSON', 'none'],
    [['split', 'split', 'split'], 'string', '*', 'JSON', 'FR-304'],
    [['split', 'flatten'], 'string', '*', 'JSON', 'none'],
    [['trim'], 'integer', 1, 'JSON', 'none'],
    [['trim'], 'object', 1, 'JSON', 'FR-304'],
    [['join', 'join'], 'string', 1, 'JSON', 'none'],
    [['split', 'flatten'], 'string', '*', 'column', 'FR-206@1'],
    [['join'], 'string', 1, 'column', 'FR-206@0'],
    [['sort'], 'string', '*', 'column', 'FR-206@0'],
    [['adf-to-text'], 'string', 1, 'column', 'FR-206@0'],
    [['split', 'unique', 'join'], 'string', 1, 'column', 'none'],
  ];
  assert(V.length === 18, '§13.3: all 18 vectors of the table are exercised');
  // Two cases derived from the §13.3 rules (not in the table): lookup makes the type unknown, so a later
  // string operation cannot block; coalesce leaves the type unchanged, so it can.
  V.push([['parse-integer', 'lookup', 'trim'], 'integer', 1, 'column', 'none']);
  V.push([['parse-integer', 'coalesce', 'trim'], 'integer', 1, 'column', 'FR-206@2']);

  for (const [names, kind, max, source, expected] of V) {
    const start = source === 'column' ? COLUMN_START() : JSON_START();
    const label = `§13.3 T-16: [${names.join(', ')}] kind=${kind} max=${max} source=${source}`;
    let r, err = null;
    try { r = analyzeSequence(ops(names), kind, max, start); } catch (e) { err = e; }
    assert(err === null && r && typeof r === 'object' && 'blocker' in r && 'advisory' in r, `${label}: returns { blocker, advisory }`);
    if (!r) continue;
    if (expected === 'none') {
      assert(r.blocker === null && r.advisory === null, `${label}: neither blocker nor advisory`);
    } else if (expected === 'FR-304') {
      assert(r.blocker === null && typeof r.advisory === 'string' && r.advisory.length > 0, `${label}: FR-304 advisory (a reason string), no blocker`);
    } else {
      const index = Number(expected.split('@')[1]);
      assert(r.blocker !== null && typeof r.blocker === 'object' && r.blocker.index === index,
        `${label}: FR-206 blocker at index ${index}`);
      assert(r.blocker && typeof r.blocker.reason === 'string' && r.blocker.reason.length > 0, `${label}: blocker carries a reason string`);
      assert(r.advisory === null, `${label}: no advisory when there is a blocker`);
    }
  }

  // does not modify the operations or the starting value it is given
  const o = ops(['split', 'join']);
  const s = COLUMN_START();
  const before = JSON.stringify([o, s]);
  analyzeSequence(o, 'string', 1, s);
  assert(JSON.stringify([o, s]) === before, '§13.3: analyzeSequence does not modify its arguments');
}
