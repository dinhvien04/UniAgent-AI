// Public, credential-free status snapshot. Never serializes raw environment,
// working-tree paths, source content, provider replies, logs, or secrets.
import {spawnSync} from 'node:child_process';
import {readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const requiredDocs = Object.freeze([
  'AGENTS.md', 'docs/AGENTS.md', 'docs/HANDOFF.md', 'docs/TASKS.md',
  'docs/PROJECT_STATUS.md', 'docs/ARCHITECTURE.md', 'docs/CHANGELOG.md', 'docs/UI_UX_GUIDELINES.md'
]);
const REPORT_TIMEOUT = 120_000;
const publicRef = value => typeof value === 'string' &&
  /^[A-Za-z0-9._/-]{1,200}$/.test(value) ? value : 'unknown';

// npm/node tests can run without credentials. Do not inherit provider tokens,
// auth headers, access codes, NODE_OPTIONS, or arbitrary CI secrets.
function checkEnvironment() {
  const allowed = ['PATH', 'Path', 'HOME', 'USERPROFILE', 'SystemRoot', 'WINDIR',
    'COMSPEC', 'PATHEXT', 'TMPDIR', 'TMP', 'TEMP', 'LANG', 'LC_ALL', 'CI', 'TZ'];
  return Object.fromEntries(allowed.filter(k => process.env[k] !== undefined)
    .map(k => [k, process.env[k]]));
}
function run(command, args, cwd) {
  return spawnSync(command, args, {
    cwd, encoding: 'utf8', env: checkEnvironment(), shell: false,
    timeout: REPORT_TIMEOUT, maxBuffer: 4 * 1024 * 1024, windowsHide: true
  });
}
function git(cwd, args) {
  const result = run('git', args, cwd);
  return result.status === 0 ? result.stdout.trim() : null;
}
export function getGitState(cwd = root, refHint = process.env.GITHUB_REF_NAME) {
  const top = git(cwd, ['rev-parse', '--show-toplevel']);
  if (!top || resolve(top) !== resolve(cwd)) {
    return {branch: 'unknown', commit: null, dirty: null};
  }
  const sha = git(cwd, ['rev-parse', 'HEAD']);
  const branch = git(cwd, ['symbolic-ref', '--short', '-q', 'HEAD']);
  const state = git(cwd, ['status', '--porcelain=v1', '--untracked-files=normal']);
  return {
    branch: branch ? publicRef(branch) : refHint ? publicRef(refHint) : 'detached',
    commit: /^[a-f0-9]{40}$|^[a-f0-9]{64}$/i.test(sha ?? '') ? sha : null,
    dirty: state === null ? null : state !== ''
  };
}
export function parseTapSummary(output, exitCode) {
  const names = ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'];
  const counts = {};
  for (const name of names) {
    const matches = [...String(output ?? '').matchAll(
      new RegExp('^# ' + name + ' (\\d+)\\s*$', 'gm'))];
    // Accept the final top-level summary, not nested/comment text.
    counts[name] = matches.length ? Number(matches.at(-1)[1]) : null;
  }
  const complete = names.every(n => Number.isSafeInteger(counts[n])) &&
    counts.tests > 0 &&
    counts.tests === counts.pass + counts.fail + counts.cancelled + counts.skipped + counts.todo;
  return {
    status: exitCode === 0 && complete && counts.fail === 0 && counts.cancelled === 0
      ? 'PASS' : 'FAIL',
    ...counts
  };
}
export async function readProjectMetrics() {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const [{KNOWLEDGE, CATEGORIES}, {indexMetadata}, {TOOL_SPECS, DEFAULT_MODEL},
    {PRACTICE_COUNT}] = await Promise.all([
    import('../public/knowledge.js'), import('../lib/semantic.js'),
    import('../lib/agent.js'), import('../lib/practice-bank.js')
  ]);
  return {
    version: pkg.version, topics: KNOWLEDGE.length, categories: CATEGORIES.length,
    tools: TOOL_SPECS.length, practiceQuestions: PRACTICE_COUNT,
    model: DEFAULT_MODEL, embeddingModel: indexMetadata.model,
    dimensions: indexMetadata.dimensions, indexed: indexMetadata.indexed
  };
}
function verifyDocs(cwd) {
  return requiredDocs.filter(name => {
    try {
      return !statSync(join(cwd, name)).isFile() ||
        readFileSync(join(cwd, name), 'utf8').trim().length === 0;
    } catch { return true; }
  });
}
function verify(cwd) {
  const paths = readdirSync(join(cwd, 'tests'))
    .filter(name => name.endsWith('.test.mjs')).sort()
    .map(name => join('tests', name));
  const result = paths.length ? run(process.execPath,
    ['--test', '--test-reporter=tap', ...paths], cwd) : {status: 1, stdout: ''};
  const test = parseTapSummary(result.stdout, result.status);
  const npmPath = process.env.npm_execpath;
  const build = npmPath
    ? run(process.execPath, [npmPath, 'run', 'build'], cwd)
    : process.platform === 'win32'
      ? run(process.env.COMSPEC || 'cmd.exe', ['/d', '/s', '/c', 'npm run build'], cwd)
      : run('npm', ['run', 'build'], cwd);
  return {test, build: build.status === 0 ? 'PASS' : 'FAIL'};
}
const statusValue = value => value === 'PASS' ? 'PASS' : 'FAIL';
const code = value => '`' + String(value ?? 'unavailable')
  .replace(/[^a-zA-Z0-9._/@:+ -]/g, '?') + '`';
const count = n => Number.isSafeInteger(n) && n >= 0 ? String(n) : 'unavailable';
export function renderReport({generatedAt, git: g, metrics: m, checks, missingDocs}) {
  const successful = isSuccessful({metrics: m, checks, missingDocs});
  const commitPath = /^[a-f0-9]{40}$|^[a-f0-9]{64}$/i.test(g.commit ?? '') ? g.commit : 'main';
  const lines = [
    '# UniAgent AI — automated handoff report', '',
    '- Verification: **' + (successful ? 'PASS' : 'FAIL') + '**',
    '- Generated (UTC): ' + code(generatedAt),
    '- Git branch/ref: ' + code(g.branch),
    '- Git commit: ' + code(g.commit),
    '- Working tree: ' + (g.dirty === null ? 'unknown (Git checkout unavailable)' : g.dirty ? 'dirty (uncommitted changes)' : 'clean'),
    '', '## Public project metadata', '',
    ...(m ? [
      '- Package version: ' + code(m.version),
      '- Academic notes: ' + count(m.topics),
      '- Academic categories: ' + count(m.categories),
      '- Allowlisted tools: ' + count(m.tools),
      '- Authored practice questions: ' + count(m.practiceQuestions),
      '- Default chat model: ' + code(m.model),
      '- Embedding model: ' + code(m.embeddingModel),
      '- Embedding dimensions: ' + count(m.dimensions),
      '- Indexed notes: ' + count(m.indexed)
    ] : ['Metadata unavailable; inspect the source and vector index.']),
    '', '## Verification', '',
    '- Tests: **' + statusValue(checks.test.status) + '**',
    '- Total: ' + count(checks.test.tests) + ' | Passed: ' + count(checks.test.pass) +
      ' | Failed: ' + count(checks.test.fail) + ' | Skipped: ' + count(checks.test.skipped) +
      ' | Cancelled: ' + count(checks.test.cancelled) + ' | Todo: ' + count(checks.test.todo),
    '- Build: **' + statusValue(checks.build) + '**',
    '- Required handoff documents: **' + (missingDocs.length ? 'FAIL' : 'PASS') + '**',
    ...(missingDocs.length ? ['- Missing/empty: ' + missingDocs.map(code).join(', ')] : []),
    '', '## Resume this work', '',
    '- Read [AGENTS.md](https://github.com/dinhvien04/UniAgent-AI/blob/' + commitPath + '/AGENTS.md) and [docs/AGENTS.md](https://github.com/dinhvien04/UniAgent-AI/blob/' + commitPath + '/docs/AGENTS.md) plus the checkpoint files from the actual authorized branch. If Git is unavailable the link points to main; verify it matches the intended work.',
    '- Confirm the latest remote SHA and CI run; read docs/HANDOFF.md and docs/TASKS.md for scope, unfinished work and next action.',
    '- If verification fails or is unavailable, run npm test and npm run build for diagnostics. This report intentionally omits raw logs.',
    '- Provider calls are mocked in automated tests unless explicitly documented; no live LLM quality or production deployment is verified by this report.',
    '- Never include API keys, access codes, private student data or sensitive logs in the handoff.', ''
  ];
  return lines.join('\n');
}
export function isSuccessful({metrics, checks, missingDocs}) {
  return Boolean(metrics && checks.test.status === 'PASS' &&
    checks.build === 'PASS' && missingDocs.length === 0);
}
export async function main(args = process.argv.slice(2)) {
  if (args.length !== 0 && !(args.length === 2 && args[0] === '--output' && args[1])) {
    console.error('Usage: npm run handoff -- [--output path]');
    return 2;
  }
  let metrics = null;
  try { metrics = await readProjectMetrics(); } catch { /* fail closed; report no raw error */ }
  const snapshot = {
    generatedAt: new Date().toISOString(), git: getGitState(), metrics,
    checks: verify(root), missingDocs: verifyDocs(root)
  };
  const report = renderReport(snapshot);
  if (args.length) writeFileSync(resolve(args[1]), report, 'utf8');
  process.stdout.write(report);
  return isSuccessful(snapshot) ? 0 : 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().then(code => {process.exitCode = code;}).catch(() => {
    console.error('Handoff generation failed; run npm test and npm run build for diagnostics.');
    process.exitCode = 1;
  });
}
