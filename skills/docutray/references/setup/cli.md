# CLI setup — detailed reference

Checked with CLI 0.10.0, Node SDK 0.6.0 and Python SDK 0.7.0: this repository's tests run the examples against a simulated API. Run `docutray <command> --help` to see your version's flags.

## Installation

```bash
# Global install
npm install -g @docutray/cli

# Or run without installing
npx @docutray/cli --help
```

**Requirements:** Node.js 20.16+.

## Authentication

### Option 1 (recommended for agents): `docutray login --oauth`

Available in `@docutray/cli >= 0.3.2` (introduced in 0.3.1). Drives an OAuth browser flow without a TTY: the CLI prints the auth URL on stderr, opens the user's browser, blocks on the local callback, and writes the resulting API key to `~/.config/docutray/config.json`. The agent never sees the unmasked key.

```text
$ docutray login --help
USAGE
  $ docutray login [API-KEY] [--api-key <value>] [--base-url
    <value>] [--json] [--no-browser] [--oauth] [--timeout <value>]

FLAGS
  --api-key=<value>   API key for non-interactive login
  --base-url=<value>  Custom base URL for the DocuTray API (default:
                      https://app.docutray.com)
  --json              Output as JSON (default when piped)
  --no-browser        Skip opening the browser; print the URL only (--oauth only)
  --oauth             Login via OAuth in the browser (works without a TTY)
  --timeout=<value>   [default: 180] OAuth callback timeout in seconds
                      (--oauth only)
```

#### Observed behavior (`@docutray/cli/0.5.0`; first verified end-to-end on 0.3.2)

```bash
docutray login --oauth
```

- **stderr** (progress, in order):
  ```
  Open this URL to authorize: https://app.docutray.com/api/auth/oauth2/authorize?client_id=docutray-cli&response_type=code&redirect_uri=http://localhost:9876/callback&...&scope=openid%20docutray:cli&prompt=consent&...
  Opening browser for authentication...
  Waiting for authentication (timeout: 180s)...
  Exchanging authorization code...
  Fetching organizations...
  Creating API key...
  ```
- **stdout** (success JSON, after the user authorizes):
  ```json
  {
    "message": "Login successful",
    "apiKey": "dtXJ****dWhx",
    "organizationId": "JjfaVBa3fDuAvqTpBzFqlFuQcCgBDjyn",
    "organizationName": "docutray.com",
    "configPath": "/Users/<user>/.config/docutray/config.json"
  }
  ```
- **exit 0** on success.

Notes for agents:

- The auth URL prefix `Open this URL to authorize:` is a stable marker — grep stderr for it if the agent needs to surface the URL to the user (e.g. when the browser auto-open fails).
- `apiKey` in the success JSON is **masked** as `<first-4>****<last-4>`. The unmasked key is only on disk in `~/.config/docutray/config.json`.
- The CLI binds the OAuth callback on `http://localhost:9876/callback` — keep that port free and not blocked by the local firewall.
- **The organization is chosen in the browser.** The DocuTray consent screen lists the user's organizations, with the active one preselected, on every login (CLI ≥ 0.5.0). The server binds the token to the chosen organization and the API key is created for it; `organizationName` in the success JSON confirms which one. To switch organizations later, run `docutray login --oauth` again and pick another one. Older CLIs (≤ 0.4.1) skip the selector and pick an organization on their own (`Multiple organizations found, using: …`): upgrade with `npm i -g @docutray/cli@latest`.
- `Organization was not chosen in the browser; using: <org-name>` on stderr means the server did not bind the token to an organization (an older deployment), so the CLI fell back to the first organization it listed. Check `organizationName` in the output.
- `OAuth error (invalid_scope): The following scopes are invalid: docutray:cli` means the deployment predates the organization selector (typically a custom `--base-url`). Use `docutray login --api-key <key>` against it; the error output includes that hint.
- Errors redirected from the browser keep the OAuth code (`OAuth error (access_denied): …` when the user clicks *Deny*), so agents can match on it.

#### Useful flags

```bash
docutray login --oauth --no-browser           # print URL only; don't auto-open
docutray login --oauth --timeout 60           # custom callback timeout (default 180s)
docutray login --oauth --base-url https://staging.docutray.com   # staging
```

### Option 2: `DOCUTRAY_API_KEY` env var

For environments where `--oauth` won't work (CI runners, headless servers, no browser):

```bash
export DOCUTRAY_API_KEY="<your-api-key>"
```

Works in any shell. Always wins over the config file when both are set.

### Option 3: pass an existing key to `docutray login`

When the user already has a key (e.g. from the dashboard) and wants it written to the config file:

```bash
# Non-interactive: flag form
docutray login --api-key <your-api-key>

# Non-interactive: positional form (equivalent)
docutray login <your-api-key>
```

### Bare `docutray login` (interactive only)

```bash
docutray login
```

Requires a TTY. From an agent shell or CI it errors with `Non-interactive mode requires --api-key flag or api-key argument`. The interactive form prompts the user to choose between pasting a key and OAuth; the same OAuth ceremony as `--oauth` runs underneath. Useful when the user runs it themselves in their own terminal (`! docutray login` in Claude Code).

For staging in interactive mode:

```bash
docutray login --base-url https://staging.docutray.com
```

### Priority order

1. `DOCUTRAY_API_KEY` env var.
2. `~/.config/docutray/config.json` (from `docutray login` / `docutray login --oauth` / `docutray login --api-key`).

### Logout

```bash
docutray logout
```

Removes the stored credentials from `~/.config/docutray/config.json`. Has no effect on env-var-based auth (the API key itself is not invalidated either — that has to happen in the dashboard).

## Verification

```bash
docutray status
```

```json
{
  "authenticated": true,
  "apiKey": "dtXJ****dWhx",
  "source": "config",
  "baseUrl": "https://app.docutray.com",
  "configPath": "/Users/<user>/.config/docutray/config.json",
  "organizationId": "JjfaVBa3fDuAvqTpBzFqlFuQcCgBDjyn",
  "organizationName": "docutray.com"
}
```

JSON is the default when stdout is piped, as in an agent shell. The `apiKey` field is **masked**. `source` is `environment` when the key came from `DOCUTRAY_API_KEY`, `config` when it came from the config file, and `none` without a key. `organizationId` / `organizationName` appear only after `docutray login --oauth`; they come from the config file, so they do not describe a key in `DOCUTRAY_API_KEY`.

The command **does not call the API**: a revoked key also shows `authenticated: true`. To check that the API accepts it:

```bash
docutray types list --limit 1 > /dev/null && echo "The key works"
```

A user who logged in from another terminal can be verified the same way.

## Authoritative command reference

| Command | Help URL |
|---|---|
| `docutray convert` | https://docs.docutray.com/docs/cli/commands/convert |
| `docutray identify` | https://docs.docutray.com/docs/cli/commands/identify |
| `docutray types list` | https://docs.docutray.com/docs/cli/commands/types |
| `docutray types get` | https://docs.docutray.com/docs/cli/commands/types |
| `docutray types export` | https://docs.docutray.com/docs/cli/commands/types |
| `docutray types create` | https://docs.docutray.com/docs/cli/commands/types |
| `docutray types update` | https://docs.docutray.com/docs/cli/commands/types |
| `docutray split` | https://docs.docutray.com/docs/cli/commands/split |
| `docutray steps run` | https://docs.docutray.com/docs/cli/commands/steps |
| `docutray steps status` | https://docs.docutray.com/docs/cli/commands/steps |
| `docutray login` / `logout` / `status` | https://docs.docutray.com/docs/cli/commands/login |

Detailed flag tables for each operation live in:
- `references/platform/convert.md`
- `references/platform/identify.md`
- `references/platform/types.md`
- `references/platform/steps.md`
- `references/platform/split.md`
- `references/advanced/custom-types-workflow.md` (for `types create` / `types update`)

## Common flags

| Flag | Description |
|---|---|
| `--json` | Force JSON output. Default whenever stdout is piped. |
| `--help` | Show help for a command. |

`docutray --version` shows the CLI version. `--base-url` exists only on `login`: elsewhere set `DOCUTRAY_BASE_URL`.

## Staging environment

```bash
docutray login --base-url https://staging.docutray.com
docutray status        # shows source and baseUrl
docutray convert doc.pdf -t electronic_invoice
```

Or set via env var (read by the CLI when present):

```bash
export DOCUTRAY_BASE_URL="https://staging.docutray.com"
```

## CI/CD patterns

### GitHub Actions

```yaml
jobs:
  process:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: npm install -g @docutray/cli
      - run: docutray convert invoice.pdf -t electronic_invoice > result.json
        env:
          DOCUTRAY_API_KEY: ${{ secrets.DOCUTRAY_API_KEY }}
```

### GitLab CI

```yaml
process:
  image: node:20
  script:
    - npm install -g @docutray/cli
    - docutray convert invoice.pdf -t electronic_invoice > result.json
  variables:
    DOCUTRAY_API_KEY: $DOCUTRAY_API_KEY
```

### Docker

```dockerfile
FROM node:20-slim
RUN npm install -g @docutray/cli
# Pass DOCUTRAY_API_KEY at runtime:
# docker run -e DOCUTRAY_API_KEY=<your-api-key> myimage \
#   docutray convert /data/doc.pdf -t electronic_invoice
```

## Piping and composition

The CLI outputs JSON by default when piped, making it composable:

```bash
# Pipe to jq
docutray convert invoice.pdf -t electronic_invoice | jq '.data.total'

# Save to file (no --output flag exists; use shell redirection)
docutray convert invoice.pdf -t electronic_invoice > result.json

# Identify then convert
TYPE=$(docutray identify document.pdf | jq -re '.document_type.code') || exit 1
docutray convert document.pdf -t "$TYPE"
```

Batch a directory:

```bash
for f in documents/*.pdf; do
  # The status is checked because CLI 0.9.0 and earlier exit with 0 when the document ends in ERROR
  docutray convert "$f" -t electronic_invoice --async > "${f%.pdf}.json" \
    && jq -e '.status == "SUCCESS"' "${f%.pdf}.json" > /dev/null || echo "Failed: $f" >&2
done
```

Exit codes, timeouts and what is retried: [Timeouts, retries and billing](../platform/convert.md#timeouts-retries-and-billing).

## Supported file formats

JPEG, PNG, GIF, BMP, WebP, TIFF, PDF — max 100MB per file. `convert`, `identify`, and `steps run` also accept a public URL in place of a local path.
