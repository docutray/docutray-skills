# Convert — detailed reference

Checked with CLI 0.10.0, Node SDK 0.6.0 and Python SDK 0.7.0: this repository's tests run the examples against a simulated API. Run `docutray convert --help` to see your version's flags.

## CLI usage

```text
docutray convert SOURCE -t <code> [flags]
```

`SOURCE` is a local file path **or** a public URL.

### Flags (complete set)

| Flag | Required | Description |
|---|---|---|
| `-t`, `--type=<code>` | yes | Document type code (run `docutray types list` to see available codes) |
| `--async` | no | Start the conversion and poll until it ends; status updates go to stderr. Use it for long documents and for types in `multi_prompt` mode, which the synchronous route can reject with `400` |
| `--json` | no | Force JSON output (default when stdout is piped) |
| `--metadata=<json>` | no | Attach JSON metadata, e.g. `'{"ref":"order-123"}'` |
| `--timeout=<seconds>` | no | Polling timeout for async (default 300) |

`--webhook-url` appears in the help but has no effect: webhooks are configured per organization in the dashboard.

There is **no** `--output` / `-o` flag and **no** `--format` flag. Save to a file with shell redirection. There is no built-in CSV output — use `jq` or a downstream tool.

### Examples

```bash
# Sync — output to stdout
docutray convert invoice.pdf --type electronic_invoice

# From a URL
docutray convert https://example.com/doc.pdf -t electronic_invoice

# Save to file via redirection
docutray convert invoice.pdf -t electronic_invoice > result.json

# Async with a 10-minute timeout
docutray convert large-doc.pdf -t electronic_invoice --async --timeout 600

# Attach custom metadata
docutray convert invoice.pdf -t electronic_invoice \
  --metadata '{"ref":"order-123"}'
```

### Response shape

Top-level `data` whose keys come from the active document type's schema. There is no `success` envelope and no `fields` wrapper. Example values are illustrative:

```json
{
  "data": {
    "moneda": "USD",
    "fecha_emision": "2024-03-15",
    "monto_total": 1500.00,
    "detalle": [
      { "nombre": "Servicio", "cantidad": "1", "precio_total": 1500.00 }
    ]
  }
}
```

DocuTray's default org schemas often use Spanish key names (`moneda`, `detalle`, `fecha_pago`, …). The exact keys depend on the schema you defined or the public type you used.

## Exit codes

| Code | Meaning |
|---|---|
| `0` | Success |
| `1` | The command failed (missing argument, API error, timeout) or the document ended in `ERROR` |
| `2` | Unknown flag or invalid flag value: the message on stderr is **plain text**, not JSON |

- When `convert --async`, `identify --async` or `steps run` ends in `ERROR`, stdout still has the full JSON with its `status` and `error`. **CLI 0.9.0 and earlier exit with `0` in that case**: check `.status` too.
- The commands that only read a status (`convert status`, `split status`, `steps status`) exit with `0` even when that status is `ERROR`.
- Errors go to stderr as JSON, after one JSON line for each status update: `jq -s 'last'` reads the error.

```bash
if docutray convert invoice.pdf -t electronic_invoice --async > result.json 2> error.json \
  && jq -e '.status == "SUCCESS"' result.json > /dev/null; then
  jq '.data' result.json
else
  echo "Failed: $(jq -rs 'last.error // empty' error.json)$(jq -r '.error // empty' result.json)" >&2
fi
```

## Timeouts, retries and billing

**A timeout does not cancel the work and does not avoid its cost.** The server may still be processing the document, so sending it again can be billed again. Resume with the ID instead.

| Call | How long it waits | After a timeout |
|---|---|---|
| CLI `convert`, `identify` | One request, up to 5 minutes | There is no ID to resume with. Check your usage before you send the document again |
| CLI `convert --async` | `--timeout`, 300 s by default | `docutray convert status <conversion-id>` |
| CLI `identify --async` | 5 minutes, fixed | The CLI has no command to read it later |
| CLI `steps run` | 5 minutes, fixed | `docutray steps status <execution-id>`. CLI 0.9.0 and earlier do not show the ID: run long steps with `--no-wait` |
| CLI `split` | `--timeout`, 1800 s by default | `docutray split status <split-id>` |
| SDK `convert.run()`, `identify.run()` | One request: up to 5 minutes in Node (the limit of its `fetch`) and 10 in Python | No ID, as in the CLI |
| SDK `wait()` of conversions, identifications and steps | 5 minutes by default. `timeout` changes it: milliseconds in Node, seconds in Python | `getStatus(id)` / `get_status(id)` |
| SDK `wait()` of splits | 30 minutes by default | `client.split.wait(split_id)` |

**For documents of many pages use the asynchronous route** (`--async`, `runAsync()`, `run_async()`): it has no request held open, and its ID lets you resume without sending the document again.

The CLI and the SDKs send a document again by themselves only if it is certain that the server did not start working on it: they could not connect, or the API answered `429` or `503`. They never do it after a timeout, a lost connection or a `500`, `502` or `504`, and neither should your code. A `402` means that the monthly page quota is used up: retrying does not help.

> **CLI 0.9.0, Node SDK 0.5.0, Python SDK 0.6.0 and earlier behave differently:** synchronous calls wait 60 seconds, and after a timeout or a `5xx` error they send the document again up to 2 times, which can be billed each time. Upgrade if you can. With those versions use the asynchronous route for any document that can take more than a minute, or disable the retries in the SDK client (`maxRetries: 0`, `max_retries=0`).

## Conversion status and validation (CLI 0.6.0+)

```bash
docutray convert status conv_abc123 --json
docutray convert status conv_abc123 --json | jq .validation
```

`convert status CONVERSION-ID [--json]` queries once. Use the ID reported on an async timeout to recover later; `convert --async` already polls until completion or timeout. JSON output preserves `validation` verbatim; TTY output shows a readable validation block after the result.

A completed conversion carries a top-level `validation` alongside `data`:

| Value | Meaning |
|---|---|
| `{"valid":true,"errors":[],"warnings":[]}` | Validation ran; no errors |
| `{"valid":false,"errors":[…],"warnings":[]}` | Validation ran; data has errors |
| `null` | Skipped: no JSON Schema and no DSL rules |
| `{"status":"error"}` | Checks could not complete, or no validation record exists; validity is unknown |
| Field absent | Older API deployment, or a status response before completion; do not infer validity |

Validation is **informational**. Invalid data still returns with conversion status `SUCCESS`; neither `convert` nor `convert status` exits nonzero solely because data is invalid. Use `types rules test` for a script validity gate (0 valid / 1 invalid / 2 error). Do not treat `null` or `status:error` as a valid outcome. To check again, validate `data` against the type using CLI/MCP/SDK.

Conversion `errors` and `warnings` are arrays of structured issues; on-demand validation instead returns `valid`, `issues`, and error/warning count-and-message summaries. See [Validation rules](../advanced/validation-rules.md).

Node 0.2.0 and Python 0.3.0 expose `result.validation` and status validation; the same detailed union is present in `CONVERSION_COMPLETED` webhooks. Steps use summaries instead of these arrays. In Node, narrow with `isValidationOutcome` / `isValidationSystemFailure`; in Python, distinguish `ValidationOutcome`, `ValidationSystemFailure`, and `None` before reading `.valid`.

## Python SDK

```python
from pathlib import Path

from docutray import Client

client = Client()

# Sync — exactly one source: file, url, or file_base64
result = client.convert.run(
    file=Path("invoice.pdf"),
    document_type_code="electronic_invoice",
)
print(result.data)

# From a URL, with metadata
result = client.convert.run(
    url="https://example.com/invoice.pdf",
    document_type_code="electronic_invoice",
    document_metadata={"ref": "order-123"},
)

# Long documents: run_async() returns at once. Keep conversion_id to resume after a timeout
status = client.convert.run_async(
    file=Path("large-doc.pdf"),
    document_type_code="electronic_invoice",
)
result = status.wait(on_status=lambda s: print(s.status), timeout=900)  # seconds, 300 by default
if result.status == "ERROR":
    raise RuntimeError(result.error)
print(result.data)

current = client.convert.get_status(status.conversion_id)  # reads it once

# Asyncio client
from docutray import AsyncClient

async def run():
    aclient = AsyncClient()
    result = await aclient.convert.run(
        file=Path("invoice.pdf"),
        document_type_code="electronic_invoice",
    )
```

## Node SDK

```typescript
import { DocuTray } from "docutray";
import { readFileSync } from "node:fs";

const client = new DocuTray();

// Sync — exactly one source: file, url, or base64
const r1 = await client.convert.run({
  file: readFileSync("invoice.pdf"),
  documentTypeCode: "electronic_invoice",
});
console.log(r1.data);

// From a URL, with metadata
const r2 = await client.convert.run({
  url: "https://example.com/invoice.pdf",
  documentTypeCode: "electronic_invoice",
  documentMetadata: { ref: "order-123" },
});

// Long documents: runAsync() returns at once. Keep conversion_id to resume after a timeout
const status = await client.convert.runAsync({
  file: readFileSync("large-doc.pdf"),
  documentTypeCode: "electronic_invoice",
});
const result = await status.wait({ onStatus: (s) => console.log(s.status), timeout: 900_000 }); // ms, 5 minutes by default
if (result.status === "ERROR") throw new Error(result.error ?? "conversion failed");
console.log(result.data);

const current = await client.convert.getStatus(status.conversion_id); // reads it once
```

## REST API

The file part is named **`image`**, also for PDFs, and the type goes in **`document_type_code`**. In JSON, the document goes in `image_url`, or in `image_base64` with `image_content_type`.

### Synchronous

```bash
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -F "image=@invoice.pdf" \
  -F "document_type_code=electronic_invoice" \
  https://app.docutray.com/api/convert
```

Or with a URL reference:

```bash
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/invoice.pdf", "document_type_code": "electronic_invoice"}' \
  https://app.docutray.com/api/convert
```

Response:

```json
{
  "data": {
    "moneda": "USD",
    "monto_total": 1500.00,
    "detalle": [ { "nombre": "Servicio", "precio_total": 1500.00 } ]
  },
  "validation": { "valid": true, "errors": [], "warnings": [] }
}
```

### Asynchronous (with polling)

Start the conversion and poll the status endpoint until `SUCCESS` or `ERROR`. The CLI's `--async` flag wraps this loop for you; in REST, do it manually:

```bash
# Start
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -F "image=@large-doc.pdf" \
  -F "document_type_code=electronic_invoice" \
  https://app.docutray.com/api/convert-async

# → { "conversion_id": "conv_abc123", "status": "ENQUEUED", "status_url": "…" }

# Poll
curl -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  https://app.docutray.com/api/convert-async/status/conv_abc123
```

Status values: `ENQUEUED` → `PROCESSING` → `SUCCESS` | `ERROR`. `status` is at the root; the extracted data is in `data` on `SUCCESS`, and the reason in `error` on `ERROR`.

## Batch processing

### CLI

```bash
# Same type for every file; a failed file does not stop the others
for f in documents/*.pdf; do
  # The status is checked because CLI 0.9.0 and earlier exit with 0 when the document ends in ERROR
  docutray convert "$f" -t electronic_invoice --async > "${f%.pdf}.json" \
    && jq -e '.status == "SUCCESS"' "${f%.pdf}.json" > /dev/null || echo "Failed: $f" >&2
done

# Identify each file first, then convert
for f in documents/*.pdf; do
  TYPE=$(docutray identify "$f" --types invoice,receipt,electronic_invoice | jq -re '.document_type.code') \
    || { echo "Failed: $f" >&2; continue; }
  docutray convert "$f" -t "$TYPE" --async > "${f%.pdf}.json" \
    && jq -e '.status == "SUCCESS"' "${f%.pdf}.json" > /dev/null || echo "Failed: $f" >&2
done
```

### Python (up to 4 at a time)

```python
import asyncio, json, sys
from pathlib import Path
from docutray import AsyncClient

async def main():
    client = AsyncClient()
    slots = asyncio.Semaphore(4)

    async def convert(path: Path):
        conversion_id = None
        try:
            async with slots:
                status = await client.convert.run_async(file=path, document_type_code="electronic_invoice")
                conversion_id = status.conversion_id
                result = await status.wait_async()
            if result.status != "SUCCESS":
                raise RuntimeError(result.error)
            path.with_suffix(".json").write_text(json.dumps(result.data))
        except Exception as error:
            # After a timeout, read it later with get_status(conversion_id): do not send it again
            print(f"Failed: {path} ({conversion_id or 'no ID'}): {error}", file=sys.stderr)

    await asyncio.gather(*[convert(p) for p in Path("documents").glob("*.pdf")])

asyncio.run(main())
```

### Node (up to 4 at a time)

```typescript
import { DocuTray } from "docutray";
import { readFileSync } from "node:fs";
import { readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const client = new DocuTray();
const files = (await readdir("documents")).filter((f) => f.endsWith(".pdf"));

async function worker() {
  for (let name = files.shift(); name; name = files.shift()) {
    const path = join("documents", name);
    let conversionId;
    try {
      const status = await client.convert.runAsync({
        file: readFileSync(path),
        filename: name,
        documentTypeCode: "electronic_invoice",
      });
      conversionId = status.conversion_id;
      const result = await status.wait();
      if (result.status !== "SUCCESS") throw new Error(result.error ?? "conversion failed");
      await writeFile(path.replace(/\.pdf$/, ".json"), JSON.stringify(result.data));
    } catch (error) {
      // After a timeout, read it later with getStatus(conversionId): do not send it again
      console.error(`Failed: ${path} (${conversionId ?? "no ID"}): ${error}`);
    }
  }
}

await Promise.all([worker(), worker(), worker(), worker()]);
```

## Piping and composition

```bash
# Extract a specific field with jq
docutray convert invoice.pdf -t electronic_invoice | jq '.data.total'

# Save the data subtree only
docutray convert invoice.pdf -t electronic_invoice | jq '.data' > extracted.json

# Chain identify → convert (the response of identify has no `data` wrapper)
TYPE=$(docutray identify document.pdf --types invoice,receipt | jq -re '.document_type.code') || exit 1
docutray convert document.pdf -t "$TYPE"
```

## Supported file formats

JPEG, PNG, GIF, BMP, WebP, TIFF, PDF — max 100MB per file.
