## ADDED Requirements

### Requirement: Split coverage
The skill SHALL explain how to split a file that holds several documents into typed segments and how to extract each segment, through the CLI (`docutray split`, `--extract`, `--output-dir`, `split status`), the MCP tools (`split_document`, `get_split_status`), and the Node and Python SDKs, with the details in `references/platform/split.md`.

#### Scenario: Agent receives a multi-document file
- **WHEN** an agent must extract data from a file that holds several documents
- **THEN** the skill SHALL direct it to split the file first, skip `otro` segments, and convert each segment's crop with the segment's document type

#### Scenario: Candidate list
- **WHEN** an agent builds the candidate list for a split
- **THEN** the skill SHALL state that it takes 1 to 20 codes and must not include `otro`

#### Scenario: MCP without cropping
- **WHEN** only the MCP tools are available
- **THEN** the skill SHALL state that they return segments but do not crop, and how to crop outside MCP

## MODIFIED Requirements

### Requirement: SKILL.md sections cover full workflow
The `skills/docutray/SKILL.md` SHALL contain top-level sections that cover, in order: when to use the skill, setup, convert, identify, split, types (read-only listing/inspection), steps, custom types, common patterns, troubleshooting, and a technical reference summary.

#### Scenario: Required section headings present
- **WHEN** H2 headings of `skills/docutray/SKILL.md` are listed
- **THEN** they SHALL include sections for setup, convert, identify, split, types, steps, custom types, and troubleshooting

#### Scenario: CLI is the canonical example
- **WHEN** an operation (convert, identify, split, types, steps) is shown in `skills/docutray/SKILL.md`
- **THEN** the primary code example SHALL be a `docutray` CLI invocation; SDK and REST equivalents SHALL be deferred to the relevant `references/` file

### Requirement: References tree organized by domain
The `skills/docutray/references/` directory SHALL contain three subdirectories — `setup/`, `platform/`, `advanced/` — populated as follows:
- `setup/` SHALL contain `cli.md`, `python.md`, `node.md`, `rest.md`, `troubleshooting.md`.
- `platform/` SHALL contain `convert.md`, `identify.md`, `split.md`, `types.md`, `steps.md`.
- `advanced/` SHALL contain `custom-types-workflow.md`, `schema-design.md`, `conversion-spec.md`.

#### Scenario: Setup references present
- **WHEN** `skills/docutray/references/setup/` is listed
- **THEN** it SHALL contain `cli.md`, `python.md`, `node.md`, `rest.md`, and `troubleshooting.md`

#### Scenario: Platform references present
- **WHEN** `skills/docutray/references/platform/` is listed
- **THEN** it SHALL contain `convert.md`, `identify.md`, `split.md`, `types.md`, and `steps.md`

#### Scenario: Advanced references present
- **WHEN** `skills/docutray/references/advanced/` is listed
- **THEN** it SHALL contain `custom-types-workflow.md`, `schema-design.md`, and `conversion-spec.md`

### Requirement: Progressive disclosure to references
The root SKILL.md SHALL link to the matching `references/` file from each top-level section, so depth content is loaded on demand rather than embedded.

#### Scenario: Each operation links out
- **WHEN** the convert / identify / split / types / steps / custom-types / setup-per-language sections of `skills/docutray/SKILL.md` are read
- **THEN** each SHALL contain at least one cross-reference to its corresponding file under `references/`

### Requirement: Documented commands match the live CLI
Every `docutray` command, subcommand, flag, and argument shown in `skills/docutray/SKILL.md` and any file under `skills/docutray/references/` SHALL match the help output of `docutray <command> --help` for `@docutray/cli/0.6.0` or later; the `split` and `split status` commands SHALL match `@docutray/cli/0.7.0` or later, the first release that has them, and the skill SHALL name that minimum.

#### Scenario: Convert flags are real
- **WHEN** the convert section in `SKILL.md` or `references/platform/convert.md` is read
- **THEN** the documented flags SHALL be a subset of `{-t, --type, --async, --json, --metadata, --timeout, --webhook-url}` plus the positional `SOURCE` argument; `--output` and `--format` SHALL NOT appear on `convert`

#### Scenario: Save-to-file uses shell redirection
- **WHEN** an example shows saving convert output to a file
- **THEN** it SHALL use shell redirection (e.g. `> result.json`) rather than a non-existent `--output` flag

#### Scenario: Identify flags are real
- **WHEN** the identify section is read
- **THEN** the documented flags SHALL be a subset of `{--async, --json, --types}`

#### Scenario: Identify response shape is consistent across surfaces
- **WHEN** an `identify` response is shown anywhere in the skill, whether CLI or REST
- **THEN** it SHALL have no `data` wrapper, `document_type` SHALL be an object with `code`, `name`, and `confidence`, and each entry of `alternatives` SHALL carry the same three fields

#### Scenario: Types subcommands are real
- **WHEN** the types section is read
- **THEN** the documented subcommands SHALL be a subset of `{list, get, export, create, update, rules get, rules set, rules test}`; `view` and `delete` SHALL NOT appear

#### Scenario: Types create and update flags are real
- **WHEN** the `types create` and `types update` flag tables are read
- **THEN** the documented flags SHALL be a subset of the `0.4.0` help output — for `create`: `{--code, --conversion-mode, --conversion-spec, --description, --draft, --identify-hints, --json, --keep-ordering, --name, --prompt-hints, --publish, --schema}`; for `update`: the same set plus `--no-conversion-spec` and minus `--code` (which is positional and cannot be changed)

#### Scenario: Login non-interactive forms documented
- **WHEN** the setup section or `references/setup/cli.md` documents `docutray login`
- **THEN** it SHALL warn that the bare `docutray login` form requires a TTY and SHALL document at least one non-interactive alternative drawn from: `docutray login --oauth`, `docutray login --api-key <key>`, the positional `docutray login <key>`, or the `DOCUTRAY_API_KEY` env var

#### Scenario: OAuth is the recommended agent path
- **WHEN** the setup section in `SKILL.md` and the Authentication section in `references/setup/cli.md` document agent or non-interactive login
- **THEN** they SHALL present `docutray login --oauth` first as the recommended path for AI coding agents, with a brief rationale that the API key never enters the agent's conversation context (the CLI prints the auth URL to stderr, opens the browser, waits for the callback, writes the key to `~/.config/docutray/config.json`, and returns a JSON success payload on stdout whose `apiKey` field is masked)

#### Scenario: OAuth flags documented
- **WHEN** `docutray login --oauth` is documented
- **THEN** the documentation SHALL also document the related flags `--no-browser` (skip auto-opening the browser) and `--timeout=<seconds>` (default 180), and SHALL note the stdout/stderr split (success JSON on stdout, auth URL and progress on stderr)

#### Scenario: Documented CLI floor is consistent
- **WHEN** the Technical Reference table in `SKILL.md` and the "verified against" lines in `references/` files that document `types` behavior are read
- **THEN** they SHALL name `@docutray/cli/0.6.0`, and `@docutray/cli/0.7.0` for `split`, and SHALL NOT claim verification against a version older than the behavior they describe

### Requirement: Convert response shape is schema-driven
Documentation of the `docutray convert` response SHALL describe the body as `{ "data": { ...keys defined by the active document-type schema... } }` and SHALL NOT include a fabricated `"success"` boolean wrapper or a `"document_type"` / `"fields"` envelope around the extracted data.

Documentation of the `docutray types get` and `docutray types export` response SHALL list `conversionSpec` among the returned fields, described as the stored spec verbatim or `null` when none is stored, and SHALL note that it is absent from `types list` responses. Documentation of the human-readable (non-JSON) output of `types get` SHALL show the `Export spec` summary line, whose forms are a sheet-and-column count for a multi-sheet spec, a column count for a single-table spec, `(none)` when no spec is stored, and `(present)` when a stored spec cannot be summarized. It SHALL NOT present the count forms as exhaustive.

#### Scenario: No fabricated wrapper
- **WHEN** any convert response example is read
- **THEN** it SHALL NOT contain a `"success"` boolean key or a `"fields"` wrapper inside `data`, and any extracted fields SHALL appear at the top level of `data` (not wrapped in a `"document_type"` envelope)

#### Scenario: Schema-driven keys called out
- **WHEN** a convert response example is shown
- **THEN** the surrounding text SHALL note that the keys inside `data` come from the active document type's schema and that example values are illustrative

#### Scenario: Conversion spec listed in the get/export response
- **WHEN** the `types get` / `types export` response shape is documented in `SKILL.md` §5 or `references/platform/types.md`
- **THEN** `conversionSpec` SHALL appear among the documented fields, and the documentation SHALL state that it is returned verbatim (or `null`) and is not present on `types list` items

#### Scenario: Export spec summary line documented
- **WHEN** the human-readable output of `docutray types get` is documented
- **THEN** it SHALL show the `Export spec` line and all four of its forms — `N sheets, M columns`, `M columns`, `(none)`, and the `(present)` fallback — and SHALL frame a stored-spec check as "not `(none)`" rather than a match against the count forms

#### Scenario: JSON output is unsummarized
- **WHEN** the documentation contrasts human and JSON output of `types get`
- **THEN** it SHALL state that `--json` (and piped) output carries `conversionSpec` verbatim, with no summary or derived fields

### Requirement: Custom-type design reads an example document first

When guiding a user to create a custom document type, the skill SHALL instruct the agent to request an example document and read it before generating a JSON Schema. The guidance in `skills/docutray/SKILL.md` (§7 Custom Types) and `skills/docutray/references/advanced/custom-types-workflow.md` SHALL be consistent on this behavior.

The instruction SHALL be phrased generically — "read the document with your file/vision tool" — so it applies across coding agents (Claude Code, Cursor, Codex) without prescribing a specific tool name or relying on `docutray convert`/`identify` as the reader.

#### Scenario: Sample requested before schema generation
- **WHEN** the custom-type workflow reaches the point of building a JSON Schema
- **THEN** the guidance SHALL direct the agent to first ask the user for an example document and read it with the agent's native file/vision capability before drafting any schema

#### Scenario: Agent proposes detected fields, user refines
- **WHEN** the agent has read the example document
- **THEN** the guidance SHALL direct the agent to propose the fields and structure it detected from the document and have the user confirm or adjust them, rather than asking the user to enumerate fields from scratch

#### Scenario: No-sample escape hatch
- **WHEN** the user has no example document available
- **THEN** the guidance SHALL direct the agent to warn that the resulting schema is tentative and must be validated against a real document later, and MAY fall back to building the schema from the user's verbal description — it SHALL NOT hard-block schema creation

#### Scenario: Iterative refinement preserved
- **WHEN** an initial schema has been drafted from the example document
- **THEN** the guidance SHALL retain the iterative loop of testing with `docutray convert <sample> -t <code>` and refining the schema with the user

### Requirement: OAuth organization choice is documented on the consent screen
Wherever the skill documents `docutray login --oauth` for users with several organizations, it SHALL say that the organization is chosen on the DocuTray consent screen (CLI ≥ 0.5.0), and SHALL NOT present creating a dashboard API key as the way to pick an organization, only as a fallback for headless setups.

#### Scenario: Wrong-organization troubleshooting row
- **WHEN** `SKILL.md` §9 or `references/setup/troubleshooting.md` lists the symptom of an OAuth login into the wrong organization
- **THEN** the fix SHALL be to re-run `docutray login --oauth` and pick the organization on the consent screen, upgrading the CLI first if it is older than 0.5.0

#### Scenario: Observed login output matches 0.5.0
- **WHEN** `references/setup/cli.md` shows the stderr of `docutray login --oauth`
- **THEN** it SHALL NOT include the removed `Multiple organizations found, using: …` line, and SHALL explain the `Organization was not chosen in the browser; using: …` line and the `OAuth error (invalid_scope)` failure against a deployment without the `docutray:cli` scope
