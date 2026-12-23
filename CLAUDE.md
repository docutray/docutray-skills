# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Agent skills repository for [DocuTray CLI](https://docs.docutray.com/docs/cli) — AI-powered document processing. Skills teach AI coding agents (Claude Code, Cursor, Codex, etc.) how to use `docutray-cli` commands. Published via `npx skills add docutray/docutray-skills` following the [Agent Skills specification](https://agentskills.io). Also distributed as a Claude Code plugin (`claude plugin marketplace add docutray/docutray-skills`) that bundles the skill with the DocuTray remote MCP server.

## Repository Structure

- `skills/docutray/` — The single distributable skill.
  - `SKILL.md` — root skill file (YAML frontmatter + Markdown), CLI as canonical example, ≤ 500 lines.
  - `references/setup/{cli,python,node,rest,troubleshooting}.md` — install/auth depth per integration path.
  - `references/platform/{convert,identify,split,types,steps}.md` — depth for the core operations.
  - `references/advanced/{custom-types-workflow,schema-design,conversion-spec}.md` — custom document types, JSON Schema design, and the export mapping (`conversionSpec`).
- `.claude-plugin/` — Claude Code plugin: `plugin.json` (metadata, `version`, and the remote MCP server inline under `mcpServers`) and `marketplace.json`. There is no root `.mcp.json`: it would also configure this repository for its contributors.
- `scripts/check-versions.sh` — checks that `plugin.json`, the skill's `metadata.version` and the latest `CHANGELOG.md` release match (run by `.github/workflows/check-versions.yml`).
- `tests/` — runs every Bash, Python and TypeScript example of the skill with the published CLI and SDKs against a simulated API (`api.mjs`), and checks flags, JSON, links and TypeScript types (run by `.github/workflows/tests.yml`). An example that connects anywhere else fails its test. Never run the examples against the real API.
- `openspec/` — Change management via [OpenSpec](https://github.com/openspec-dev/openspec): `config.yaml`, `specs/`, `changes/`.

## Key Conventions

- Skills are `SKILL.md` files with YAML frontmatter (`name`, `description`) followed by Markdown instructions
- Keep each `SKILL.md` under 500 lines; use `references/` subdirectory for detailed documentation
- Use progressive disclosure pattern (essentials first, details in references)
- The skill is Markdown + YAML: no build system, no compiled code
- When you change an example, run the tests: `cd tests && npm ci && pip install -r requirements.txt && npm test` (Node 22 or later)
- The versions of the CLI and the SDKs that the tests use are in `tests/package.json` and `tests/requirements.txt`. When a new one is published, update them and the notes of the skill about "0.9.0 and earlier"
- A release bumps the version in `.claude-plugin/plugin.json`, `skills/docutray/SKILL.md` (`metadata.version`) and `CHANGELOG.md` together; `scripts/check-versions.sh` fails if they differ. Merging to `main` publishes the plugin.
- Changes are managed through OpenSpec workflow (use `/opsx:new`, `/opsx:continue`, etc.)
