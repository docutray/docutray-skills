## Why

`references/advanced/validation-rules.md` was written against CLI 0.6.0 and the DSL of October 2026. Production (docutray `main` `e12e2b65`) now supports `multiply`/`divide`, `today` with a `referenceDate`, per-rule `warning` severity and custom messages, `sum … skipNull`, `format rut`/`iso6346`, `dateWithinDays`, the whole-list operators `unique`/`sorted`/`sequential`, root-list documents (`field[*]`, `PATH_SHAPE_MISMATCH`), and forEach-scoped variables. The reference still tells agents not to use multiplication or division. Tracks #22.

## What Changes

- Rewrite the syntax part of `validation-rules.md`: current client versions (CLI 0.7.1, Node 0.3.0, Python 0.4.1) with unchanged rules floors, a parser-accepted example block, severity/message suffix, `today` resolution (and which checked client versions do not send `referenceDate` yet), an operator table for the new operators, `define` with `multiply`/`divide`/`skipNull`, list/shape rules, and the `in(...)` parentheses requirement.
- Add `referenceDate` to the MCP and REST tables; note Python `get_by_code()`.
- `SKILL.md`: one sentence listing the newer DSL capabilities so agents check the reference before declaring something inexpressible.
- No version bump: release metadata goes in a separate release.

## Capabilities

### Modified Capabilities

- `docutray-skill`: the DSL validation workflow requirement covers the current DSL surface.

## Impact

`skills/docutray/references/advanced/validation-rules.md`, `skills/docutray/SKILL.md`, `CHANGELOG.md` (Unreleased). No API, CLI or SDK changes.
