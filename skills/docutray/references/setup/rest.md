# REST API setup — detailed reference

DocuTray's REST API is what the CLI and SDKs talk to under the hood.

The `curl` examples run in this repository's tests against a simulated API that rejects unknown fields. The authoritative contract is the [API reference](https://docs.docutray.com/docs/api).

**Envelopes are not uniform.** Document-type endpoints wrap the object in `data`. `convert` returns the extracted data in `data`, next to `validation`. `identify` and every status endpoint return their fields at the top level. Don't generalize one endpoint's envelope to another.

## Base URL

| Environment | URL |
|-------------|-----|
| Production | `https://app.docutray.com` |
| Staging | `https://staging.docutray.com` |

## Authentication

Include the API key as a Bearer token in every request:

```
Authorization: Bearer <your-api-key>
```

## Verification

```bash
curl -s -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  https://app.docutray.com/api/document-types
```

A `200` response with JSON data confirms authentication.

## Endpoints

### List Document Types

```
GET /api/document-types?limit=20&page=1
```

**Response:**

```json
{
  "data": [
    {
      "id": "cmditbp6h000zrq01jl0whzcr",
      "codeType": "balance_ocho_columnas",
      "name": "Balance 8 Columnas",
      "description": "Balance de 8 columnas, con identificación de empresa, periodo y cuentas con sus valores",
      "isPublic": true,
      "isDraft": false,
      "status": "PUBLISHED",
      "createdAt": "2025-07-25T12:43:46.360Z",
      "updatedAt": "2025-07-31T18:05:07.931Z"
    }
  ],
  "pagination": {
    "total": 27,
    "page": 1,
    "limit": 20
  }
}
```

The identifier field is `codeType` (not `code`). Use it as `--types <codeType>` on `identify` and `-t <codeType>` on `convert`.

### Get document type

```
GET /api/document-types/{id}
```

> **This endpoint takes the internal `id`, not the `codeType`.** Passing a code returns `404`. The CLI accepts a code because it resolves code→id for you; over REST, get the `id` from the list endpoint first.

**Response** — the full type definition, wrapped in a `data` envelope:

```json
{
  "data": {
    "id": "cmc3lrbzk0007wu01dzjw2zzz",
    "codeType": "factura",
    "name": "Factura Electrónica",
    "description": "Factura Electrónica del SII (Chile)…",
    "isPublic": true,
    "isDraft": false,
    "status": "PUBLISHED",
    "jsonSchema": { "type": "object", "properties": { "…": {} } },
    "promptHints": "…",
    "identifyPromptHints": "",
    "conversionMode": "json",
    "keepPropertyOrdering": false,
    "conversionSpec": { "sheets": [ { "name": "…", "columns": [] } ] },
    "createdAt": "2025-06-19T16:35:43.856Z",
    "updatedAt": "2025-08-19T13:50:37.744Z"
  }
}
```

**Envelope differs from the CLI.** REST wraps the type in `data`; `docutray types get` / `types export` unwrap it and print the same object **flat**. So it's `jq .data.jsonSchema` over REST but `jq .jsonSchema` via the CLI.

`conversionSpec` (the JSON → CSV/Excel export mapping) is carried on `GET`, `POST`, and `PUT` of `/api/document-types` — sent in the request body on create and update, returned inside `data` on the single-type endpoint, and **absent from the list endpoint**. It requires an API deployment that supports the field; an older deployment accepts and silently discards it. See `../advanced/conversion-spec.md`.

### Convert Document

```
POST /api/convert
Content-Type: multipart/form-data
```

**Parameters:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `image` | binary | Yes | Document file (JPEG, PNG, GIF, BMP, WebP, TIFF, PDF) |
| `document_type_code` | string | Yes | Code of the document type to extract with |
| `document_metadata` | string | No | JSON object with flat values |

> **The file part is named `image`, not `file`**, also for PDFs.

To send a URL, use `Content-Type: application/json` with `image_url` and `document_type_code`. For base64, use `image_base64` and `image_content_type`.

**Example:**

```bash
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -F "image=@invoice.pdf" \
  -F "document_type_code=invoice" \
  https://app.docutray.com/api/convert
```

**Response** — top-level `data` whose keys come from the document type's schema. Example values are illustrative; key names depend on the active schema (DocuTray's default org schemas often use Spanish keys like `moneda`, `detalle`, `fecha_emision`):

```json
{
  "data": {
    "invoice_id": "INV-2024-001",
    "moneda": "USD",
    "fecha_emision": "2024-03-15",
    "monto_total": 1500.00,
    "detalle": [
      { "nombre": "Servicio", "cantidad": "1", "precio_total": 1500.00 }
    ]
  },
  "validation": { "valid": true, "errors": [], "warnings": [] }
}
```

This request can take minutes. Give your HTTP client a read timeout of 10 minutes, or use the asynchronous route below.

### Convert asynchronously

```
POST /api/convert-async
GET /api/convert-async/status/{conversion_id}
```

The first request takes the same fields and returns `conversion_id` and `status` at the top level. It is the best option for documents of many pages, and the only one for types in `multi_prompt` mode that the synchronous route rejects with `400`.

```bash
ID=$(curl -s --fail-with-body \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -F "image=@invoice.pdf" \
  -F "document_type_code=invoice" \
  https://app.docutray.com/api/convert-async | jq -re '.conversion_id') || exit 1
echo "Conversion: $ID" >&2 # to resume if the loop stops

while true; do
  RESULT=$(curl -s --fail-with-body -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
    "https://app.docutray.com/api/convert-async/status/$ID") || exit 1
  case "$(jq -r '.status' <<< "$RESULT")" in
    SUCCESS) jq '.data' <<< "$RESULT"; break ;;
    ERROR) jq -r '.error' <<< "$RESULT" >&2; exit 1 ;;
    *) sleep 3 ;; # ENQUEUED or PROCESSING
  esac
done
```

`identify-async`, `steps-async` and `split-async` work the same way: see `../platform/`.

### Identify document

```
POST /api/identify
Content-Type: multipart/form-data
```

**Parameters:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `image` | binary | Yes | Document file to identify (JPEG, PNG, GIF, BMP, WebP, TIFF, PDF) |
| `document_type_code_options` | string | Yes | JSON-encoded array of candidate `codeType` values, e.g. `["factura","oc"]` |

> **The file part is named `image`, not `file`** — even for PDFs. A part named `file` is rejected with `{"message":"Validation error","errors":["Image file is required"]}`.
>
> **The candidate list is required.** Only the CLI fills it in, with the types of your organization, when you omit `--types`.

**Example:**

```bash
curl -X POST \
  -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  -F "image=@document.pdf" \
  -F 'document_type_code_options=["factura","boleta_honorarios","oc"]' \
  https://app.docutray.com/api/identify
```

**Response** — **No `data` envelope**, and `document_type` is an *object*, not a string:

```json
{
  "document_type": {
    "code": "factura",
    "name": "Factura Electrónica",
    "confidence": 1
  },
  "alternatives": [
    { "code": "oc", "name": "Orden de Compra", "confidence": 0.05 },
    { "code": "boleta_honorarios", "name": "Boleta de Honorarios", "confidence": 0.01 },
    { "code": "otro", "name": "Otro/No identificado", "confidence": 0.01 }
  ]
}
```

This is byte-for-byte the shape `docutray identify --json` prints — unlike the document-type endpoints, `identify` has no envelope for the CLI to unwrap. See `../platform/identify.md`.

There is no endpoint to check the status of a key: list the document types with `limit=1`.

## Errors

Branch on the HTTP status. The body has the reason in `message` or in `error`, both text; validation errors also have an `errors` list:

```json
{ "message": "Validation error", "errors": ["Image file is required"] }
```

```json
{ "error": "Monthly page quota exceeded", "quota": 1000, "used": 1000, "resetDate": "2026-02-01T00:00:00.000Z" }
```

| HTTP Status | Description | Send again? |
|---|---|---|
| 400 | Invalid field, nested metadata with a file, or a type that needs the asynchronous route | No |
| 401 | Missing or invalid API key | No |
| 402 | The monthly page quota does not cover the document. Nothing was processed | No, until `resetDate` |
| 403 | The document type does not exist or your organization cannot use it | No |
| 404 | Unknown ID, or the URL of the document answered 404 | No |
| 408 | The URL of the document took too long to download | Check the URL first |
| 409 | On create: a document type with that code already exists | No |
| 413 | File over 100 MB | No |
| 415 | Unsupported format | No |
| 422 | Password-protected or unreadable PDF, or a result too long for the model (nothing is saved) | No: the same file fails again |
| 429 | Too many requests | Yes, after the seconds in `Retry-After` |
| 503 | Not available for now | Yes, after a pause |
| 500, 502, 504, timeout or lost connection | The server may have processed the document, or be doing it | **Not automatically**: it can be billed again |

GET requests can always be repeated. See [Timeouts, retries and billing](../platform/convert.md#timeouts-retries-and-billing).

## Supported File Formats

JPEG, PNG, GIF, BMP, WebP, TIFF, PDF — max 100MB per file.

## Examples in Other Languages

### Go

```go
req, _ := http.NewRequest("GET", "https://app.docutray.com/api/document-types", nil)
req.Header.Set("Authorization", "Bearer "+os.Getenv("DOCUTRAY_API_KEY"))
resp, err := http.DefaultClient.Do(req)
```

### Ruby

```ruby
require "net/http"
require "json"

uri = URI("https://app.docutray.com/api/document-types")
req = Net::HTTP::Get.new(uri)
req["Authorization"] = "Bearer #{ENV['DOCUTRAY_API_KEY']}"
res = Net::HTTP.start(uri.hostname, uri.port, use_ssl: true) { |http| http.request(req) }
data = JSON.parse(res.body)
```

### PHP

```php
$ch = curl_init("https://app.docutray.com/api/document-types");
curl_setopt($ch, CURLOPT_HTTPHEADER, [
    "Authorization: Bearer " . getenv("DOCUTRAY_API_KEY"),
]);
curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
$response = json_decode(curl_exec($ch));
```
