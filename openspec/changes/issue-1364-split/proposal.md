## Why

DocuTray ships split (docutray/docutray#1360, #1362, #1364): one file with several documents → typed segments with page ranges and beta regions, with no data extraction. The CLI (`docutray split`, `--extract`), the MCP tools (`split_document`, `get_split_status`) and the SDKs (`client.split` plus crop helpers) expose it, but the skill does not mention it: an agent handed a scanned bundle converts it as one document.

## What Changes

- `SKILL.md`: the description and "When to use" mention splitting; new Section 4 "Split" (CLI usage, flags, how to read segments, limits, MCP note); MCP mapping row; a common pattern; two troubleshooting rows; technical reference rows. Sections 4–8 are renumbered 5–9 (internal references updated). Stays under 500 lines.
- New `references/platform/split.md`: inputs and limits, CLI, MCP, result shape, cropping rules, Node and Python helpers, REST and webhooks, errors, limitations.
- No version bump: the skill should be released together with the CLI and SDK releases that ship split.

## Capabilities

### Modified Capabilities

- `docutray-skill`: covers split.

## Impact

- `skills/docutray/SKILL.md`, `skills/docutray/references/platform/split.md`, `CLAUDE.md`, `CHANGELOG.md` (Unreleased).
- Depends on releases of `@docutray/cli`, `docutray` (npm) and `docutray` (PyPI) with split; the version bump of the skill and plugin goes with them.
