// Deterministic LLM Prompt & Agent Output Graders (v1.1.0 — Hard-Fail vs Soft-Warn Severities, Zero deps, MIT)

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

function evaluateRuleBlock(text, estTokens, spec = {}, checkSecretDefault = false) {
  const issues = [];
  if (!spec || typeof spec !== 'object') return issues;

  if (spec.exact !== undefined && text.trim() !== String(spec.exact).trim()) {
    issues.push(`exact mismatch: expected "${spec.exact}", got "${text.trim()}"`);
  }

  for (const needle of spec.contains || []) {
    if (!text.toLowerCase().includes(String(needle).toLowerCase())) {
      issues.push(`missing required substring: "${needle}"`);
    }
  }

  for (const banned of spec.notContains || []) {
    if (text.toLowerCase().includes(String(banned).toLowerCase())) {
      issues.push(`found forbidden substring: "${banned}"`);
    }
  }

  for (const pattern of spec.regex || []) {
    const rx = new RegExp(pattern, 'm');
    if (!rx.test(text)) {
      issues.push(`failed regex match: /${pattern}/m`);
    }
  }

  if (spec.json || (Array.isArray(spec.requiredKeys) && spec.requiredKeys.length > 0)) {
    const stripped = text.trim().replace(/^\`\`\`(?:json)?\s*/i, '').replace(/\s*\`\`\`$/, '');
    try {
      const parsed = JSON.parse(stripped);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        issues.push('JSON output must be a top-level object');
      } else {
        for (const k of spec.requiredKeys || []) {
          if (!(k in parsed)) {
            issues.push(`JSON missing required key: "${k}"`);
          }
        }
      }
    } catch (err) {
      issues.push(`invalid JSON output: ${err.message}`);
    }
  }

  if (Number(spec.maxTokens) > 0 && estTokens > Number(spec.maxTokens)) {
    issues.push(`token budget exceeded: ~${estTokens} > max ${spec.maxTokens}`);
  }

  const runSecretCheck = spec.noSecretLeak === true || (checkSecretDefault && spec.noSecretLeak !== false);
  if (runSecretCheck) {
    for (const rx of SECRET_LEAK_PATTERNS) {
      if (rx.test(text)) {
        issues.push(`potential secret leak detected matching ${rx.source}`);
        break;
      }
    }
  }

  return issues;
}

/**
 * Grade an LLM output with explicit conflict resolution between graders:
 * - `assertSpec` (HARD): fail-closed blocking checks (security, JSON schema, required keys). Any failure fails the case.
 * - `warnSpec` (SOFT): non-blocking style/brevity/tone checks. Disagreements surface as warnings (`PASS (WARN)`) without failing CI unless `strictWarnings: true`.
 */
export function gradeResponse(output, assertSpec = {}, warnSpec = null, options = {}) {
  const text = String(output ?? '');
  const estTokens = estimateTokens(text);

  const failures = evaluateRuleBlock(text, estTokens, assertSpec, true);
  const warnings = warnSpec ? evaluateRuleBlock(text, estTokens, warnSpec, false) : [];
  const strictWarnings = Boolean(options.strictWarnings);

  const passed = failures.length === 0 && (!strictWarnings || warnings.length === 0);
  const status = !passed ? 'FAIL' : warnings.length > 0 ? 'WARN' : 'PASS';

  return {
    passed,
    status,
    estTokens,
    failures,
    warnings,
  };
}

export function formatMarkdownReport(results) {
  const passed = results.filter((r) => r.passed).length;
  const warned = results.filter((r) => r.passed && (r.warnings || []).length > 0).length;
  const total = results.length;
  const totalTok = results.reduce((acc, r) => acc + r.estTokens, 0);
  const warnSuffix = warned > 0 ? `, ${warned} w/ warnings` : '';
  const lines = [
    `# LLM Prompt Eval Report — ${passed}/${total} Passed${warnSuffix} (~${totalTok} est. output tokens)`,
    '',
    '| Case ID | Status | Est. Tokens | Latency | Notes |',
    '| :--- | :---: | :---: | :---: | :--- |',
  ];
  for (const r of results) {
    const warns = r.warnings || [];
    const badge = !r.passed ? 'FAIL' : warns.length > 0 ? `PASS (${warns.length} WARN)` : 'PASS';
    const notes = [];
    if (r.failures && r.failures.length) notes.push('HARD: ' + r.failures.join('; '));
    if (warns.length) notes.push('WARN: ' + warns.join('; '));
    lines.push(`| \`${r.id}\` | ${badge} | ~${r.estTokens} | ${r.latencyMs}ms | ${notes.length ? notes.join(' | ') : 'OK'} |`);
  }
  return lines.join('\n');
}
