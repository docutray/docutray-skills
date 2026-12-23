## Why

Several examples of the skill failed or misled agents: response fields and states that do not exist, codes with hyphens, a polling loop that never ended, REST field names that the API ignores, and failed documents taken as good ones. Nothing in the repository ran the examples, so the errors went unnoticed.

## What Changes

- Correct `SKILL.md` and the references against CLI 0.9.0, Node SDK 0.5.0, Python SDK 0.6.0 and the API.
- Explain exit codes, timeouts, retries and billing, drafts, and what differs up to those versions.
- Add `tests/`, which runs the examples against a simulated API and blocks any other connection, and a workflow for it.
- Version 1.7.0: merging publishes the plugin.

## Capabilities

### Modified Capabilities

- `docutray-skill`: the requirements on commands, SDK snippets, REST and created codes match the current behavior; the examples run in the tests.

## Impact

`skills/docutray/`, `tests/`, `.github/workflows/tests.yml`, `README.md`, `CHANGELOG.md`, `.claude-plugin/plugin.json`. No API, CLI or SDK changes.
