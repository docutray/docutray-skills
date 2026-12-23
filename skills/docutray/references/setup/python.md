# Python SDK Setup — Detailed Reference

Checked with CLI 0.10.0, Node SDK 0.6.0 and Python SDK 0.7.0: this repository's tests run the examples against a simulated API.

## Installation

```bash
pip install docutray
```

Or with a package manager:

```bash
# Poetry
poetry add docutray

# PDM
pdm add docutray
```

**Requirements:** Python 3.10+

## Client Initialization

### Synchronous Client

```python
from docutray import Client

# Using env var DOCUTRAY_API_KEY (recommended)
client = Client()

# Explicit API key
client = Client(api_key="<your-api-key>")

# Custom base URL (staging)
client = Client(base_url="https://staging.docutray.com")

# Combined options
client = Client(
    api_key="<your-api-key>",
    base_url="https://staging.docutray.com",
)
```

### Async Client

```python
import asyncio
from pathlib import Path

from docutray import AsyncClient

async def main():
    client = AsyncClient()

    # All methods are async
    page = await client.document_types.list()
    result = await client.convert.run(
        file=Path("invoice.pdf"),
        document_type_code="invoice",
    )
    print(result.data)

asyncio.run(main())
```

## Authentication Priority

The SDK resolves the API key in this order:

1. `api_key` parameter passed to `Client()`
2. `DOCUTRAY_API_KEY` environment variable

If neither is set, `Client()` raises an error.

## Verification

```python
from docutray import Client

client = Client()

# List document types to verify auth
try:
    page = client.document_types.list()
    print(f"Authenticated. {len(page.data)} document types on this page.")
except Exception as e:
    print(f"Authentication failed: {e}")
```

> **Resources are namespaced.** Calls go through `client.convert.run()`, `client.identify.run()`, `client.document_types.list()`, `client.steps.run_async()` — not `client.convert(...)` or `client.types(...)`. `list()` returns a `Page` (iterable, with `.data`, `.iter_pages()`, `.auto_paging_iter()`), not a bare list.

## Error Handling

```python
from pathlib import Path

from docutray import (
    Client,
    AuthenticationError,
    APITimeoutError,
    PermissionDeniedError,
    RateLimitError,
    APIError,
)

client = Client()

try:
    result = client.convert.run(file=Path("doc.pdf"), document_type_code="invoice")
except AuthenticationError:
    # 401 — invalid or missing API key
    print("Check your DOCUTRAY_API_KEY")
except PermissionDeniedError:
    # 403 — the document type does not exist or your organization cannot use it
    print("Check the document type code")
except APITimeoutError:
    # Do not send the document again: the server may still be processing it
    print("Timed out. Use run_async() for long documents")
except RateLimitError as e:
    # 429 — too many requests
    print(f"Rate limited. Retry after {e.retry_after}s")
except APIError as e:
    # Other API errors: 402 (monthly quota used up, `QuotaExceededError` from 0.7.0), 422, 500…
    print(f"API error {e.status_code}: {e.message}")
```

## Common Patterns

### Convert a Document

```python
from pathlib import Path

result = client.convert.run(
    file=Path("invoice.pdf"),
    document_type_code="invoice",
)
print(result.data)
```

Provide exactly one source: `file`, `url`, or `file_base64`. Optional: `content_type`, `document_metadata`.

### Convert Asynchronously

The best option for documents of many pages. `run_async()` returns at once with an ID and a `wait()` method (`await status.wait_async()` with `AsyncClient`), which polls for up to 300 seconds by default. A timeout does not cancel the conversion or avoid its cost: resume with the ID, do not send the document again. See [Timeouts, retries and billing](../platform/convert.md#timeouts-retries-and-billing).

```python
status = client.convert.run_async(
    url="https://example.com/invoice.pdf",
    document_type_code="invoice",
)
result = status.wait(on_status=lambda s: print(s.status), timeout=900)  # seconds
if result.status == "ERROR":
    raise RuntimeError(result.error)
print(result.data)

# Read the status once, for example after a timeout
current = client.convert.get_status(status.conversion_id)
```

### List Available Document Types

```python
page = client.document_types.list()
for t in page.data:
    print(f"{t.codeType}: {t.name}")

# Search, or walk every item across pages
page = client.document_types.list(search="invoice")
for t in client.document_types.list().auto_paging_iter():
    print(t.codeType)
```

### Get a Specific Document Type

```python
# get() takes the internal id; get_by_code() takes the code and resolves it for you
doc_type = client.document_types.get_by_code("factura")
print(doc_type.jsonSchema)
```

`document_types` also exposes `create(...)`, `update(...)`, and `validate(type_id, data, *, dsl_rules=..., reference_date=...)` (`reference_date` needs 0.5.0+, see [Validation rules](../advanced/validation-rules.md)). There is **no** `export()` method — use the CLI's `docutray types export` for that.

### Read or Write the Export Spec

`conversionSpec` is the JSON → CSV/Excel column mapping used by tray export. `create()` and `update()` take it as `conversion_spec`. In an update, omit it to leave it unchanged or pass `None` to clear it:

```python
doc_type = client.document_types.get_by_code("acme_invoice")
print(doc_type.conversionSpec)

client.document_types.update(
    doc_type.id,
    conversion_spec={"columns": [{"header": "Total", "jsonPath": "$.total"}]},
)
```

See `../advanced/conversion-spec.md`.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DOCUTRAY_API_KEY` | API key |

Only the CLI reads `DOCUTRAY_BASE_URL`. In the SDK, pass `Client(base_url="…")` (default: `https://app.docutray.com`).

## Supported File Formats

JPEG, PNG, GIF, BMP, WebP, TIFF, PDF — max 100MB per file.
