## MODIFIED Requirements

### Requirement: DSL validation workflow
The skill SHALL teach DSL authoring against the actual schema, dry-run testing before saving through CLI or MCP, read-back verification, ownership restrictions, and CLI test exit codes. Detailed SDK and REST equivalents SHALL live in a linked reference. The reference SHALL cover the DSL surface of the current platform and link to the maintained validation guide and operator reference for anything else.

#### Scenario: Proposed rules
- **WHEN** an agent changes rules
- **THEN** it reads existing rules, tests proposed text on valid and invalid samples without saving, reviews issues, saves the intended text and reads back

#### Scenario: CLI syntax
- **WHEN** rules commands are documented
- **THEN** set uses positional input or --clear, test uses --data and optional --rules, and exits are 0 valid, 1 invalid, 2 error

#### Scenario: Current DSL surface
- **WHEN** `references/advanced/validation-rules.md` is read
- **THEN** it documents `multiply`/`divide` in `define`, `sum … skipNull`, the `warning`/message suffix, `today` and how it resolves, `dateWithinDays`, `format rut`/`iso6346`, `unique`/`sorted`/`sequential`, `field[*]` with `PATH_SHAPE_MISMATCH`, parenthesized multi-value parameters, and forEach-scoped variables, and it SHALL NOT forbid multiplication or division

#### Scenario: Pinning today
- **WHEN** an agent needs `today` to stand for a specific date in an on-demand validation
- **THEN** the reference SHALL show `referenceDate` on REST `/validate` and MCP `validate_document_data`, and the minimum client versions that send it with one example each: CLI 0.8.0 (`types rules test --reference-date`), Node SDK 0.4.0 (`referenceDate` option) and Python SDK 0.5.0 (`reference_date`), and SHALL state that the CLI exits 2 without a result when the date is malformed or the API does not apply it

#### Scenario: Examples compile
- **WHEN** a DSL example appears in the skill
- **THEN** its syntax SHALL be taken from, or verified against, the maintained guide or the platform parser
