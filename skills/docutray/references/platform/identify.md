# Identify — detailed reference

Identify the type of a document by analyzing its content, against a candidate set you provide. Returns the best-matching document type plus alternatives ranked by confidence.

Checked with CLI 0.10.0, Node SDK 0.6.0 and Python SDK 0.7.0: this repository's tests run the examples against a simulated API. Run `docutray identify --help` to see your version's flags.

## Choose the candidates

- **CLI without `--types`** (0.6.0+): considers the document types of your organization, and none of the public ones. CLI 0.9.0 and earlier also send the drafts, so the request fails with 403 if there is one: pass [the published codes](types.md#build-a-candidate-list-for-identify). Later versions leave the drafts out.
- **CLI with `--types a,b`**: considers only those codes. Use it to include public types, and to get a better answer when you already know the plausible ones.
- **SDKs and REST**: the candidate list is required, with at least one code. The API answers `400` without it.

Don't pass every code from `types list`. If a code does not exist, is a draft or your organization cannot use it, the whole request fails and names it:

```json
{
  "error": "You do not have permission to use the following document types: other_org_type",
  "status": 403
}
```

## CLI usage

```text
docutray identify SOURCE [--types <code1>,<code2>[,…]] [other flags]
```

`SOURCE` is a local file path **or** a public URL.

### Flags (complete set)

| Flag | Required | Description |
|---|---|---|
| `--types=<csv>` | no (default: the types of your organization) | Comma-separated list of document type codes to identify against, e.g. `--types invoice,receipt,contract` |
| `--async` | no | Use async polling; status updates emitted to stderr |
| `--json` | no | Force JSON output (default when stdout is piped) |

There is **no** `--output` flag and **no** `-t/--type` (singular). `--types` (plural) is for restricting the candidate set, not for selecting a single type.

### Picking candidate codes

Strategies, ranked by likelihood of working:

1. **Use file-name / context hints.** If the file is `aws-invoice-2024.pdf`, candidates are `invoice`, `electronic_invoice`, `factura`, `factura_internacional`. Pass those.
2. **Look up codes from the listing.** `docutray types list --limit 100 | jq -r '.data[].codeType'` returns the codes of the first page (note the field is `codeType`, not `code`). Pick the ones plausible for the document.
3. **Try, drop, retry.** If `403 You do not have permission to use the following document types: <code1>, <code2>` comes back, drop those codes and retry with the rest.

### Examples

```bash
# The document types of your organization
docutray identify document.pdf

# Only these candidates, public types included
docutray identify document.pdf --types invoice,receipt,contract

# From a URL
docutray identify https://example.com/doc.pdf --types invoice,factura_internacional

# Force JSON
docutray identify document.pdf --types invoice,receipt --json

# Async with status polling
docutray identify document.pdf --types invoice,receipt --async
```

### Response shape

```json
{
  "document_type": {
    "code": "invoice",
    "name": "Invoice",
    "confidence": 0.99
  },
  "alternatives": [
    { "code": "factura_internacional", "name": "Factura Internacional", "confidence": 0.2 },
    { "code": "otro", "name": "Otro/No identificado", "confidence": 0.01 }
  ]
}
```

Notes:

- **No `data` envelope.** Fields are at the top level. (This differs from `convert`, which returns `{"data": {...}}`.)
- **`document_type` is an object**, not a string. Read `.document_type.code` for the matched type code, `.document_type.name` for the human-readable name, and `.document_type.confidence` for the score.
- **`alternatives[]` items use `code` / `name` / `confidence`** — same shape as `document_type`.
- `confidence` is in `[0, 1]`. The `otro` / "Other / unidentified" entry is a built-in catch-all that always appears among the alternatives even if it has low score.

### Confidence interpretation

Read `.document_type.confidence`:

| Range | Recommendation |
|---|---|
| `>= 0.9` | High — feed straight into `convert` |
| `0.7 – 0.9` | Moderate — review or ask the user before converting |
| `< 0.7` | Low — verify manually, widen the candidate list, or design a custom type |

## Python SDK

```python
from pathlib import Path

from docutray import Client

client = Client()
result = client.identify.run(
    file=Path("document.pdf"),
    document_type_code_options=["invoice", "receipt", "contract"],  # required
)
# IdentificationResult — no `.data` wrapper
print(result.document_type.code, result.document_type.name, result.document_type.confidence)
for alt in result.alternatives:
    print(alt.code, alt.name, alt.confidence)
```

Provide exactly one source: `file`, `url`, or `file_base64`. For async, `client.identify.run_async(...)` returns a status with `.wait()`, and `client.identify.get_status(identification_id)` polls manually.

## Node SDK

```typescript
import { DocuTray } from "docutray";
import { readFileSync } from "node:fs";

const client = new DocuTray();
const r = await client.identify.run({
  file: readFileSync("document.pdf"),
  documentTypeCodeOptions: ["invoice", "receipt", "contract"],   // required in practice
});
console.log(r.document_type.code, r.document_type.name, r.document_type.confidence);
for (const alt of r.alternatives ?? []) {
  console.log(alt.code, alt.name, alt.confidence);
}
```

Provide exactly one source: `file`, `url`, or `base64`. For async, `client.identify.runAsync(...)` returns a status with `.wait()`, and `client.identify.getStatus(id)` polls manually.

> **The SDK argument is `documentTypeCodeOptions` / `document_type_code_options`**, not `types` — that spelling is the CLI flag (`--types`).

## REST API

```bash
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -F "image=@document.pdf" \
  -F 'document_type_code_options=["invoice","receipt","contract"]' \
  https://app.docutray.com/api/identify
```

> The file part is **`image`**, also for PDFs, and the candidate list is **`document_type_code_options`**: a JSON-encoded array in a form, a plain array in JSON. `types` is only the name of the CLI flag. The response has no `data` envelope; see the shape above.

URL reference:

```bash
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url":"https://example.com/doc.pdf","document_type_code_options":["invoice","receipt","contract"]}' \
  https://app.docutray.com/api/identify
```

For long documents, `POST /api/identify-async` takes the same fields and returns an `id`. Read it with `GET /api/identify-async/status/{id}` until `status` is `SUCCESS` or `ERROR`.

## Identify → convert chain

```bash
TYPE=$(docutray identify document.pdf --types invoice,receipt,factura_internacional | jq -re '.document_type.code') || exit 1
docutray convert document.pdf -t "$TYPE" > result.json
```

In practice, gate the chain on confidence:

```bash
result=$(docutray identify document.pdf --types invoice,receipt,factura_internacional) || exit 1
TYPE=$(jq -r '.document_type.code' <<< "$result")

if jq -e '.document_type.confidence >= 0.9' <<< "$result" > /dev/null; then
  docutray convert document.pdf -t "$TYPE" > result.json
else
  echo "Low confidence for $TYPE: review needed" >&2
  exit 1
fi
```

To build the candidate list from the published types, see [Build a candidate list](types.md#build-a-candidate-list-for-identify).

## Timeouts

`identify` waits for one request, and `identify --async` polls for up to 5 minutes. A timeout does not cancel the work or avoid its cost: see [Timeouts, retries and billing](convert.md#timeouts-retries-and-billing).

## Supported file formats

JPEG, PNG, GIF, BMP, WebP, TIFF, PDF — max 100MB per file.
