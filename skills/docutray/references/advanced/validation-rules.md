# Validation rules: author, test, save

Rules commands need CLI **0.6.0+**, Node SDK **0.2.0+** or Python SDK **0.3.0+**; pinning `today` with `referenceDate` needs CLI **0.8.0+**, Node SDK **0.4.0+** or Python SDK **0.5.0+**. Checked against the published CLI **0.8.0**, Node SDK **0.4.0**, Python SDK **0.5.0**, the MCP tools and the DocuTray validation guide (docutray `main` `e12e2b65`). The API deployment must also support DSL rules. The maintained [validation guide](https://docs.docutray.com/docs/guides/validation) and [operator reference](https://docs.docutray.com/docs/guides/validation-operators) are the source of truth: consult them for any operator or behavior not shown here.

## Choose the checks

Read the type's actual JSON Schema and saved `dslRules` first; paths must match the extracted `data`, not the conversion envelope. JSON Schema handles structure, required fields, formats and enums. DSL adds business constraints such as totals, comparisons across fields, conditions and per-item checks. Store rule text in `dslRules`, not a `validationRules` property.

Rules are plain text, one per line. `#` starts a comment outside quotes. A rule has a subject, an operator and any parameters, optionally followed by a severity and a message:

```text
field.invoice_number required
field.total greaterThan 0
field.currency in("CLP", "USD")
field.due_date dateAfterOrEqual field.issue_date
field.items[*].amount greaterOrEqual 0
field.consignee_tax_id format rut

define itemsTotal sum field.items[*].amount
calculated.itemsTotal equalsWithPrecision(field.subtotal, 2) "Las líneas no suman el subtotal"
define expectedTotal sum field.subtotal field.tax
field.total equalsWithPrecision(calculated.expectedTotal, 2)

when field.discount greaterThan 0 then {
  field.discount_reason required
}

forEach field.items[*] as it then {
  it.description required
  it.quantity greaterThan 0
  define lineAmount multiply it.quantity it.unit_price
  calculated.lineAmount equalsWithTolerance(it.amount, 0.01)
}

field.items[*].line sequential(1)
field.items[*] unique(code)
field.invoice_date dateBeforeOrEqual today "The invoice date cannot be in the future"
field.invoice_date dateWithinDays(field.shipment_date, 0, 45)
field.packages[*].weight lessOrEqual 30000 warning "Peso por bulto inusual"
```

### Syntax

- `field.x` addresses root data, `field.supplier.tax_id` nested data, `[0]` an indexed item, and `[*]` every item (write `field.items[*]`, never `field.items.[*]`). Inside `forEach … as it`, `it.x` refers to that item (default alias `item` without `as`); `field.x` still addresses the root.
- Single-parameter operators accept `greaterThan 0` or `greaterThan(0)`. Two or more values always go in parentheses: `between(0, 0.19)`, `dateBetween(a, b)`, `in("CLP", "USD")`. `in "CLP" "USD"` is a **syntax error** (the second text would be read as the message). Quote text literals; quoted `"field.x"` is literal text.
- **Severity and message:** end any validating rule with `warning` and/or a quoted message, in either order: `<rule> [warning | error] ["message"]`. A `warning` goes to `warnings` and does not change `valid`; the message replaces the issue text but keeps `code`, `field` and `details`. It does not apply to `define` (it would be read as another operand) nor after a block's closing `}`.
- `today` is the validation date (UTC calendar day) and works as a parameter of any date operator. Write it bare: `field.today` (a field) and `"today"` (text) both compile, so that mistake only shows up at run time. No arithmetic: `today - 30` is a syntax error; use `dateWithinDays(today, -30, 0)`. Because `today` is a UTC day, it is off by one near local midnight in both directions. Behind UTC (e.g. Chile) it advances in the local evening, so a document dated tomorrow in local time can pass a "not in the future" rule. Ahead of UTC, a document dated today can look like it is in the future for a few hours. Allow a day of margin where that matters, e.g. `dateWithinDays(today, -30, 1)`.

### What `today` is

- Conversions (sync, async, multi-prompt): the day the conversion was requested, even when revalidated later.
- Trays: the upload day. Steps: the day the step execution started.
- On-demand validation (REST `/validate`, MCP `validate_document_data`, CLI `types rules test`, SDK `validate`): the `referenceDate` you pass, or the current UTC date when omitted; the response echoes `referenceDate`. Pin it to reproduce a past conversion's `today` or to make a CI gate independent of the day it runs. It works with or without a rules override; anything other than a `YYYY-MM-DD` calendar day is rejected (REST `400`; see the per-client behaviour below).

| Path | Pin `today` to 2024-03-31 |
|---|---|
| CLI 0.8.0+ | `docutray types rules test acme_invoice --data extracted.json --reference-date 2024-03-31` (human output adds a `Today:` line; `--json` carries `referenceDate`) |
| Node SDK 0.4.0+ | `client.documentTypes.validate(typeId, data, { referenceDate: '2024-03-31' })`; `result.referenceDate` |
| Python SDK 0.5.0+ | `client.document_types.validate(type_id, data, reference_date=date(2024, 3, 31))` (or `"2024-03-31"`; a `datetime` raises `TypeError`); `result.reference_date` is a `date` |
| REST | `POST /api/document-types/{id}/validate?referenceDate=2024-03-31` |
| MCP | `validate_document_data` with `"referenceDate":"2024-03-31"` |

Older clients (CLI ≤ 0.7.1, Node ≤ 0.3.0, Python ≤ 0.4.1) cannot send it and always use the current UTC date: upgrade, or use MCP or REST. The CLI exits **2** with no result both when the API rejects the date and when the API does not apply it (a deployment that predates the parameter echoes no `referenceDate`): treat that exit as "could not evaluate on that date", never as an invalid document. The SDKs raise `BadRequestError` on a rejected date; against such an older API, check that the echoed `referenceDate` matches the one you sent.

### Operators worth knowing

Most operators skip missing/null subjects. Add `required` (missing, `null` or `""` fail) or `exists` (missing or `null` fail) when absence must fail. A missing reference used as a **parameter** fails with `FIELD_REFERENCE_NOT_FOUND`.

| Need | Use |
|---|---|
| Totals with rounding | `equalsWithPrecision(x, 2)`, `equalsWithTolerance(x, 0.05)`, `equalsWithinPercent(x, 2)` |
| Check digits | `format rut` (Chilean RUT), `format iso6346` (container number); other formats: `email`, `date`, `time`, `datetime`, `url`, `phone`, `uuid` |
| Digits that matter as written (codes, leading zeros) | `pattern("^[0-9]{8}$")` or a `format`, not `equals` (text that reads as a number is compared numerically) |
| Dates N days apart | `dateWithinDays(reference, min, max)`: *date − reference* in `[min, max]` days |
| Compare list elements with each other | `unique` / `unique(key, …)` (up to 8 keys), `sorted` / `sorted(desc)` / `sorted(strict)`, `sequential` / `sequential(start)` |

Whole-list operators (`unique`, `sorted`, `sequential`) walk exactly **one** `[*]` list and report one issue, on the first offending element. To check an inner list per outer element, put the rule in a `forEach` over the outer list (`inv.items[*].line unique`). They cannot be used in a `when` condition.

### Calculated values (`define`)

- `define <name> <expression>` stores `calculated.<name>`. Expressions: `sum`/`add`, `subtract`, `multiply`, `divide`, `average`, `min`, `max`, `count` (optionally `where <property> <symbol> <number>` with `>`, `<`, `>=`, `<=`, `=`, `==` or `!=`: `define big count field.items[*] where amount > 100`; `where amount greaterThan 100` is a parse error), `concat`, or a field/literal. There are no infix expressions: `define x field.a * field.b` is a syntax error; write `define x multiply field.a field.b`.
- `multiply` (2+ operands) and `divide` (exactly 2: dividend, divisor) take **one** value per operand. A `[*]` operand only works inside a `forEach` that binds it (`it.quantity`); outside, it is a syntax error. Division by zero fails the `define`. Results are not rounded: compare with `equalsWithTolerance` / `equalsWithPrecision`.
- `sum … skipNull` (only `sum`) leaves out `null` values and properties missing from `[*]` elements, for nullable extraction columns. It cannot tell a missing value from a misspelled property, so pair it with an `exists … warning` rule when absence matters: `field.packages[*].weight exists warning "Bulto sin peso"`.
- Rules run in order: define before use. Undefined `calculated` references are rejected with line/column diagnostics by API/MCP compile checks. A failed calculation (missing field, non-number, `null` without `skipNull`) reports an issue on `define` and leaves the variable undefined; later rules that use it fail with `FIELD_REFERENCE_NOT_FOUND`.
- A variable first defined **inside** a `forEach` is recomputed per element and is undefined again after the block: a rule after the block that reads it fails. Define it before the block to keep a result (e.g. an accumulator `define acc sum 0`, then `define acc sum calculated.acc item.amount` inside).

### Lists and data shape

- Wildcards on the same array pair by index (`field.c[*].votes equals(field.c[*].votes_in_words)`). A `[*]` reference to a **different** list has no single value: each element reports `RULE_EXECUTION_ERROR` (other rules still run). Compare across lists with a fixed index, a `forEach` with a fixed reference, or totals computed with `define`.
- When the extracted data is a list at the root (schema `{"type":"array"}`), write rules from `field[*]` (`field[*].amount greaterThan 0`, `forEach field[*] as invoice`). Prefer extracting several documents as a list under a root property (`invoices`) when you design the schema.
- `PATH_SHAPE_MISMATCH` means the rule does not match the data shape: `[*]` over a value that is not a list, or `field.x` when the root is a list. Fix the path (or the schema); a custom message does not replace it, a `warning` suffix applies.
- `forEach` requires an existing array (otherwise `INVALID_TYPE`); `when` on a missing/null field is false and runs `otherwise`; a `when` on `[*]` holds when any element matches.
- API rules are limited to 64 KiB UTF-8. Do not assume arbitrary expressions or operators are supported; check the operator reference for anything not listed here.

## CLI workflow (0.6.0+)

Use the stored `codeType` (including the organization's prefix). The CLI resolves it to the internal ID. First inspect and back up the current rules:

```bash
docutray types get acme_invoice --json
docutray types rules get acme_invoice --raw > previous-rules.dsl
```

Write proposed rules to a separate `rules.dsl`. Extract sample data with `jq '.data' result.json > extracted.json`; do not pass `{data, validation}` as the document to validate.

```bash
# Dry-run replacement rules: nothing is saved
docutray types rules test acme_invoice --data extracted.json --rules rules.dsl
# Also test deliberately invalid data to verify the expected issues
docutray types rules test acme_invoice --data invalid.json --rules rules.dsl

# After reviewing results and fixing unintended failures, replace saved rules
docutray types rules set acme_invoice rules.dsl
docutray types rules get acme_invoice --raw
# Omitting --rules tests the saved rules
docutray types rules test acme_invoice --data extracted.json
```

A deliberately invalid fixture should exit **1** with the intended issues. Compilation/API/input errors exit **2** and do not establish whether the data is valid. Review schema issues as well as rule issues before saving. Saving replaces all rules, so preserve existing constraints unless the requested change removes them.

| Command | Inputs and behavior |
|---|---|
| `types rules get CODE [--raw \| --json]` | JSON is `{codeType, dslRules}`; `dslRules` is text or `null`. `--raw` emits only text, empty when there are no rules. `--raw` and `--json` are exclusive. |
| `types rules set CODE RULES [--json]` | Positional `RULES`: file, inline DSL or `-` for stdin. No `--file` / `--rules` flag. |
| `types rules set CODE --clear [--json]` | Remove all rules; incompatible with a positional rules value. |
| `types rules test CODE --data DATA [--rules RULES] [--reference-date YYYY-MM-DD] [--json]` | `DATA`: JSON file, inline JSON or `-`. `RULES`: file, inline DSL or `-`; omit to use saved rules. `--reference-date` (0.8.0+) fixes `today`; see [What `today` is](#what-today-is). |

Only one of `--data` and `--rules` can consume stdin. Empty rules text is rejected by `set` and `test --rules`: use `set --clear` to remove saved rules; omit `--rules` to test stored rules. Path-like DSL input that does not exist fails locally. Use real files for multiline rules to avoid shell quoting problems.

```bash
cat rules.dsl | docutray types rules set acme_invoice -
docutray types rules test acme_invoice --data '{"total":10}' --rules 'field.total greaterThan 0'
# Only when the user requests removal
docutray types rules set acme_invoice --clear
```

Test exits are **0 valid / 1 invalid / 2 error**. Unlike conversion commands, this command can gate scripts or CI. Invalid DSL is rejected with diagnostics before persistence; fix reported line/column errors. Public platform types cannot be changed: use an organization-owned type for writes.

## MCP equivalents (prefer when available)

1. `get_document_type` accepts `document_type` (ID or code) and returns `json_schema` and saved `dslRules`.
2. Dry-run using `validate_document_data`:

   ```json
   {"document_type":"acme_invoice","data":{"total":10},"dslRules":"field.total greaterThan 0"}
   ```

   Omit `dslRules` to use saved rules. `null` or empty text disables DSL for this dry-run only; the schema still runs. Optional `referenceDate` (`YYYY-MM-DD`) sets what `today` means; `data` may be a list for root-list types. No rules or versions are saved.
3. Save using `update_document_type_validation_rules`:

   ```json
   {"codeType":"acme_invoice","dslRules":"field.total greaterThan 0"}
   ```

   Send exactly one of `codeType` or `documentTypeId`. Requires `docutray:document_types:write` and an organization-owned type. `null` or empty text clears saved rules; unchanged text is a no-op. Read back with `get_document_type`.

MCP compilation failures include line/column diagnostics. `convert_document` and `get_conversion_status` expose informational `validation`; very long issue lists may be shortened, so use on-demand validation or REST when complete detail is needed.

## SDK and REST equivalents

SDK methods take the **internal ID**, not `codeType`; in Python, `client.document_types.get_by_code(code)` resolves it, otherwise resolve it from the paginated type listing (see [Types](../platform/types.md)). To pin `today`, pass `referenceDate` (Node 0.4.0+) or `reference_date` (Python 0.5.0+); see [What `today` is](#what-today-is). These examples assume `typeId` / `type_id` already identifies the desired type.

```typescript
// docutray Node SDK >= 0.2.0; client is a DocuTray instance
const current = await client.documentTypes.get(typeId);
const rules = 'field.total greaterThan 0';
const checked = await client.documentTypes.validate(typeId, { total: 10 }, { dslRules: rules });
// After reviewing checked.valid and checked.issues:
await client.documentTypes.update(typeId, { dslRules: rules });
const saved = await client.documentTypes.get(typeId);
// Clear only when requested:
await client.documentTypes.update(typeId, { dslRules: null });
```

```python
# docutray Python SDK >= 0.3.0; client is a Client instance
current = client.document_types.get(type_id)
rules = "field.total greaterThan 0"
checked = client.document_types.validate(type_id, {"total": 10}, dsl_rules=rules)
# After reviewing checked.valid and checked.issues:
client.document_types.update(type_id, dsl_rules=rules)
saved = client.document_types.get(type_id)
# Clear only when requested:
client.document_types.update(type_id, dsl_rules=None)
```

Both SDKs support rules at create/update: Node uses `dslRules`, Python arguments use `dsl_rules`; returned `DocumentType` keeps the API spelling `dslRules`. Omit the validate override to use saved rules; pass `null` / `None` to test without DSL. Compilation failures raise `DSLValidationError` with diagnostics. CLI create/update have no equivalent DSL flag; use `types rules set` after creation. Even `types create --schema <full-export.json>` does not carry over exported `dslRules`: extract them separately, dry-run them against the new type, save with `types rules set`, and read back.

REST (`Authorization: Bearer $DOCUTRAY_API_KEY`):

| Operation | Request |
|---|---|
| Read | `GET /api/document-types/{id}` → stored `dslRules` |
| Test stored rules | `POST /api/document-types/{id}/validate?dryRun=false` with the extracted object as the entire JSON body |
| Dry-run override | Same endpoint with `?dryRun=true`, body `{"data":{"total":10},"dslRules":"field.total greaterThan 0"}` |
| Fix `today` | Add `referenceDate=YYYY-MM-DD` to the query of the validate URL (invalid dates → `400`) |
| Replace | `PUT /api/document-types/{id}` with `{"dslRules":"field.total greaterThan 0"}` |
| Clear | Same PUT with `{"dslRules":null}` |

Always send `dryRun`: without it, the API guesses the mode from the shape of the body, which is deprecated and misreads a document whose root keys are `data` and `dslRules`. API/MCP accept empty text or null to disable DSL; the CLI instead requires `--clear` for persistence and rejects empty `--rules`. Read back after saving.

## Read results correctly

On-demand `/validate`, CLI `types rules test`, and MCP `validate_document_data` return `valid`, structured `issues`, plus legacy `errors`/`warnings` summaries (`count`, `messages`). Older responses may omit `valid`/`issues`; prefer SDK compatibility helpers such as Node `isValidationValid`, or inspect error counts. Do not confuse those summaries with conversion arrays.

Issues include `field`, `message`, `severity`, `code`, `source` (`schema` or `rule`), and optionally `value`, `rule`, `details`. Concrete array paths such as `items[1].amount` identify failing rows. Use stable codes for branching; messages are human-facing Spanish text.

Conversion `validation` has a different shape:

- Outcome: `{valid, errors: Issue[], warnings: Issue[]}`.
- `null`: skipped because the type has neither schema nor rules.
- `{"status":"error"}`: validation could not complete, or there is no validation record. This means unknown validity, not invalid data.

Conversion validation is informational: even invalid data can accompany status `SUCCESS`. Inspect `validation` explicitly, and use a dry-run validity gate when your workflow needs one. See [Convert](../platform/convert.md) for status recovery and webhook behavior.
