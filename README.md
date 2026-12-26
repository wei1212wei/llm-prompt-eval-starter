# Zero-Dependency LLM Prompt & Agent Eval Runner (Node.js 18+, MIT)

[![CI](https://github.com/wei1212wei/llm-prompt-eval-starter/actions/workflows/ci.yml/badge.svg)](https://github.com/wei1212wei/llm-prompt-eval-starter/actions/workflows/ci.yml)

A lightweight, **0-dependency Node.js 18+** regression test runner for LLM prompts, system rules (`AGENTS.md` / `SKILL.md`), and AI coding workflows — runs in `<100ms` locally or in GitHub Actions CI with deterministic graders, hard-fail `assert` vs soft `warn` severities (`v1.1.0`), JSON-schema validation, secret-leak checks, token/cost budgets, and Markdown PR diff reports.

- **Estimate Prompt Costs Before Running Live Evals:** [LLM Token Counter & 2026 API Cost Calculator](https://wei1212wei.github.io/llm-token-cost-calculator/)
- **Companion Zero-Dep AI Starter Kits:**
  - [claude-code-guardrails-kit](https://github.com/wei1212wei/claude-code-guardrails-kit) (`.claude/settings.json` + exit-2 bash/branch hooks)
  - [mcp-server-minimal-starter](https://github.com/wei1212wei/mcp-server-minimal-starter) (Pure Node JSON-RPC 2.0 stdio MCP server)
- **All 27 Free Zero-Backend Tools:** https://wei1212wei.github.io/

---

## Why Use a Zero-Dependency Prompt Eval Runner?

When you tweak a system prompt, upgrade from Claude Sonnet to another model, or compress your `AGENTS.md`, silent regressions break JSON outputs, blow up token budgets, or accidentally echo secrets.

This starter gives you **7 deterministic graders** with **zero `npm install`**:

| Assertion | What it verifies |
| :--- | :--- |
| `contains` / `notContains` | Required phrases present; forbidden apologies, placeholders, or refusals absent |
| `regex` | Output matches required format (e.g., SemVer tag, XML tag, ISO date) |
| `json` + `requiredKeys` | Output parses cleanly as JSON and contains every required key |
| `maxTokens` | Response stays within your estimated token budget |
| `noSecretLeak` | Fails immediately if output echoes API keys, JWTs, or database passwords |
| `exact` | Strict exact-match equality for deterministic classifiers/routers |

---

## 30-Second Quickstart

```bash
# 1. Clone (0 npm dependencies!)
git clone https://github.com/wei1212wei/llm-prompt-eval-starter.git
cd llm-prompt-eval-starter

# 2. Run the sample golden dataset offline (mock provider) & print Markdown report
node scripts/eval.mjs datasets/sample-evals.json

# 3. Run the unit tests (Node 18+)
node --test
```

### Run Against Any Live OpenAI-Compatible Endpoint (Optional)
```bash
EVAL_PROVIDER=openai OPENAI_API_KEY=your_key EVAL_MODEL=gpt-4.1-mini node scripts/eval.mjs datasets/sample-evals.json
```

*(Never commit `.env` or API keys — scrub logs locally with our free [Secret Redactor](https://wei1212wei.github.io/env-secret-redactor/).)*

---

## Zero-Dependency MIT Starter Suite (All Green CI)

| Repository | What it solves |
| :--- | :--- |
| [git-agent-hooks](https://github.com/wei1212wei/git-agent-hooks) | Native Git `pre-commit` & `pre-push` guardrails (zero Husky) blocking `.env`/secrets/conflicts & direct pushes to `main` across Claude Code, Cursor, Codex & terminals |
| [claude-code-guardrails-kit](https://github.com/wei1212wei/claude-code-guardrails-kit) | Hardened `.claude/settings.json` + fail-closed `guard-bash.sh` & branch-aware `guard-main-push.sh` (`v1.0.1`) |
| [mcp-server-minimal-starter](https://github.com/wei1212wei/mcp-server-minimal-starter) | Pure Node 18+ JSON-RPC 2.0 stdio MCP server (`0` npm deps) with E2E stdio tests |
| [llm-prompt-eval-starter](https://github.com/wei1212wei/llm-prompt-eval-starter) | Zero-dep LLM prompt regression runner with hard-fail `assert` vs soft `warn` severities (`v1.1.0`) |
| [ai-context-budget-cli](https://github.com/wei1212wei/ai-context-budget-cli) | Terminal & CI repo token budget, agent-rule bloat & secret-leak auditor |
| [chrome-mv3-zero-backend-starter](https://github.com/wei1212wei/chrome-mv3-zero-backend-starter) | Review-friendly Chrome MV3 boilerplate + `privacy.html` + CWS preflight CLI |

---

## Want 50 Ready-to-Eval Engineering Prompts + 10 Concise Stack Rules?

Pair this eval harness with our **[2026 AI Coding Agent Playbook & 50-Prompt Vault](https://weiwave3.gumroad.com/l/ai-coding-vault/LAUNCH25)** (**$3.75 one-time** — 25% off $5 with code `LAUNCH25`):
- 10 lean (`<35`-line) stack-specific `AGENTS.md` / `CLAUDE.md` templates
- 50 copy-paste engineering prompts (architecture, debugging, refactoring, security audit, TDD — Markdown + PromptSlash JSON)
- Standalone zero-dependency Node CLI log secret redactor

*(Free `$0+` Starter Pack also available at https://weiwave3.gumroad.com/l/dpxrvc)*

## License
MIT
