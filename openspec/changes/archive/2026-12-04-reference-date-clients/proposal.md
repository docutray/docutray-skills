## Why

PR #23 documented `referenceDate` (the date `today` stands for in DSL rules) and said the checked clients (CLI 0.7.1, Node 0.3.0, Python 0.4.1) do not send it, so the spec scenario was written version-relative. CLI `@docutray/cli` 0.8.0, Node SDK `docutray` 0.4.0 and Python SDK `docutray` 0.5.0 now send it. The skill should name those minimums and show how to use each path. Tracks #24.

## What Changes

- `validation-rules.md`: replace the "clients do not send `referenceDate`; newer releases may" wording with the minimum versions (CLI 0.8.0, Node 0.4.0, Python 0.5.0) and short examples for the CLI `--reference-date` flag, the Node `referenceDate` option, the Python `reference_date` kwarg, REST `?referenceDate=` and MCP `validate_document_data.referenceDate`. Document the CLI's exit 2 when the date is malformed or not applied by the API. Update the "checked against" line.
- `SKILL.md`: one clause in the validation section pointing to `--reference-date` (CLI 0.8.0+).
- No version bump: release metadata goes in a separate release.

## Capabilities

### Modified Capabilities

- `docutray-skill`: the "Current DSL surface" scenario names the minimum client versions that send `referenceDate` instead of a version-relative statement, and a new scenario covers pinning `today`.

## Impact

`skills/docutray/references/advanced/validation-rules.md`, `skills/docutray/SKILL.md`, `CHANGELOG.md` (Unreleased). No API, CLI or SDK changes.
