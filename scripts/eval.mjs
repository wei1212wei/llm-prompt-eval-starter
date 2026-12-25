#!/usr/bin/env node
// Zero-Dependency LLM Prompt Regression Runner (Mock offline mode + OpenAI-compatible HTTP mode)

import fs from 'node:fs';
import path from 'node:path';
import { gradeResponse, formatMarkdownReport } from '../src/graders.mjs';

async function runCase(testCase, provider) {
  const start = Date.now();
  let output = '';

  if (provider === 'openai') {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error('OPENAI_API_KEY is required when EVAL_PROVIDER=openai');
    const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
    const model = process.env.EVAL_MODEL || 'gpt-4.1-mini';
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          ...(testCase.system ? [{ role: 'system', content: testCase.system }] : []),
          { role: 'user', content: testCase.prompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`Provider HTTP ${res.status}: ${await res.text()}`);
    }
    const data = await res.json();
    output = data.choices?.[0]?.message?.content ?? '';
  } else {
    // Deterministic offline mock mode for fast zero-cost CI tests
    output = String(testCase.mockResponse ?? '');
  }

  const latencyMs = Date.now() - start;
  const strictWarnings = process.env.EVAL_STRICT_WARNINGS === '1';
  const graded = gradeResponse(output, testCase.assert, testCase.warn || null, { strictWarnings });
  return {
    id: testCase.id,
    latencyMs,
    ...graded,
  };
}

async function main() {
  const datasetArg = process.argv[2] || 'datasets/sample-evals.json';
  const datasetPath = path.resolve(datasetArg);
  const cases = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  const provider = (process.env.EVAL_PROVIDER || 'mock').toLowerCase();

  const results = [];
  for (const c of cases) {
    results.push(await runCase(c, provider));
  }

  console.log(formatMarkdownReport(results));
  const failed = results.filter((r) => !r.passed).length;
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('[eval-runner] Fatal error:', err.message);
  process.exit(1);
});
