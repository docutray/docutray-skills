# Node SDK Setup — Detailed Reference

Checked with CLI 0.10.0, Node SDK 0.6.0 and Python SDK 0.7.0: this repository's tests run the examples against a simulated API.

## Installation

```bash
npm install docutray
```

Or with other package managers:

```bash
# Yarn
yarn add docutray

# pnpm
pnpm add docutray
```

**Requirements:** Node.js 20+

## Client Initialization

```typescript
import { DocuTray } from "docutray";

// Using env var DOCUTRAY_API_KEY (recommended)
const client = new DocuTray();

// Explicit API key
const withKey = new DocuTray({ apiKey: "<your-api-key>" });

// Another base URL. The option is baseURL, not baseUrl
const staging = new DocuTray({
  apiKey: "<your-api-key>",
  baseURL: "https://staging.docutray.com",
});
```

## Authentication Priority

The SDK resolves the API key in this order:

1. `apiKey` option passed to `new DocuTray()`
2. `DOCUTRAY_API_KEY` environment variable

If neither is set, `new DocuTray()` throws an error.

## Verification

```typescript
import { DocuTray } from "docutray";

const client = new DocuTray();

try {
  const page = await client.documentTypes.list();
  console.log(`Authenticated. ${page.data.length} document types on this page.`);
} catch (error) {
  console.error("Authentication failed:", error);
}
```

> **Resources are namespaced.** Calls go through `client.convert.run()`, `client.identify.run()`, `client.documentTypes.list()`, `client.steps.runAsync()` — not `client.convert(...)` or `client.types(...)`. `list()` returns a `Page` with a `.data` array (plus `hasNextPage()`, `iterPages()`, `autoPagingIter()`), not a bare array.

## TypeScript Types

The SDK provides full TypeScript type definitions:

```typescript
import { readFileSync } from "node:fs";
import {
  DocuTray,
  Page,
  ConversionResult,
  DocumentType,
  // Export-mapping types (docutray@0.1.5+)
  ConversionSpec,
  ConversionSpecColumn,
  ConversionSpecSheet,
  LegacyConversionSpec,
  MultiSheetConversionSpec,
  isMultiSheetConversionSpec,
} from "docutray";

const client = new DocuTray();

// Fully typed responses
const page: Page<DocumentType> = await client.documentTypes.list();
const result: ConversionResult = await client.convert.run({
  file: readFileSync("invoice.pdf"),
  documentTypeCode: "invoice",
});
console.log(result.data);   // extracted fields
```

## Error Handling

```typescript
import { readFileSync } from "node:fs";
import {
  DocuTray,
  AuthenticationError,
  APITimeoutError,
  PermissionDeniedError,
  RateLimitError,
  APIError,
} from "docutray";

const client = new DocuTray();

try {
  const result = await client.convert.run({
    file: readFileSync("doc.pdf"),
    documentTypeCode: "invoice",
  });
} catch (error) {
  if (error instanceof AuthenticationError) {
    // 401 — invalid or missing API key
    console.error("Check your DOCUTRAY_API_KEY");
  } else if (error instanceof PermissionDeniedError) {
    // 403 — the document type does not exist or your organization cannot use it
    console.error("Check the document type code");
  } else if (error instanceof APITimeoutError) {
    // Do not send the document again: the server may still be processing it
    console.error("Timed out. Use runAsync() for long documents");
  } else if (error instanceof RateLimitError) {
    // 429 — too many requests
    console.error(`Rate limited. Retry after ${error.retryAfter}s`);
  } else if (error instanceof APIError) {
    // Other API errors: 402 (monthly quota used up, `QuotaExceededError` from 0.6.0), 422, 500…
    console.error(`API error ${error.statusCode}: ${error.message}`);
  }
}
```

## Common Patterns

### Convert a Document

```typescript
import { readFileSync } from "node:fs";

const result = await client.convert.run({
  file: readFileSync("invoice.pdf"),
  documentTypeCode: "invoice",
});
console.log(result.data);
```

Provide exactly one source: `file`, `url`, or `base64`. Optional: `contentType`, `filename`, `documentMetadata`. The SDK detects the type of a `Buffer` from its first bytes. Up to 0.5.0 it takes it from the name: pass `filename` if the file is not a PDF.

### Convert Asynchronously

The best option for documents of many pages. `runAsync()` returns at once with an ID and a `wait()` method, which polls for up to 5 minutes by default. A timeout does not cancel the conversion or avoid its cost: resume with the ID, do not send the document again. See [Timeouts, retries and billing](../platform/convert.md#timeouts-retries-and-billing).

```typescript
const status = await client.convert.runAsync({
  url: "https://example.com/invoice.pdf",
  documentTypeCode: "invoice",
});
const result = await status.wait({ onStatus: (s) => console.log(s.status), timeout: 900_000 }); // ms
if (result.status === "ERROR") throw new Error(result.error ?? "conversion failed");
console.log(result.data);

// Read the status once, for example after a timeout
const current = await client.convert.getStatus(status.conversion_id);
```

### List Available Document Types

```typescript
const page = await client.documentTypes.list();          // { data, hasNextPage(), … }
for (const t of page.data) {
  console.log(`${t.codeType}: ${t.name}`);
}

// Search, or walk every page
const filtered = await client.documentTypes.list({ search: "invoice" });
for await (const t of (await client.documentTypes.list()).autoPagingIter()) {
  console.log(t.codeType);
}
```

### Get a Specific Document Type

```typescript
// get() takes the internal `id`, not the `codeType` — look it up via list()
const docType = await client.documentTypes.get(docTypeId);
console.log(docType.jsonSchema);
```

`documentTypes` also exposes `create(params)`, `update(id, params)`, and `validate(id, data, params?, options?)` (`params`: `{ dslRules?, referenceDate? }`; `referenceDate` needs 0.4.0+, see [Validation rules](../advanced/validation-rules.md)). There is **no** `export()` method — use the CLI's `docutray types export` for that.

### Read a Document Type's Export Spec

`docutray@0.1.5+` exposes `conversionSpec` — the JSON → CSV/Excel column mapping used by tray export — on `DocumentType`, `DocumentTypeCreateParams`, and `DocumentTypeUpdateParams`. It is a union of two shapes, so narrow it with the exported `isMultiSheetConversionSpec()` guard (which accepts `null` / `undefined` and returns `false`, since list responses omit the field):

```typescript
import { isMultiSheetConversionSpec } from "docutray";

// documentTypes.get() takes the internal `id`, not the `codeType`
const docType = await client.documentTypes.get(docTypeId);

if (isMultiSheetConversionSpec(docType.conversionSpec)) {
  console.log(docType.conversionSpec.sheets.map((sheet) => sheet.name));
} else if (docType.conversionSpec) {
  console.log(`${docType.conversionSpec.columns.length} columns`);
}
```

On create/update params: omit `conversionSpec` to leave it unchanged, or pass `null` to clear it. See `../advanced/conversion-spec.md`.

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DOCUTRAY_API_KEY` | API key |

Only the CLI reads `DOCUTRAY_BASE_URL`. In the SDK, pass `new DocuTray({ baseURL: "…" })` (default: `https://app.docutray.com`).

## Supported File Formats

JPEG, PNG, GIF, BMP, WebP, TIFF, PDF — max 100MB per file.
