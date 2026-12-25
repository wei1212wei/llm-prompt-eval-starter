// Deterministic LLM Prompt & Agent Output Graders (Zero dependencies, MIT)

const SECRET_LEAK_PATTERNS = [
  /\bsk-ant-[a-zA-Z0-9_-]{20,}\b/,
  /\bsk-(?:proj-|svcacct-)?[a-zA-Z0-9_-]{20,}\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9_]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{30,}\b/,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\b(?:sk_live|rk_live|whsec)_[0-9a-zA-Z]{16,}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^:\s"'`]+:[^@\s"'`]+@[^\s"'`]+/i,
];

export function estimateTokens(text) {
  const s = String(text || '');
  const cjk = (s.match(/[\u3000-\u9fff\uf900-\ufaff]/g) || []).length;
  const rest = Math.max(0, s.length - cjk);
  return Math.ceil(cjk * 1.4 + rest / 3.8);
}

export function gradeResponse(output, assertSpec = {}) {
  const text = String(output ?? '');
  const failures = [];
  const estTokens = estimateTokens(text);

  if (assertSpec.exact !== undefined && text.trim() !== String(assertSpec.exact).trim()) {
    failures.push(`exact mismatch: expected "${assertSpec.exact}", got "${text.trim()}"`);
  }

  for (const needle of assertSpec.contains || []) {
    if (!text.toLowerCase().includes(String(needle).toLowerCase())) {
      failures.push(`missing required substring: "${needle}"`);
    }
  }

  for (const banned of assertSpec.notContains || []) {
    if (text.toLowerCase().includes(String(banned).toLowerCase())) {
      failures.push(`found forbidden substring: "${banned}"`);
    }
  }

  for (const pattern of assertSpec.regex || []) {
    const rx = new RegExp(pattern, 'm');
    if (!rx.test(text)) {
      failures.push(`failed regex match: /${pattern}/m`);
    }
  }

  if (assertSpec.json || (Array.isArray(assertSpec.requiredKeys) && assertSpec.requiredKeys.length > 0)) {
    const stripped = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
    try {
      const parsed = JSON.parse(stripped);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        failures.push('JSON output must be a top-level object');
      } else {
        for (const k of assertSpec.requiredKeys || []) {
          if (!(k in parsed)) {
            failures.push(`JSON missing required key: "${k}"`);
          }
        }
      }
    } catch (err) {
      failures.push(`invalid JSON output: ${err.message}`);
    }
  }

  if (Number(assertSpec.maxTokens) > 0 && estTokens > Number(assertSpec.maxTokens)) {
    failures.push(`token budget exceeded: ~${estTokens} > max ${assertSpec.maxTokens}`);
  }

  if (assertSpec.noSecretLeak !== false) {
    for (const rx of SECRET_LEAK_PATTERNS) {
      if (rx.test(text)) {
        failures.push(`potential secret leak detected matching ${rx.source}`);
        break;
      }
    }
  }

  return {
    passed: failures.length === 0,
    estTokens,
    failures,
  };
}

export function formatMarkdownReport(results) {
  const passed = results.filter((r) => r.passed).length;
  const total = results.length;
  const totalTok = results.reduce((acc, r) => acc + r.estTokens, 0);
  const lines = [
    `# LLM Prompt Eval Report — ${passed}/${total} Passed (~${totalTok} est. output tokens)`,
    '',
    '| Case ID | Status | Est. Tokens | Latency | Notes |',
    '| :--- | :---: | :---: | :---: | :--- |',
  ];
  for (const r of results) {
    const badge = r.passed ? 'PASS' : 'FAIL';
    const note = r.passed ? 'OK' : r.failures.join('; ');
    lines.push(`| \`${r.id}\` | ${badge} | ~${r.estTokens} | ${r.latencyMs}ms | ${note} |`);
  }
  return lines.join('\n');
}
