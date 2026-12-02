# Split — detailed reference

Split a file that holds several documents (a scanned bundle of invoices and receipts, an expense report with its receipts, a photo of three receipts on a table) into **segments**: one per document, with its page range, its document type among the candidates you pass (or the implicit `otro`) and, in beta, the **regions** where it sits on each page.

Split **does not extract data**. The full flow is: split → crop each segment that is not `otro` → convert the crop with the segment's document type.

Written against the API contract (`POST /api/split-async`, `GET /api/split-async/status/{id}`), the MCP tools `split_document` / `get_split_status`, and the split support of `@docutray/cli`, the Node SDK (`client.split`, `docutray/split`) and the Python SDK (`client.split`, `docutray.split`). Run `docutray split --help` to confirm flag spellings on your installed CLI.

## Inputs and limits

| Input | Rule |
|---|---|
| File | PDF up to **100 pages**, or a single-page image (JPEG, PNG, GIF, BMP, WebP, single-page TIFF). A multi-page TIFF or a longer PDF → `422`: split the file or convert it to PDF first. Password-protected (user password) or unreadable PDFs → `422`; a PDF with only an owner password is accepted. |
| Candidates | **1 to 20** distinct document type codes your organization can use. **Never include `otro`** (→ `400`): it is always a candidate and marks cover sheets, separators, blank pages and documents of unlisted types. Codes you cannot use → `403` naming them. |
| Metadata | Optional JSON object, up to 64 KB serialized, returned as-is in the status and the `SPLIT_*` webhooks. The key `_split` is reserved (→ `400`). |
| Billing | A successful split counts the **file's pages** against the monthly quota (like an identification); a failed one is free. The quota is checked up front with the real page count (→ `402`). Converting the segments afterwards is billed separately, by the pages of each crop. |

Pick candidates like for identify: only the types you expect. Fewer candidates mean fewer chances to confuse two similar types.

## CLI

```bash
docutray split SOURCE --types <code1>,<code2>[,…] [flags]
docutray split status SPLIT-ID
```

| Flag | Description |
|---|---|
| `-t`, `--types` | Required. Candidate codes, comma separated, 1 to 20, without `otro`. |
| `--extract` | After the split, crop every segment that is not `otro` **on this machine** and convert it with its document type. Each segment of the output gains `crop` (`filename`, `method`, `contentType`) and `conversion` (`conversion_id`, `status`, `data`, `validation`, `error`). A segment that fails gets an `error` (crop, or start of the conversion: e.g. `402` quota) or, after a conversion timeout, a `conversion` with its `conversion_id`, last `status` and an `error` pointing to `docutray convert status <id>`; the other segments go on. The output always keeps `split_id` and every segment (`extract_error` if a URL source cannot be downloaded), and the exit code is 1 if any segment failed. |
| `--output-dir <dir>` | Save the crop of every segment that is not `otro` as `segment-<index>-<code>.pdf` or `.png`. Combine with `--extract` or use alone (no conversions, no extra cost). |
| `--metadata <json>` | JSON object attached to the split. |
| `--timeout <s>` | Polling timeout in seconds (default **900**: a 100-page split runs its calls one after another), for the split and for each conversion of `--extract`. On timeout the split keeps running: `docutray split status <id>`. |
| `--no-wait` | Return `{split_id, status, status_url}` right away. Not combinable with `--extract` / `--output-dir`. |
| `--json` | Force JSON (default when piped). In a TTY: a table `INDEX TYPE PAGES CONFIDENCE REGIONS SHARED RESULT`. |

Status updates go to **stderr** (`{"splitId":"…","status":"PROCESSING"}` when piped); stdout carries only the result. A `FAILED` split exits 1 with `Split <id> failed: <error>`.

```bash
# Segments only
docutray split bundle.pdf -t factura,boleta --json | jq '.segments[] | {index, code: .document_type.code, pages}'

# Data of every document in the bundle
docutray split bundle.pdf -t factura,boleta --extract --json \
  | jq '.segments[] | select(.conversion) | {index, code: .document_type.code, data: .conversion.data}'

# Crops to disk, then convert them yourself
docutray split photo.jpg -t boleta --output-dir crops
for f in crops/segment-*-boleta.*; do docutray convert "$f" -t boleta; done
```

A URL source is sent as `image_url`; with `--extract` / `--output-dir` the CLI also downloads it once to crop it.

## MCP

| Tool | Use |
|---|---|
| `split_document` | `document_type_code_options` (1–20, no `otro`), the file (`file_url`, or `file_base64` + `mime_type`), optional `document_metadata`. Returns `{split_id, status: "ENQUEUED"}`. Consumes page quota. |
| `get_split_status` | `split_id`. Poll every few seconds until `SUCCESS` (with `segments`) or `FAILED` (with `error`). |

The MCP tools do not crop. To extract a segment through MCP, crop the file outside MCP (the CLI's `--output-dir`, or `cropSegment` / `crop_segment` in an SDK) and send each crop to `convert_document` as `file_base64` + `mime_type`, with the segment's `document_type.code`. Without a way to crop, report the segments (pages, types, regions) and let the user decide.

## Result

```json
{
  "split_id": "cm5vm9hx30001m5cgh0p9v8qa",
  "status": "SUCCESS",
  "page_count": 6,
  "document_type_code_options": ["factura", "boleta"],
  "document_metadata": { "batch": "2026-12-01" },
  "request_timestamp": "2026-12-01T12:00:00.000Z",
  "response_timestamp": "2026-12-01T12:00:21.000Z",
  "segments": [
    {
      "index": 1,
      "document_type": { "code": "factura", "name": "Factura", "confidence_level": "medium", "evidence": "Invoice header with folio 1234" },
      "pages": { "start": 2, "end": 4 },
      "regions": [
        { "page": 2, "box": { "x0": 0, "y0": 0, "x1": 1, "y1": 1 } },
        { "page": 4, "box": { "x0": 0, "y0": 0, "x1": 1, "y1": 0.43 } }
      ],
      "flags": { "multiple_documents_on_page": true }
    }
  ]
}
```

Read it like this:

- **Statuses:** `ENQUEUED` → `PROCESSING` → `SUCCESS` | **`FAILED`** (not `ERROR`, unlike conversions).
- **`pages`** are 1-based and inclusive, in order, covering every page with no gaps. **Two consecutive segments can share their border page** (one document ends halfway down, the next starts). A photo of three receipts gives three segments with `pages: {start: 1, end: 1}`.
- **`confidence_level`** is `high` / `medium` / `low` (the lowest among the segment's parts), not a number. Send `low` segments to review.
- **`regions` (beta)**: one `{page, box}` per part, coordinates 0–1 on the page **as displayed** (PDF rotation/crop box applied, image EXIF orientation applied), origin top-left, **no margin**. A whole page is `{0,0,1,1}`. `null` = no location known (if two segments sharing a page cannot be located, they are merged into one with `regions: null` and the flag set). A page of `pages` without a region is never shared: send it whole.
- **`flags.multiple_documents_on_page`**: a page of the segment has more than one part (other documents, or e.g. the front and back of an ID card on one page). Review those crops.
- **`otro` segments** have nothing to extract: skip them.

## Cropping rules (what the SDK helpers and `--extract` do)

1. `regions` null, or every region a whole page → a PDF with the segment's pages copied without rendering; an image as-is.
2. Otherwise each region gets a margin of **2 % of the page width and height per side**, clamped to [0, 1], and is cropped from the page as displayed (PDF pages rendered at 200 dpi). One region → PNG; several pieces → PDF with one page per piece; a page without a region goes whole.
3. Name the file `segment-<index>-<code>.<ext>` and keep `{split_id, segment_index}` in the conversion's metadata to trace it back.

## SDKs

**Node** (`npm install docutray`; cropping also needs `npm install pdf-lib pdfjs-dist@^5.4`):

```typescript
import DocuTray from 'docutray';
import { cropSegment } from 'docutray/split';

const file = readFileSync('bundle.pdf');
const result = await (await client.split.create({ file, filename: 'bundle.pdf', documentTypeCodeOptions: ['factura', 'boleta'] })).wait();
if (result.status === 'FAILED') throw new Error(result.error);
for (const segment of result.segments ?? []) {
  if (segment.document_type.code === 'otro') continue;
  const crop = await cropSegment(file, segment, { filename: 'bundle.pdf' });
  await client.convert.runAsync({ file: crop.content, filename: crop.filename, documentTypeCode: segment.document_type.code });
}
```

`client.split.getStatus(id)` / `client.split.wait(id)` for a split started elsewhere. `wait()` resolves on `FAILED` too (check `status`; `error` can be `null`) and waits up to 15 minutes by default (`SPLIT_POLL_TIMEOUT`). Without the optional packages `docutray/split` still imports and `cropSegment` rejects with `npm install pdf-lib pdfjs-dist@^5.4`. In Node a TIFF with partial regions comes back whole with `crop.warning`.

**Python** (`pip install "docutray[split]"` for cropping):

```python
from docutray.split import crop_segment

result = client.split.create(file=Path("bundle.pdf"), document_type_code_options=["factura", "boleta"]).wait()
if result.is_failed():
    raise RuntimeError(result.error)
for segment in result.segments or []:
    if segment.document_type.code == "otro":
        continue
    crop = crop_segment(Path("bundle.pdf"), segment)
    client.convert.run_async(file=crop.as_file(), content_type=crop.content_type,
                             document_type_code=segment.document_type.code)
```

`wait()` waits up to 900 s by default (`timeout=`). `AsyncClient`: `await client.split.create(...)`, `await split.wait_async()`. Without the extra, `crop_segment` raises `ImportError` naming `pip install "docutray[split]"`.

**REST**: `POST /api/split-async` (multipart `image` + `document_type_code_options` as a JSON string, or JSON with `image_url` / `image_base64`), then poll `GET /api/split-async/status/{split_id}` every 2–3 s. Webhooks `SPLIT_STARTED`, `SPLIT_COMPLETED` (with `segments`), `SPLIT_FAILED` (with `error`) are configured per organization.

## Errors

| Status | Cause | Fix |
|---|---|---|
| `400` | No candidates, more than 20, `otro` included, `_split` in metadata, metadata > 64 KB | Fix the candidate list / metadata (the SDKs and CLI reject the first three before sending) |
| `402` | The file's pages do not fit in the remaining quota | Smaller file or more quota |
| `403` | Candidate codes not accessible (named in the message), or a split of another user/org | Drop those codes; read only your own splits |
| `404` | Unknown split id, or the file URL answered 404 | Check the id / URL |
| `415` | Unsupported type | PDF or a supported image |
| `422` | > 100 pages, multi-page TIFF, user-password or unreadable PDF | Split the PDF, convert the TIFF to PDF, remove the password |

## Limitations

- `regions` is **beta** (measured on synthetic photos and scans). Check segments with `flags.multiple_documents_on_page` before trusting their crops.
- Interleaved layouts (two documents side by side across pages, fronts on page 1 and backs on page 2) are not rebuilt: review those segments.
- Boxes are axis-aligned rectangles: a rotated or overlapping document can include part of a neighbor.
- A blank back page after a document's last page becomes its own `otro` segment.
