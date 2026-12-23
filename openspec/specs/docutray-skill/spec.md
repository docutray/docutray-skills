# docutray-skill Specification

## Purpose
Define the unified DocuTray skill and its references so agents can operate the CLI, MCP tools and SDKs using accurate commands, schemas and validation workflows.

## Requirements

### Requirement: Single unified skill directory
The repository SHALL contain exactly one skill directory `skills/docutray/` with a `SKILL.md` and a `references/` subdirectory.

#### Scenario: Single SKILL.md exists
- **WHEN** `find skills -name SKILL.md` is run from the repo root
- **THEN** it SHALL return exactly one path: `skills/docutray/SKILL.md`

#### Scenario: References directory exists
- **WHEN** `skills/docutray/` is listed
- **THEN** it SHALL contain a `references/` subdirectory

### Requirement: SKILL.md frontmatter
The `skills/docutray/SKILL.md` file SHALL have valid YAML frontmatter with `name: docutray` and a non-empty `description` field that mentions setup, convert, identify, types, steps, and custom document types.

#### Scenario: Valid frontmatter parses
- **WHEN** the YAML frontmatter of `skills/docutray/SKILL.md` is parsed
- **THEN** it SHALL contain `name: docutray` and a non-empty `description`

#### Scenario: Description trigger phrases
- **WHEN** the `description` field is read
- **THEN** it SHALL mention installation/authentication, document conversion, document type identification, schema/types management, and custom document type creation

### Requirement: SKILL.md sections cover full workflow
The `skills/docutray/SKILL.md` SHALL contain top-level sections that cover, in order: when to use the skill, setup, convert, identify, split, types (read-only listing/inspection), steps, custom types, common patterns, troubleshooting, and a technical reference summary.

#### Scenario: Required section headings present
- **WHEN** H2 headings of `skills/docutray/SKILL.md` are listed
- **THEN** they SHALL include sections for setup, convert, identify, split, types, steps, custom types, and troubleshooting

#### Scenario: CLI is the canonical example
- **WHEN** an operation (convert, identify, split, types, steps) is shown in `skills/docutray/SKILL.md`
- **THEN** the primary code example SHALL be a `docutray` CLI invocation; SDK and REST equivalents SHALL be deferred to the relevant `references/` file

### Requirement: SKILL.md line cap
The `skills/docutray/SKILL.md` file SHALL contain at most 500 lines.

#### Scenario: Line count within cap
- **WHEN** `wc -l skills/docutray/SKILL.md` is run
- **THEN** the result SHALL be ≤ 500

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
- **THEN** the documented flags SHALL be a subset of `{-t, --type, --async, --json, --metadata, --timeout}` plus the positional `SOURCE` argument; `--output` and `--format` SHALL NOT appear on `convert`, and `--webhook-url` SHALL only be mentioned to say that it has no effect

#### Scenario: Save-to-file uses shell redirection
- **WHEN** an example shows saving convert output to a file
- **THEN** it SHALL use shell redirection (e.g. `> result.json`) rather than a non-existent `--output` flag

#### Scenario: Identify flags are real
- **WHEN** the identify section is read
- **THEN** the documented flags SHALL be a subset of `{--async, --json, --types}`

#### Scenario: Drafts and identify
- **WHEN** the skill explains `docutray identify` without `--types`
- **THEN** it SHALL say that CLI 0.9.0 and earlier fail with `403` if the organization has a draft, and SHALL show how to pass the published codes

#### Scenario: Failed documents and exit codes
- **WHEN** the skill explains the exit codes of `convert --async`, `identify --async` or `steps run`
- **THEN** it SHALL say that CLI 0.9.0 and earlier exit with `0` when the document ends in `ERROR`, every batch example SHALL report those documents and go on with the others, and every polling loop SHALL show the ID and stop on `ERROR`

#### Scenario: Retries can be billed
- **WHEN** the skill explains timeouts and retries
- **THEN** it SHALL say which client versions send a document again after a timeout or a `5xx`, and that each one can be billed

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

### Requirement: Drift sweep grep is clean
The repository SHALL contain none of the broken patterns enumerated in the corrections table at the time `consolidate-into-single-skill` is archived.

#### Scenario: Broken patterns absent
- **WHEN** `grep -RE 'convert.*--output|convert.*--format|types view|types delete|"success"\s*:\s*true|"fields"\s*:\s*\{' skills/docutray/` is run
- **THEN** it SHALL exit with no matches

### Requirement: Conversion spec is documented across the document-type lifecycle

The skill SHALL document a document type's `conversionSpec` — the mapping from extracted JSON to CSV/Excel columns used by tray export — as a supported part of the document-type lifecycle: setting it at creation, replacing it, clearing it, and inspecting it. `conversionSpec` SHALL NOT be listed as out of scope.

The documentation SHALL cover both shapes of the spec and the fields of a column, so an agent can author a spec rather than only pass an existing file through.

#### Scenario: Both spec shapes documented
- **WHEN** the conversion-spec documentation is read
- **THEN** it SHALL describe both the single-table shape (top-level `columns`) and the multi-sheet shape (top-level `sheets`, each sheet having `name` and `columns`), with at least one JSON example of each

#### Scenario: Column fields documented
- **WHEN** the structure of a conversion-spec column is documented
- **THEN** it SHALL document `header` as required, and `jsonPath`, `type` (`data` | `formula`, defaulting to `data`), and `formula` as optional, noting that a column without a `jsonPath` is valid (formula columns and placeholder columns that export as empty cells)

#### Scenario: Not marked out of scope
- **WHEN** `skills/docutray/SKILL.md` states what the skill does not cover
- **THEN** `conversionSpec` SHALL NOT appear in that list

#### Scenario: Setting a spec at creation
- **WHEN** the `docutray types create` guidance is read
- **THEN** it SHALL document `--conversion-spec <file|json>`, stating that the value is accepted as inline JSON, as a path to a file holding a bare spec, or as a path to a full `types export` payload from which the `conversionSpec` key is extracted

#### Scenario: Replacing and clearing a spec
- **WHEN** the `docutray types update` guidance is read
- **THEN** it SHALL document `--conversion-spec <file|json>` with the same parsing semantics as `create`, and `--no-conversion-spec` as the flag that clears the stored spec, and SHALL state that the two flags are mutually exclusive

#### Scenario: Authoring guidance is anchored to the schema
- **WHEN** the guidance explains how to write a `jsonPath` for a column
- **THEN** it SHALL state that the path selects from the document type's own extraction schema (`jsonSchema`), so the spec is written against the fields that type actually extracts

### Requirement: Round-trip and `--schema` carry-over asymmetry are documented
The skill SHALL document that `docutray types create --schema <types export payload>` carries the embedded `conversionSpec` over, so that re-creating an exported type reproduces its export mapping, and that an explicit `--conversion-spec` takes precedence over the embedded value. It SHALL document that `docutray types update --schema <types export payload>` deliberately does **not** carry the embedded spec over, because an update only touches the fields the user named.

#### Scenario: Round-trip preserves the spec
- **WHEN** the `types export` → `types create` round-trip is documented
- **THEN** it SHALL state that both `jsonSchema` and `conversionSpec` from the exported payload are sent, with no extra flags required

#### Scenario: Explicit flag wins
- **WHEN** both `--schema` (a full export payload) and `--conversion-spec` are documented together on `create`
- **THEN** the documentation SHALL state that `--conversion-spec` takes precedence over the spec embedded in `--schema`, while `jsonSchema` still comes from `--schema` in the same call

#### Scenario: Update does not carry the spec over
- **WHEN** `docutray types update --schema` is documented
- **THEN** the documentation SHALL state that a `conversionSpec` embedded in the schema payload is ignored, and SHALL direct the user to `--conversion-spec` to change it

#### Scenario: Version-control snapshot claim stays accurate
- **WHEN** the "pin org types in version control" pattern claims an exported file is sufficient to recreate a type
- **THEN** the surrounding text SHALL include `conversionSpec` in the list of what the export captures

### Requirement: Silent-drop failure mode is documented

The skill SHALL warn that against a DocuTray API deployment predating `conversionSpec` support, the field is accepted and silently discarded — no error is returned and the CLI cannot detect it — and SHALL name `docutray types get <code>` as the way to confirm the spec was actually stored.

#### Scenario: Warning present
- **WHEN** the conversion-spec documentation is read
- **THEN** it SHALL contain a note that an older API deployment accepts and ignores the field without error

#### Scenario: Verification step named
- **WHEN** the silent-drop warning is given
- **THEN** it SHALL name `docutray types get <code>` (or its `Export spec` output line) as the confirmation step

#### Scenario: Troubleshooting entry exists
- **WHEN** the troubleshooting tables in `skills/docutray/SKILL.md` and `skills/docutray/references/setup/troubleshooting.md` are read
- **THEN** at least one SHALL carry a row whose symptom is a conversion spec that does not appear after a create or update, with the outdated-API-deployment cause and the `types get` verification fix

### Requirement: SDK snippets match the installed SDK surface

Every Python and Node SDK snippet in `skills/docutray/SKILL.md` and under `skills/docutray/references/` SHALL be valid against the published `docutray` packages — Node **0.1.5** and Python **0.2.1** or later. A snippet SHALL NOT name a client property, resource method, parameter, exception module, or exported type that the installed package does not provide.

Verification SHALL be by **running the snippets with the installed package** in the tests of the repository, not by reading the SDK source or its README.

Each reference file containing SDK snippets SHALL state the SDK versions its snippets were verified against.

#### Scenario: Resources are namespaced
- **WHEN** any SDK snippet invokes convert, identify, document types, or steps
- **THEN** it SHALL go through the resource namespace — `client.convert.run()`, `client.identify.run()`, `client.documentTypes` / `client.document_types`, `client.steps.runAsync()` / `run_async()` — and SHALL NOT call the client property directly (`client.convert(...)`) or use `client.types`

#### Scenario: Only real methods are documented
- **WHEN** an SDK document-type snippet is read
- **THEN** the method SHALL be one of `list`, `get`, `create`, `update`, `validate`, or `get_by_code` in Python; `export()` SHALL NOT appear, because neither SDK provides it

#### Scenario: Identifier arguments are correct
- **WHEN** an SDK snippet fetches a single document type
- **THEN** it SHALL pass the internal `id` to `get` and SHALL note that a `codeType` does not resolve there; Python's `get_by_code` and the CLI resolve it

#### Scenario: Base URL
- **WHEN** the skill explains how to use another base URL
- **THEN** it SHALL say that only the CLI reads `DOCUTRAY_BASE_URL`, and that the SDKs take `baseURL` / `base_url`

#### Scenario: Pagination shape is correct
- **WHEN** an SDK snippet calls `list()`
- **THEN** it SHALL treat the return value as a page object whose items are on `.data`, and SHALL NOT iterate or take `.length` / `len()` of the return value directly

#### Scenario: Exceptions and types import from real paths
- **WHEN** an SDK snippet imports an error class or a type
- **THEN** the import SHALL resolve against the installed package — Python exceptions from `docutray` (there is no `docutray.exceptions` module), and Node types limited to what the package exports (`ConversionResult` / `ConversionStatus` exist; `ConvertResult` and `DocumentTypeSchema` do not)

#### Scenario: Python field casing is not invented
- **WHEN** a Python snippet reads a field off a returned model
- **THEN** it SHALL use the API's camelCase names (`codeType`, `jsonSchema`, `isDraft`), because the Python SDK preserves them; only method and argument names are snake_case

### Requirement: REST paths, field names, and envelopes match the live API

Every REST example in `skills/docutray/references/` SHALL use a path, multipart field name, and response envelope of the live API. Examples SHALL NOT be extrapolated from the CLI's output shape, which differs from the wire format.

#### Scenario: Document-type path is correct
- **WHEN** a REST example addresses document types
- **THEN** it SHALL use `/api/document-types`; `/api/types` SHALL NOT appear anywhere, because it returns `404`

#### Scenario: Per-type endpoint takes an id
- **WHEN** the single-document-type REST endpoint is documented
- **THEN** it SHALL be shown as `/api/document-types/{id}` and SHALL state that passing a `codeType` returns `404`

#### Scenario: File uploads use the `image` part
- **WHEN** a REST example uploads a document as multipart form data
- **THEN** the file part SHALL be named `image`; a part named `file` SHALL NOT appear, because the API rejects it with `Validation error` / `Image file is required`

#### Scenario: Envelopes are stated per endpoint, not assumed uniform
- **WHEN** a REST response example is shown
- **THEN** it SHALL reflect that endpoint's actual envelope — document-type reads wrap the object in `data`, while `identify` returns its fields at the top level with no wrapper — and SHALL NOT present one envelope as applying to all endpoints

#### Scenario: CLI-versus-REST envelope difference is called out
- **WHEN** the document-type REST response is documented alongside the CLI equivalent
- **THEN** it SHALL note that the CLI unwraps the `data` envelope and prints the object flat, so the extraction path differs (`jq .data.jsonSchema` over REST, `jq .jsonSchema` via the CLI)

#### Scenario: Unverified examples are marked
- **WHEN** a REST example has not been checked against the live API
- **THEN** it SHALL be labeled as unverified and SHALL name the authoritative source to trust instead, rather than being presented as confirmed

### Requirement: The organization code prefix is documented wherever a created code is reused

The skill SHALL state that the API namespaces org-owned document types: the value passed to `types create --code` is not necessarily the stored `codeType`, and the un-prefixed code does not resolve. Every place the skill creates a type and then uses its code SHALL take the code from the create response rather than reusing the requested value. Public catalog types SHALL be described as unprefixed.

#### Scenario: Create-then-use flows read the real code
- **WHEN** guidance creates a document type and subsequently references it (`convert -t`, `types get`, `types update`)
- **THEN** it SHALL obtain the code from the first JSON document of the create response (e.g. `jq -rs '.[0].codeType'`), because CLI 0.9.0 and earlier print two, rather than reusing the `--code` argument

#### Scenario: The 404 symptom is findable
- **WHEN** the troubleshooting tables are read
- **THEN** at least one row SHALL map `Document type "<code>" not found` immediately after a successful create to the org-prefix cause, with reading `.codeType` as the fix

#### Scenario: Duplicate code failure is documented
- **WHEN** guidance covers scripting `types create`
- **THEN** it SHALL note that reusing an existing code fails with `409`

### Requirement: OAuth organization choice is documented on the consent screen
Wherever the skill documents `docutray login --oauth` for users with several organizations, it SHALL say that the organization is chosen on the DocuTray consent screen (CLI ≥ 0.5.0), and SHALL NOT present creating a dashboard API key as the way to pick an organization, only as a fallback for headless setups.

#### Scenario: Wrong-organization troubleshooting row
- **WHEN** `SKILL.md` §9 or `references/setup/troubleshooting.md` lists the symptom of an OAuth login into the wrong organization
- **THEN** the fix SHALL be to re-run `docutray login --oauth` and pick the organization on the consent screen, upgrading the CLI first if it is older than 0.5.0

#### Scenario: Observed login output matches 0.5.0
- **WHEN** `references/setup/cli.md` shows the stderr of `docutray login --oauth`
- **THEN** it SHALL NOT include the removed `Multiple organizations found, using: …` line, and SHALL explain the `Organization was not chosen in the browser; using: …` line and the `OAuth error (invalid_scope)` failure against a deployment without the `docutray:cli` scope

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

### Requirement: Informational conversion validation
The skill SHALL distinguish conversion success from data validity and describe convert status plus validation outcomes, skipped validation and system failure.

#### Scenario: Unknown validity
- **WHEN** validation is null, absent or status:error
- **THEN** the agent does not infer data validity, and recognizes null as skipped and status:error as incomplete checks or missing records

#### Scenario: Invalid data
- **WHEN** conversion succeeds with validation.valid false
- **THEN** the skill explains that conversion remains successful and recommends an explicit validity gate when needed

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

### Requirement: Examples run in the tests
The repository SHALL run the Bash, Python and TypeScript examples of the skill with published versions of the CLI and the SDKs, on every pull request. The tests SHALL use a simulated API that rejects unknown request fields and document type codes, and SHALL NOT reach any other host or read real credentials.

#### Scenario: An example is wrong
- **WHEN** an example exits with an error, reads a field that does not exist, uses a flag that does not exist or does not compile
- **THEN** the tests SHALL fail and name its file and line

#### Scenario: An example reaches another host
- **WHEN** an example tries to connect outside the machine, even if it catches the error
- **THEN** the connection SHALL be blocked and the test SHALL fail

#### Scenario: Examples that cannot run
- **WHEN** an example is not run, such as the installation commands
- **THEN** the tests SHALL list it explicitly
