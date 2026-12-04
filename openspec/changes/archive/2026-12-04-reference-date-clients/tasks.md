## 1. Skill and references

- [x] 1.1 Verify the published versions (npm `@docutray/cli` 0.8.0 / GitHub release v0.8.0, npm `docutray` 0.4.0, PyPI `docutray` 0.5.0) and the `referenceDate` surface on `origin/main` of docutray-cli (`docs/guides/document-types.md`, `docs/commands/types.md`), docutray-node (README, `src/types/document-type.ts`) and docutray-python (README, `resources/document_types.py`).
- [x] 1.2 Update `validation-rules.md`: minimum versions, one example per path (CLI, Node, Python, REST, MCP), CLI exit 2 when the date is malformed or not applied, "checked against" line.
- [x] 1.3 Add a `--reference-date` clause to the `SKILL.md` validation section; keep it under 500 lines.
- [x] 1.4 CHANGELOG `[Unreleased]` entry.

## 2. Validation

- [x] 2.1 `scripts/check-versions.sh`, SKILL.md line cap, `openspec validate --strict` no worse than `main`, `git diff --check`.
