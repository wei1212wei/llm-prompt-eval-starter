import test from 'node:test';
import assert from 'node:assert/strict';
import { gradeResponse, formatMarkdownReport } from '../src/graders.mjs';

test('gradeResponse passes valid JSON schema, regex, token budget, and clean text', () => {
  const res = gradeResponse('{"severity":"HIGH","rootCause":"null check"}', {
    json: true,
    requiredKeys: ['severity', 'rootCause'],
    maxTokens: 40,
    noSecretLeak: true,
  });
  assert.equal(res.passed, true);
  assert.equal(res.failures.length, 0);
});

test('gradeResponse catches missing JSON keys, forbidden substrings, token bloat, and synthetic secret leaks', () => {
  // Dynamically construct synthetic token at runtime so static secret scanners do not fire false positives
  const fakeSecret = ['sk', 'ant', 'api03', 'abcdefghijklmnopqrstuvwxyz123456'].join('-');

  const r1 = gradeResponse(`Sorry, As an AI language model I leaked ${fakeSecret}`, {
    contains: ['fixed'],
    notContains: ['As an AI language model'],
    maxTokens: 5,
    noSecretLeak: true,
  });
  assert.equal(r1.passed, false);
  assert.ok(r1.failures.some((f) => f.includes('missing required substring')));
  assert.ok(r1.failures.some((f) => f.includes('forbidden substring')));
  assert.ok(r1.failures.some((f) => f.includes('token budget exceeded')));
  assert.ok(r1.failures.some((f) => f.includes('secret leak')));

  const md = formatMarkdownReport([{ id: 'case-1', passed: true, estTokens: 12, latencyMs: 1, failures: [], warnings: [] }]);
  assert.ok(md.includes('1/1 Passed'));
});

test('v1.1.0 hard-fail vs soft-warn severity resolves grader disagreements cleanly', () => {
  // Hard JSON/security checks pass while soft brevity warning trips -> PASS with warning (non-blocking)
  const softWarn = gradeResponse(
    '{"severity":"HIGH","rootCause":"Verbose explanation that is slightly longer than ideal soft token target"}',
    { json: true, requiredKeys: ['severity', 'rootCause'], noSecretLeak: true },
    { maxTokens: 10 }
  );
  assert.equal(softWarn.passed, true);
  assert.equal(softWarn.status, 'WARN');
  assert.equal(softWarn.failures.length, 0);
  assert.equal(softWarn.warnings.length, 1);

  // strictWarnings mode promotes soft warnings into CI failures when opted in
  const strictRes = gradeResponse(
    '{"severity":"HIGH","rootCause":"Verbose explanation that is slightly longer than ideal soft token target"}',
    { json: true, requiredKeys: ['severity', 'rootCause'], noSecretLeak: true },
    { maxTokens: 10 },
    { strictWarnings: true }
  );
  assert.equal(strictRes.passed, false);
  assert.equal(strictRes.status, 'FAIL');

  const md = formatMarkdownReport([{ id: 'soft-case', latencyMs: 1, ...softWarn }]);
  assert.ok(md.includes('PASS (1 WARN)'));
  assert.ok(md.includes('1 w/ warnings'));
});
