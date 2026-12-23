# Troubleshooting — detailed reference

Authentication, connectivity, and environment issues across all integration paths (CLI, Python SDK, Node SDK, REST API).

## Authentication errors

| Symptom | Cause | Fix |
|---|---|---|
| `401 Unauthorized` | Invalid or missing API key | `docutray status` (CLI) shows which key is in use and its source. Log in again or re-export the variable. Do not judge a key by its prefix: some have none. |
| `403` on `convert` or `identify` | A document type code does not exist, or your organization cannot use it | Check the codes with `docutray types list --search <name>`. Keys are created in **app.docutray.com → Settings → Organization → API Keys**, and each one belongs to one organization. |
| `DOCUTRAY_API_KEY not set` (SDKs) | Env var not exported in the current shell | `export DOCUTRAY_API_KEY="<your-api-key>"` and re-run. |
| `Non-interactive mode requires --api-key flag or api-key argument` | Bare `docutray login` invoked without a TTY (agent shell or CI) | Preferred: `docutray login --oauth` (CLI ≥ 0.3.2, drives the browser flow without exposing the key). Fallbacks: `docutray login --api-key <your-api-key>`, the positional form `docutray login <your-api-key>`, or set `DOCUTRAY_API_KEY` in the environment. |
| OAuth callback never returns / hangs | User hasn't authorized in the browser; or `localhost:9876` is unreachable from the user's browser | Wait up to the timeout (default 180s); pass `--timeout <seconds>` to shorten. Verify port 9876 is free with `lsof -nP -iTCP:9876`. If port is blocked, free it or contact the CLI team for a workaround. |
| OAuth logs into the wrong organization | The user has several DocuTray orgs and chose another one on the consent screen; or the CLI is older than 0.5.0, which picked an organization on its own (`Multiple organizations found, using: …` on stderr) | Re-run `docutray login --oauth` and choose the organization on the DocuTray consent screen (CLI ≥ 0.5.0 shows the selector on every login, with the active organization preselected). Upgrade with `npm i -g @docutray/cli@latest` if `docutray --version` is below 0.5.0. Fallback for headless setups: create an API key in that organization's dashboard and use `docutray login --api-key <key>`. |
| `OAuth error (invalid_scope): The following scopes are invalid: docutray:cli` | CLI ≥ 0.5.0 against a DocuTray deployment that predates the `docutray:cli` scope (e.g. an outdated `--base-url` environment) | Use `docutray login --api-key <key>` (with the same `--base-url`), or a CLI ≤ 0.4.1 for OAuth against that deployment. |
| Browser doesn't open from `--oauth` | No default browser, headless system, or auto-open blocked by the desktop environment | Use `docutray login --oauth --no-browser`, then surface the URL printed on stderr to the user manually. |
| Stale credentials after rotating a key | `~/.config/docutray/config.json` still holds the old key | `docutray logout` then re-authenticate; or set `DOCUTRAY_API_KEY` (env wins). |

## Connection errors

| Symptom | Cause | Fix |
|---|---|---|
| `ECONNREFUSED` / connection timeout | Network issue or wrong base URL | Run `curl -I https://app.docutray.com` to test reachability. |
| SSL/TLS errors | Corporate proxy or firewall TLS interception | Check proxy env vars (`HTTP_PROXY`, `HTTPS_PROXY`); verify the system trust store includes the proxy CA. |
| Wrong environment | Mixing production keys with `--base-url https://staging.docutray.com` (or vice versa) | Keys are environment-scoped. Use the right key for the active base URL. |
| Timeout on `convert` or `identify` | The document takes longer than the request can wait | The server may still be processing it: do not send it again, it can be billed twice. For long documents use `--async --timeout 900`, and resume with the ID. See [Timeouts, retries and billing](../platform/convert.md#timeouts-retries-and-billing). |
| `402` | The monthly page quota is used up | Not a rate limit: retrying does not help until the quota resets. |

## Document type errors

| Symptom | Cause | Fix |
|---|---|---|
| Export spec doesn't stick — `types get <code>` shows `Export spec: (none)` right after a successful `types create`/`types update --conversion-spec` | The API deployment predates `conversionSpec` support on document types: the field is accepted and silently discarded, with no error and no way for the CLI to detect it | Confirm with `docutray types get <code>` after every write. If it stays `(none)`, the deployment needs updating — nothing on the client side will change the result. |
| `Document type "<code>" not found` immediately after `types create` succeeded | Org-owned types are namespaced by the API: `--code invoice` in an org named *Acme* is stored as `acme_invoice`. Public catalog types are not prefixed. | Capture the real code from the create response (`jq -rs '.[0].codeType'`) and use it for `convert -t` / `types get`. |
| `409` from `types create` | The code already exists, with the prefix of your organization | Use another `--code`, or `types update` on the existing type. Search it with `docutray types list --search <name>`. Older deployments answer a generic `500`. |
| `400` from `types create` that mentions the code | The code has hyphens or capital letters | Use only lowercase letters, digits and underscores: `custom_invoice`. |
| `--conversion-spec` and `--no-conversion-spec` rejected together | The two flags are mutually exclusive by design | Pass exactly one: `--conversion-spec <file\|json>` to set or replace, `--no-conversion-spec` to clear. |
| Export spec unchanged after `types update --schema export.json` | Unlike `types create`, `update --schema` deliberately ignores a `conversionSpec` embedded in a `types export` payload — an update only touches the fields you name | Pass the spec explicitly: `docutray types update <code> --conversion-spec export.json`. |
| `--conversion-spec` fails before any API call | The value is neither an existing file path nor valid JSON, or it parses to an array/scalar/object without `columns` or `sheets` | Check the path, and confirm the JSON is an object shaped `{"columns":[…]}` or `{"sheets":[…]}`. The CLI validates only that shape; everything else is validated by the API. |

## Common gotchas

- **Key shown only once.** If the key was lost, create a new one in the dashboard. There is no "view existing key" flow.
- **Config file conflicts.** If both `DOCUTRAY_API_KEY` and the config file have keys, the env var wins. To force the config file, `unset DOCUTRAY_API_KEY` and re-run.
- **Python version.** DocuTray Python SDK requires Python 3.10+. Check with `python --version`.
- **Node version.** DocuTray Node SDK and CLI require Node.js 20+. Check with `node --version`.
- **Unsupported file type.** Only JPEG, PNG, GIF, BMP, WebP, TIFF, and PDF are supported. Other formats yield `415`.
- **File size cap.** 100 MB hard limit. Larger files yield `413`. Split or compress before uploading.
- **Rate limits (`429`).** Honor the `Retry-After` header. Don't tight-loop retries.

## CLI-specific

- **`Error: Nonexistent flag: --output`**. The `--output` and `--format` flags do not exist on the conversion command. Save output with shell redirection: `docutray convert file.pdf -t code > result.json`.
- **`Command types:view not found` / `Command types:delete not found`.** Those subcommands do not exist. Use `types get <code>` for inspection. There is no delete subcommand — manage type lifecycle via `--draft` / `--publish` on `types update`, or remove via the dashboard.
- **`docutray status` shows `source: environment` but the key looks wrong.** The shell-exported `DOCUTRAY_API_KEY` is in effect; either correct the export or `unset` it to fall back to the config file.
- **`docutray login --oauth` exits with port-bind error.** The OAuth callback uses `http://localhost:9876/callback`. Free the port (`lsof -nP -iTCP:9876` to find the process) and retry, or fall back to `--api-key`.
- **`docutray login --oauth` exit code on user cancellation** (closing the browser tab without authorizing) is non-zero with the provider's error message on stderr. Re-run when the user is ready.

## SDK-specific

- **The client fails without a key.** Both SDKs look for the constructor option (`api_key` / `apiKey`) and then `DOCUTRAY_API_KEY`. If both are absent, set one.
- **Requests go to production although you set another URL.** The SDKs do not read `DOCUTRAY_BASE_URL`, only the CLI does. Pass `baseURL` (not `baseUrl`) in Node or `base_url` in Python.
- **Async client used in sync code (Python).** `AsyncClient` requires an `await` and an event loop; use `Client` for sync code.

## REST-specific

- **`{"message":"Validation error","errors":["Image file is required"]}`** on a multipart upload. The file part is named **`image`**, not `file` — for every document type including PDFs. Use `-F "image=@invoice.pdf"`.
- **`415`** with a PDF file. Confirm the multipart upload uses the correct mime type: `Content-Type: multipart/form-data` with the file part typed as `application/pdf` (or let curl set it via `-F "image=@invoice.pdf"`).
- **`400` with the right file.** The type goes in `document_type_code` and a URL in `image_url`; the candidates of `identify` go in `document_type_code_options`.

## Verification commands

```bash
# CLI (docutray status does not call the API)
docutray types list --limit 1

# Python
python3 -c "from docutray import Client; print(Client().document_types.list().data)"

# Node
node -e "import('docutray').then(m => new m.DocuTray().documentTypes.list().then(p => console.log(p.data)))"

# REST
curl -sS -H "Authorization: Bearer $DOCUTRAY_API_KEY" \
  https://app.docutray.com/api/document-types | head -200
```

If any of these fail with the same symptom, the issue is the API key or network — not the integration path.
