import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTapResult } from './tap-result.mjs';
test('rejects empty output and SQL command output without assertions', () => {
 assert.deepEqual(parseTapResult(''), { assertions:0, passed:false });
 assert.deepEqual(parseTapResult('BEGIN\nDO\nROLLBACK'), { assertions:0, passed:false });
});
test('counts real TAP assertions and rejects failed or incomplete plans', () => {
 assert.deepEqual(parseTapResult('ok 1 - first\nok 2 - second\n1..2'), { assertions:2, passed:true });
 assert.deepEqual(parseTapResult('not ok 1 - denied\n1..1'), { assertions:1, passed:false });
 assert.deepEqual(parseTapResult('ok 1\n# Looks like you planned 2 tests but ran 1'), { assertions:1, passed:false });
});
