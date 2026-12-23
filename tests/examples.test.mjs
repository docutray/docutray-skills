/**
 * Runs the examples of the skill with the published CLI and SDKs, against a
 * simulated API that rejects unknown fields and codes.
 *
 * Python: set PYTHON to an interpreter with requirements.txt installed.
 */
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {delimiter, dirname, join, resolve} from 'node:path'
import {after, before, describe, it} from 'node:test'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {PDFDocument} from 'pdf-lib'
import ts from 'typescript'

import {startApi} from './api.mjs'

const TESTS = dirname(fileURLToPath(import.meta.url))
const SKILL = resolve(TESTS, '../skills/docutray')
const CLI = join(TESTS, 'node_modules/@docutray/cli')
const VENV = join(TESTS, '.venv/bin/python')
const PYTHON = process.env.PYTHON ?? (existsSync(VENV) ? VENV : 'python3')
const NO_NETWORK = join(TESTS, 'no-network')
const TIMEOUT_SECONDS = 60

/** Examples that cannot run here. Each pattern must match at least one. */
const NOT_RUN = [/^(# [^\n]*\n)*(npm install|yarn add|pip install|poetry add)/]

/** What the fragments of an SDK reference take from the examples above them. */
const TS_CONTEXT = [
  ['readFileSync', 'import { readFileSync } from "node:fs";'],
  ['client', 'import { DocuTray } from "docutray";\nconst client = new DocuTray();'],
  ['docTypeId', 'const docTypeId = (await client.documentTypes.list({ search: "acme_invoice" })).data[0]!.id;'],
  ['typeId', 'const typeId = (await client.documentTypes.list({ search: "acme_invoice" })).data[0]!.id;'],
]
const PYTHON_CONTEXT = [
  ['Path', 'from pathlib import Path'],
  ['client', 'from docutray import Client\nclient = Client()'],
  ['type_id', 'type_id = client.document_types.get_by_code("acme_invoice").id'],
]

const files = ['SKILL.md', ...readdirSync(join(SKILL, 'references'), {recursive: true}).filter((name) => name.endsWith('.md')).map((name) => `references/${name}`)]

const examples = files.flatMap((file) => {
  const text = readFileSync(join(SKILL, file), 'utf8')
  return [...text.matchAll(/^([ >]*)```(\w+)\n(.*?)^\1```$/gms)].map(([, indent, language, body], index, all) => ({
    code: indent ? body.split('\n').map((line) => line.slice(indent.length)).join('\n') : body,
    language,
    name: `${file}:${text.slice(0, text.matchAll(/^[ >]*```\w+\n/gm).toArray()[index].index).split('\n').length}`,
  }))
})
const isRun = ({code}) => !NOT_RUN.some((pattern) => pattern.test(code))
const of = (language) => examples.filter((example) => example.language === language)

function withContext(code, context, defines) {
  const lines = []
  const uses = (name, source) => new RegExp(`\\b${name}\\b`).test(source)
  for (const [name, setup] of context.toReversed()) {
    if (uses(name, code + lines.join('\n')) && !defines(name).test(code)) lines.unshift(setup)
  }
  return [...lines, code].join('\n')
}

const typescript = (code) => withContext(code, TS_CONTEXT, (name) => new RegExp(`(const|let) ${name}\\b|import \\{[^}]*\\b${name}\\b`))
const python = (code) => withContext(code, PYTHON_CONTEXT, (name) => new RegExp(`^\\s*${name} = |import .*\\b${name}\\b`, 'm'))

describe('examples of the skill', {concurrency: 8}, () => {
  let temp
  let bin
  let pdf
  const apis = {}

  before(async () => {
    temp = mkdtempSync(join(tmpdir(), 'docutray-skill-'))
    symlinkSync(join(TESTS, 'node_modules'), join(temp, 'node_modules'))
    bin = join(temp, 'bin')
    mkdirSync(bin)
    const script = (name, body) => writeFileSync(join(bin, name), `#!/usr/bin/env bash\n${body}\n`, {mode: 0o755})
    // login needs a browser: its flags are checked below
    script('docutray', `[ "$1" = login ] && exit 0\nexec "${process.execPath}" "${CLI}/bin/run.js" "$@"`)
    script('python3', `PATH="\${PATH#*:}" exec "${PYTHON}" "$@"`)
    script('npx', 'shift; exec docutray "$@"')
    // Sends the requests to the simulated API, and fails if it answers an error. Any other URL is blocked
    script('curl', `args=("\${@//https:\\/\\/app.docutray.com/$DOCUTRAY_BASE_URL}")
for arg in "\${args[@]}"; do
  case "$arg" in "$DOCUTRAY_BASE_URL"*) ;; http*) echo "$arg" >> "$NETWORK_LOG"; exit 1 ;; esac
done
exec "$(PATH="\${PATH#*:}" command -v curl)" -sS --noproxy '*' --fail-with-body "\${args[@]}"`)
    const document = await PDFDocument.create()
    for (let page = 0; page < 3; page++) document.addPage([100, 100])
    pdf = await document.save()
    apis.SUCCESS = await startApi('SUCCESS')
    apis.ERROR = await startApi('ERROR')
    apis.DRAFT = await startApi('DRAFT')
  })

  after(() => {
    for (const api of Object.values(apis)) api.close()
    rmSync(temp, {force: true, recursive: true})
  })

  /** A folder with the files that the examples read. */
  function workspace() {
    const cwd = mkdtempSync(join(temp, 'run-'))
    for (const folder of ['documents', 'schemas']) mkdirSync(join(cwd, folder))
    for (const name of ['invoice', 'document', 'doc', 'large-doc', 'bundle', 'sample', 'sample-po', 'sample-document', 'documents/a', 'documents/b']) {
      writeFileSync(join(cwd, `${name}.pdf`), pdf)
    }

    writeFileSync(join(cwd, 'photo.jpg'), Buffer.from([0xff, 0xd8, 0xff, 0xe0]))
    const type = {codeType: 'factura', conversionSpec: {columns: [{header: 'Total', jsonPath: '$.total'}]}, dslRules: 'field.total greaterThan 0', jsonSchema: {type: 'object'}}
    writeFileSync(join(cwd, 'schemas/acme_invoice.json'), JSON.stringify(type))
    for (const name of ['schema', 'po_schema']) writeFileSync(join(cwd, `${name}.json`), JSON.stringify(type.jsonSchema))
    writeFileSync(join(cwd, 'spec.json'), JSON.stringify(type.conversionSpec))
    for (const name of ['extracted', 'invalid']) writeFileSync(join(cwd, `${name}.json`), '{"total":100}')
    for (const name of ['rules', 'restored-rules']) writeFileSync(join(cwd, `${name}.dsl`), `${type.dslRules}\n`)
    return cwd
  }

  /** The environment is not inherited, and HOME is temporary: no real API key can be read. */
  function run({code, language}, outcome = 'SUCCESS', seconds = TIMEOUT_SECONDS) {
    const cwd = workspace()
    const source = code.replaceAll('<your-api-key>', 'example_key')
    let command = ['bash', '-eo', 'pipefail', '-c', source]
    if (language === 'python') command = [PYTHON, '-c', python(source)]
    if (language === 'typescript') {
      const options = {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}
      writeFileSync(join(cwd, 'example.mjs'), ts.transpileModule(typescript(source), {compilerOptions: options}).outputText)
      command = [process.execPath, 'example.mjs']
    }

    const env = {
      CODE: 'acme_invoice',
      DOCUTRAY_API_KEY: 'example_key',
      DOCUTRAY_BASE_URL: apis[outcome].url,
      HOME: cwd,
      NETWORK_LOG: join(cwd, 'network.log'),
      NODE_OPTIONS: `--import ${pathToFileURL(join(NO_NETWORK, 'node.mjs')).href}`,
      PYTHONDONTWRITEBYTECODE: '1',
      PYTHONPATH: NO_NETWORK,
      PATH: [bin, dirname(process.execPath), process.env.PATH].join(delimiter),
    }
    return new Promise((done) => {
      // `timeout` also ends the children of the example
      const child = execFile('timeout', ['-s', 'KILL', String(seconds), ...command], {cwd, env}, (error, stdout, stderr) => {
        const blocked = existsSync(env.NETWORK_LOG) ? readFileSync(env.NETWORK_LOG, 'utf8') : ''
        done({blocked, code: error ? (error.signal ?? error.code) : 0, converted: readdirSync(join(cwd, 'documents')).filter((name) => name.endsWith('.json')), stderr, stdout})
      })
      child.stdin.end()
    })
  }

  it('finds the examples, and every exclusion is needed', () => {
    for (const [language, minimum] of [['bash', 50], ['python', 10], ['typescript', 10]]) {
      assert.ok(of(language).length > minimum, `${language}: ${of(language).length}`)
    }

    for (const pattern of NOT_RUN) assert.ok(examples.some(({code}) => pattern.test(code)), String(pattern))
  })

  for (const example of ['bash', 'python', 'typescript'].flatMap((language) => of(language)).filter((candidate) => isRun(candidate))) {
    it(`${example.name} runs`, async () => {
      const {blocked, code, stderr, stdout} = await run(example)
      assert.equal(blocked, '', 'connections outside this machine')
      assert.equal(code, 0, stderr || stdout)
      // What jq, Python and JavaScript print for a field that does not exist
      assert.doesNotMatch(stdout, /^(null|undefined|None)$|\bundefined\b/m)
      assert.doesNotMatch(stderr, /"error"|Error:|Failed/)
    })
  }

  for (const [language, code, host] of [
    ['typescript', 'await fetch("https://api.example.com").catch(() => {})', 'api.example.com'],
    ['typescript', 'import { DocuTray } from "docutray";\nawait new DocuTray({ baseURL: "https://api.example.com" }).documentTypes.list().catch(() => {})', 'api.example.com'],
    ['python', 'from docutray import Client\ntry:\n  Client(base_url="https://api.example.com").document_types.list()\nexcept Exception:\n  pass', 'api.example.com'],
    ['python', 'import socket\ntry:\n  socket.socket(socket.AF_INET, socket.SOCK_DGRAM).sendto(b"x", ("192.0.2.1", 53))\nexcept OSError:\n  pass', '192.0.2.1'],
    ['bash', 'DOCUTRAY_BASE_URL=https://api.example.com docutray types list || true', 'api.example.com'],
    ['bash', 'curl https://api.example.com || true', 'https://api.example.com'],
  ]) {
    it(`detects a connection outside this machine: ${code}`, async () => {
      const {blocked, stderr} = await run({code, language})
      assert.deepEqual([...new Set(blocked.trim().split('\n'))], [host], stderr)
    })
  }

  it('the Bash examples use no network program that the tests do not block', () => {
    const unblocked = of('bash').filter(({code}) => /\/curl\b|\b(wget|nc|ssh)\b/.test(code)).map(({name}) => name)
    assert.deepEqual(unblocked, [])
  })

  it('the TypeScript examples compile', () => {
    const folder = mkdtempSync(join(temp, 'types-'))
    const names = of('typescript').filter((candidate) => isRun(candidate)).map((example, index) => {
      const path = join(folder, `${index}.mts`)
      writeFileSync(path, `// ${example.name}\n${typescript(example.code)}\nexport {};\n`)
      return path
    })
    const program = ts.createProgram(names, {
      lib: ['lib.es2023.d.ts'], module: ts.ModuleKind.NodeNext, noEmit: true, skipLibCheck: true, strict: true, target: ts.ScriptTarget.ES2022,
      typeRoots: [join(TESTS, 'node_modules/@types')], types: ['node'],
    })
    assert.deepEqual(ts.getPreEmitDiagnostics(program).map((problem) => {
      const [title] = problem.file?.text.split('\n') ?? []
      return `${title}: ${ts.flattenDiagnosticMessageText(problem.messageText, ' ')}`
    }), [])
  })

  it('the JSON examples are valid', () => {
    for (const {code, name} of of('json')) assert.doesNotThrow(() => JSON.parse(code), name)
  })

  it('every flag exists', () => {
    const {commands} = JSON.parse(readFileSync(join(CLI, 'oclif.manifest.json'), 'utf8'))
    const unknown = []
    let checked = 0
    for (const file of files) {
      const text = readFileSync(join(SKILL, file), 'utf8').replaceAll('\\\n', ' ')
      for (const [, call] of text.matchAll(/\bdocutray ((?:[^`|#<>()\n]|<[\w-]+>)+)/g)) {
        const words = call.trim().split(/\s+/)
        const id = [3, 2, 1].map((length) => words.slice(0, length).join(':')).find((candidate) => commands[candidate])
        if (!id) continue
        const {flags} = commands[id]
        for (const [, name] of call.replaceAll(/'[^']*'|"[^"]*"/g, '').matchAll(/\s--([\w-]+)/g)) {
          checked++
          if (!flags[name] && !flags[name.replace(/^no-/, '')]?.allowNo && name !== 'help') unknown.push(`${file}: docutray ${id} --${name}`)
        }
      }
    }

    assert.ok(checked > 100, String(checked))
    assert.deepEqual(unknown, [])
  })

  it('the links between references exist', () => {
    for (const file of files) {
      const text = readFileSync(join(SKILL, file), 'utf8')
      const targets = [...text.matchAll(/\]\((?!https?:)([^)#]*)(?:#([^)]*))?\)/g)]
      for (const [link, path, anchor] of targets) {
        const target = path ? join(SKILL, dirname(file), path) : join(SKILL, file)
        assert.ok(existsSync(target), `${file}: ${link}`)
        if (!anchor) continue
        const anchors = [...readFileSync(target, 'utf8').matchAll(/^#+ (.*)$/gm)].map(([, title]) =>
          title.toLowerCase().replaceAll(/[^\p{L}\p{N} _-]/gu, '').replaceAll(' ', '-'))
        assert.ok(anchors.includes(anchor), `${file}: ${link}`)
      }
    }
  })

  for (const [name, file, text, stderr] of [
    ['the polling loop of a step', 'references/platform/steps.md', 'steps status "$exec_id"', 'Execution: exec_abc123\nUnreadable document\n'],
    ['the polling loop of REST', 'references/setup/rest.md', 'convert-async/status/$ID', 'Conversion: conv_abc123\nUnreadable document\n'],
  ]) {
    it(`${name} stops when the document fails`, async () => {
      const [example] = examples.filter((candidate) => candidate.name.startsWith(file) && candidate.code.includes(text))
      const result = await run(example, 'ERROR')
      assert.equal(result.code, 1)
      assert.equal(result.stderr, stderr)
    })
  }

  // The simulated API answers 403 if the request includes the draft
  it('identify works if there is a draft, without --types and with the published codes', async () => {
    const [example] = examples.filter(({code}) => code.includes('identify document.pdf --types "$CODES"'))
    for (const candidate of [{code: 'docutray identify document.pdf', language: 'bash'}, example]) {
      const {code, stderr, stdout} = await run(candidate, 'DRAFT')
      assert.equal(code, 0, stderr)
      assert.match(stdout, /"document_type"/)
    }
  })

  it('an example that does not end fails', async () => {
    const {code} = await run({code: 'sleep 30 | cat; true', language: 'bash'}, 'SUCCESS', 1)
    assert.notEqual(code, 0)
  })

  const batches = examples.filter(({code, language}) => ['bash', 'python', 'typescript'].includes(language) && /documents\/\*|"documents"/.test(code) && /convert/.test(code))
  it('finds the batch examples', () => assert.equal(batches.length, 5, batches.map(({name}) => name).join()))

  for (const batch of batches) {
    it(`${batch.name} reports every document that ends in ERROR`, async () => {
      const {stderr} = await run(batch, 'ERROR')
      for (const name of ['a', 'b']) assert.match(stderr, new RegExp(`Failed: documents/${name}\\.pdf`))
    })

    it(`${batch.name} goes on if the status of a document cannot be read`, async () => {
      const api = `STATUS_DOWN ${batch.name}`
      apis[api] = await startApi('STATUS_DOWN')
      const {converted, stderr} = await run(batch, api)
      assert.equal(stderr.match(/^Failed: documents\/[ab]\.pdf/gm)?.length, 1, stderr)
      assert.match(stderr, /conv_down/)
      if (batch.language !== 'bash') assert.equal(converted.length, 1)
    })
  }

  it('the check of a failed conversion reports it', async () => {
    const [example] = examples.filter(({code}) => code.includes('2> error.json'))
    const {stderr, stdout} = await run(example, 'ERROR')
    assert.equal(stdout, '')
    assert.match(stderr, /^Failed: .*Unreadable document/)
  })
})
