# Steps — detailed reference

Steps are reusable processing pipelines configured in the DocuTray dashboard. The CLI, the SDKs and the REST API run a step on a document and read its status. There is no synchronous version: a run returns an execution ID, and the CLI waits for you by default.

## CLI

### `steps run`

```text
docutray steps run STEP-ID SOURCE [--json] [--metadata <json>] [--no-wait]
```

`SOURCE` is a file path **or** a public URL, as a positional argument: there is no `--input` flag.

| Flag | Description |
|---|---|
| `--no-wait` | Return at once with the execution ID instead of waiting |
| `--json` | Force JSON output (default when piped) |
| `--metadata=<json>` | Attach JSON metadata to the execution |

```bash
# Run and wait for the result (up to 5 minutes)
docutray steps run extract-fields invoice.pdf

# Run on a URL
docutray steps run extract-fields https://example.com/doc.pdf

# Return at once: {"id":"exec_abc123","status":"ENQUEUED",…}
docutray steps run extract-fields invoice.pdf --no-wait

# Attach metadata
docutray steps run extract-fields invoice.pdf --metadata '{"ref":"order-123"}'
```

The wait is 5 minutes and cannot be changed. For longer steps use `--no-wait` and read the status with the ID. **CLI 0.9.0 and earlier do not show the ID when the wait times out**, so there is no way to resume: with them, use `--no-wait` for any step that can take more than 5 minutes.

### `steps status`

```bash
docutray steps status exec_abc123
```

It queries once and exits 0 in any state, also `ERROR`: read `.status`.

### Run now, read later

The run returns the ID as **`id`**. Everything is at the root of the JSON: there is no `data` envelope around `id` or `status`.

```bash
exec_id=$(docutray steps run extract-fields invoice.pdf --no-wait | jq -re '.id') || exit 1
echo "Execution: $exec_id" >&2 # to resume if the loop stops

while true; do
  result=$(docutray steps status "$exec_id") || exit 1
  case "$(jq -r '.status' <<< "$result")" in
    SUCCESS) jq '.data' <<< "$result"; break ;;
    ERROR) jq -r '.error.message' <<< "$result" >&2; exit 1 ;;
    *) sleep 2 ;; # ENQUEUED or PROCESSING
  esac
done
```

## Status values

| Status | Description |
|---|---|
| `ENQUEUED` | Accepted, waiting to start |
| `PROCESSING` | Running. The API does not report progress |
| `SUCCESS` | Finished; the extracted data is in `data` |
| `ERROR` | Failed; the reason is in `error.message` |

Response to the run:

```json
{ "id": "exec_abc123", "execution_id": "exec_abc123", "status": "ENQUEUED", "step_id": "extract-fields", "step_name": "Extract fields" }
```

Older API deployments send only `id`. Status on `SUCCESS`:

```json
{
  "execution_id": "exec_abc123",
  "status": "SUCCESS",
  "request_timestamp": "2026-01-15T10:30:00.000Z",
  "response_timestamp": "2026-01-15T10:30:05.000Z",
  "data": { "moneda": "USD", "monto_total": 1500.00 },
  "validation": { "errors": { "count": 0, "messages": [] }, "warnings": { "count": 0, "messages": [] } }
}
```

Status on `ERROR`:

```json
{
  "execution_id": "exec_abc123",
  "status": "ERROR",
  "request_timestamp": "2026-01-15T10:30:00.000Z",
  "response_timestamp": "2026-01-15T10:30:05.000Z",
  "error": { "message": "OCR processing failed" }
}
```

The keys of `data` depend on the document type. `validation` is a summary with counts, not the arrays that a conversion returns, and it never changes the status.

## Python SDK

```python
from pathlib import Path

from docutray import Client

client = Client()

# Returns at once. Keep execution_id: it is how you resume after a timeout
execution = client.steps.run_async("extract-fields", file=Path("invoice.pdf"))
print(execution.execution_id, execution.status)

# Wait until it ends, up to 300 seconds by default
final = execution.wait(on_status=lambda s: print(s.status), timeout=900)
if final.status == "ERROR":
    raise RuntimeError(final.error)
print(final.data)

# Read the status once, for example after a timeout
status = client.steps.get_status(execution.execution_id)
print(status.status)
```

Provide exactly one source: `file`, `url`, or `file_base64`. Optional: `content_type`, `document_metadata`. With `AsyncClient`, use `await execution.wait_async()`.

## Node SDK

```typescript
import { DocuTray } from "docutray";
import { readFileSync } from "node:fs";

const client = new DocuTray();

// Returns at once. Keep id: it is how you resume after a timeout
const execution = await client.steps.runAsync({
  stepId: "extract-fields",
  file: readFileSync("invoice.pdf"),
  filename: "invoice.pdf",
});
console.log(execution.id, execution.status);

// Wait until it ends, up to 5 minutes by default (milliseconds)
const final = await execution.wait({ onStatus: (s) => console.log(s.status), timeout: 900_000 });
if (final.status === "ERROR") throw new Error(final.error?.message);
console.log(final.data);

// Read the status once, for example after a timeout
const status = await client.steps.getStatus(execution.id);
console.log(status.status);
```

Provide exactly one source: `file`, `url`, or `base64`. Optional: `contentType`, `filename`, `documentMetadata`.

## REST API

```bash
# Run: the step ID goes in the path
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -F "image=@invoice.pdf" \
  https://app.docutray.com/api/steps-async/extract-fields

# The same with a URL
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"image_url": "https://example.com/doc.pdf"}' \
  https://app.docutray.com/api/steps-async/extract-fields

# Status
curl -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  https://app.docutray.com/api/steps-async/status/exec_abc123
```

With a file upload, send `document_metadata` as a JSON string with flat values (strings, numbers, booleans or null).

## Errors and retries

| Error | Cause | Fix |
|---|---|---|
| `404` on the run | The step does not exist or belongs to another organization | Check the step ID in the dashboard |
| `402` | The pages do not fit in the monthly quota. Nothing was processed | Smaller file or more quota |
| `422` | Password-protected or unreadable PDF | Export the document again; the same file fails again |
| Status `ERROR` | The processing failed | Read `error.message` before you run it again |
| Timeout while waiting | The step is still running | `docutray steps status <execution-id>`. Up to CLI 0.9.0, `steps run` only shows the ID with `--no-wait` |

**Do not wrap a run in a loop that retries any error.** After a timeout or a `5xx` the step may be running, and another run can be billed again. See [Timeouts, retries and billing](convert.md#timeouts-retries-and-billing).

## Webhooks

`STEP_STARTED`, `STEP_COMPLETED` and `STEP_FAILED` are configured per organization in the dashboard, not per run. The CLI accepts `--webhook-url`, but it has no effect.
