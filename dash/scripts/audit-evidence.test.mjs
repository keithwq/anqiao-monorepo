import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';

const project = resolve(import.meta.dirname, '..');
const specPath = 'docs/spec/hall-api-feed.md';
const recordPath = 'docs/reference/audits/fixture/audit-record.json';
const record = {
  kind: 'independent-audit', taskPackage: 'docs/audit-task.md', specPath,
  specVersion: 'DASH-HALL-FEED-2026-10-13-v1.0',
  implementationSession: 'implementation-fixture', auditSession: 'audit-fixture',
  inputManifest: 'docs/reference/audits/fixture/manifest.json',
  report: 'docs/reference/audits/fixture/audit-report.md',
  checks: [{ id: 'DASH-HALL-FEED-001', result: 'closed', evidence: ['docs/reference/audits/fixture/run.log'] }]
};
const decisionPath = 'docs/engineering/reviews/fixture-decision.md';

function runFixture(mutate) {
  const root = mkdtempSync(resolve(tmpdir(), 'dash-evidence-'));
  const put = (path, content) => {
    const full = resolve(root, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  };
  try {
    for (const path of ['scripts/progress.mjs', 'scripts/audit-evidence.mjs', 'scripts/progress-template.html',
      'docs/traceability/progress.json', 'docs/spec/commercial-cockpit.md',
      'docs/engineering/open-decisions.md', 'AGENTS.md', 'README.md']) {
      put(path, readFileSync(resolve(project, path)));
    }
    const state = JSON.parse(readFileSync(resolve(project, 'docs/traceability/progress.json'), 'utf8'));
    for (const path of state.specPaths) put(path, readFileSync(resolve(project, path)));
    for (const item of [...state.stages, ...state.history]) {
      put(item.source, readFileSync(resolve(project, item.source)));
    }
    for (const entry of state.acceptanceStates) {
      for (const key of ['implementationEvidence', 'auditEvidence', 'productionEvidence']) {
        for (const path of entry[key] ?? []) put(path, readFileSync(resolve(project, path)));
      }
    }
    const entry = state.acceptanceStates.find((item) => item.id === 'DASH-HALL-FEED-001');
    entry.status = 'independently-accepted';
    entry.auditRecord = recordPath;
    entry.acceptanceDecision = { path: decisionPath, acceptedIds: [entry.id] };
    entry.auditEvidence = [recordPath, record.report, decisionPath];
    const audit = structuredClone(record);
    for (const path of [audit.taskPackage, audit.inputManifest, audit.report, decisionPath, ...audit.checks[0].evidence]) put(path, 'fixture evidence');
    mutate?.({ entry, audit, put });
    put(recordPath, JSON.stringify(audit));
    put('docs/traceability/progress.json', JSON.stringify(state));
    put('.artifacts/progress.html', 'previous page');
    const child = spawnSync(process.execPath, [resolve(root, 'scripts/progress.mjs'), '--no-open'], { encoding: 'utf8', windowsHide: true });
    return { status: child.status, output: child.stdout + child.stderr,
      page: readFileSync(resolve(root, '.artifacts/progress.html'), 'utf8') };
  } finally {
    // root is the verified absolute directory returned by mkdtemp, never a project path.
    rmSync(root, { recursive: true, force: true });
  }
}

test('allows a complete recorded audit and architecture decision', () => {
  const result = runFixture();
  assert.equal(result.status, 0, result.output);
  assert.match(result.output, /"accepted": 1/);
  assert.notEqual(result.page, 'previous page');
});

const rejected = [
  ['only implementation logs', ({ entry }) => { delete entry.auditRecord; }, /缺少 auditRecord/],
  ['wrong audit version', ({ audit }) => { audit.specVersion = 'other-version'; }, /版本不匹配/],
  ['same session', ({ audit }) => { audit.auditSession = audit.implementationSession; }, /会话相同/],
  ['no executed evidence', ({ audit }) => { audit.checks[0].evidence = []; }, /缺少执行证据/],
  ['missing evidence file', ({ audit }) => { audit.checks[0].evidence = ['docs/missing.log']; }, /不存在/],
  ['empty evidence file', ({ put }) => { put(record.checks[0].evidence[0], ''); }, /文件为空/],
  ['open finding', ({ audit }) => { audit.checks[0].result = 'open'; }, /未独立验证为 closed/],
  ['probe error', ({ audit }) => { audit.checks[0].result = 'probe_error'; }, /未独立验证为 closed/],
  ['no architecture decision', ({ entry }) => { delete entry.acceptanceDecision; }, /缺少架构签收编号/],
  ['unsigned ID', ({ entry }) => { entry.acceptanceDecision.acceptedIds = []; }, /缺少架构签收编号/],
  ['unlinked report', ({ entry }) => { entry.auditEvidence = [recordPath, decisionPath]; }, /未引用/],
  ['duplicate audit result', ({ audit }) => { audit.checks.push(structuredClone(audit.checks[0])); }, /编号重复/],
  ['escaped evidence path', ({ audit }) => { audit.checks[0].evidence = ['../outside.log']; }, /越界/]
];
for (const [name, mutate, message] of rejected) {
  test(`rejects ${name} before replacing progress page`, () => {
    const result = runFixture(mutate);
    assert.notEqual(result.status, 0);
    assert.match(result.output, message);
    assert.equal(result.page, 'previous page');
  });
}
